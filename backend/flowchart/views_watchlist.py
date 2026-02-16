"""
Watchlist API Views for Seat Availability Notifications
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.utils import timezone
from datetime import timedelta

from .models import SeatWatchlist, SeatSnapshot
from .email_service import send_seat_opened_notification, send_test_notification
from .views import fetch_schedule_from_aurak, TERM_CONFIG


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_to_watchlist(request):
    """
    Add a section to the user's watchlist.
    
    Body:
        term: str (e.g., "2026SP")
        course_code: str
        section_number: str
        section_key: str
    """
    user = request.user
    term = request.data.get('term')
    course_code = request.data.get('course_code')
    section_number = request.data.get('section_number')
    section_key = request.data.get('section_key')
    
    if not all([term, course_code, section_number, section_key]):
        return Response(
            {'error': 'Missing required fields'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Check if already in watchlist
    watchlist_item, created = SeatWatchlist.objects.get_or_create(
        user=user,
        section_key=section_key,
        defaults={
            'term': term,
            'course_code': course_code,
            'section_number': section_number,
        }
    )
    
    if created:
        return Response(
            {
                'message': 'Added to watchlist',
                'watchlist_item': {
                    'id': watchlist_item.id,
                    'term': watchlist_item.term,
                    'course_code': watchlist_item.course_code,
                    'section_number': watchlist_item.section_number,
                    'section_key': watchlist_item.section_key,
                    'is_notified': watchlist_item.is_notified,
                    'created_at': watchlist_item.created_at,
                }
            },
            status=status.HTTP_201_CREATED
        )
    else:
        return Response(
            {'message': 'Already in watchlist'},
            status=status.HTTP_200_OK
        )


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def remove_from_watchlist(request, section_key):
    """
    Remove a section from the user's watchlist.
    """
    user = request.user
    
    try:
        watchlist_item = SeatWatchlist.objects.get(user=user, section_key=section_key)
        watchlist_item.delete()
        return Response(
            {'message': 'Removed from watchlist'},
            status=status.HTTP_200_OK
        )
    except SeatWatchlist.DoesNotExist:
        return Response(
            {'error': 'Not found in watchlist'},
            status=status.HTTP_404_NOT_FOUND
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_watchlist(request):
    """
    Get the user's watchlist.
    """
    user = request.user
    term = request.query_params.get('term')
    
    watchlist = SeatWatchlist.objects.filter(user=user)
    
    if term:
        watchlist = watchlist.filter(term=term)
    
    data = [
        {
            'id': item.id,
            'term': item.term,
            'course_code': item.course_code,
            'section_number': item.section_number,
            'section_key': item.section_key,
            'is_notified': item.is_notified,
            'last_notified_at': item.last_notified_at,
            'created_at': item.created_at,
        }
        for item in watchlist
    ]
    
    return Response(data, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def check_seat_openings(request):
    """
    Check for seat openings in watched sections and send notifications.
    
    Body:
        term: str (e.g., "2026SP")
    """
    term = request.data.get('term')
    
    if not term:
        return Response(
            {'error': 'Term is required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        # Validate term
        if term not in TERM_CONFIG:
            return Response(
                {'error': f'Invalid term code. Available terms: {", ".join(TERM_CONFIG.keys())}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get page URL for this term
        page_url = TERM_CONFIG[term]["page_url"]
        
        # Scrape latest schedule
        latest_sections = fetch_schedule_from_aurak(page_url, term)
        
        # Create a map of current seat availability
        current_availability = {}
        for section in latest_sections:
            current_availability[section['section_key']] = {
                'available_seats': section['available_seats'],
                'is_full': section['is_full'],
                **section
            }
        
        # Get previous snapshots (from last hour)
        one_hour_ago = timezone.now() - timedelta(hours=1)
        previous_snapshots = SeatSnapshot.objects.filter(
            term=term,
            snapshot_time__gte=one_hour_ago
        )
        
        # Create map of previous availability
        previous_availability = {}
        for snapshot in previous_snapshots:
            if snapshot.section_key not in previous_availability:
                previous_availability[snapshot.section_key] = {
                    'available_seats': snapshot.available_seats,
                    'is_full': snapshot.is_full,
                }
        
        # Detect openings (FULL → AVAILABLE)
        opened_sections = []
        for section_key, current in current_availability.items():
            previous = previous_availability.get(section_key)
            if previous and previous['is_full'] and not current['is_full']:
                opened_sections.append(section_key)
        
        # Save new snapshots
        snapshot_objects = [
            SeatSnapshot(
                term=term,
                section_key=section_key,
                available_seats=data['available_seats'],
                is_full=data['is_full']
            )
            for section_key, data in current_availability.items()
        ]
        SeatSnapshot.objects.bulk_create(snapshot_objects)
        
        # Notify users
        notifications_sent = 0
        notifications_failed = 0
        
        if opened_sections:
            # Get watchlist items for opened sections
            watchlist_items = SeatWatchlist.objects.filter(
                term=term,
                section_key__in=opened_sections,
                is_notified=False
            )
            
            for item in watchlist_items:
                section_data = current_availability.get(item.section_key)
                if section_data:
                    # Send email
                    term_name = f"{term[:4]} {term[4:]}"  # "2026SP" → "2026 SP"
                    success = send_seat_opened_notification(
                        student_email=item.user.email,
                        term_name=term_name,
                        section_data=section_data
                    )
                    
                    if success:
                        # Mark as notified
                        item.is_notified = True
                        item.last_notified_at = timezone.now()
                        item.save()
                        notifications_sent += 1
                    else:
                        notifications_failed += 1
        
        return Response(
            {
                'message': 'Seat check completed',
                'opened_sections': len(opened_sections),
                'notifications_sent': notifications_sent,
                'notifications_failed': notifications_failed,
            },
            status=status.HTTP_200_OK
        )
        
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_test_email(request):
    """
    Send a test email to the user to verify email configuration.
    """
    user = request.user
    
    success = send_test_notification(user.email)
    
    if success:
        return Response(
            {'message': f'Test email sent to {user.email}'},
            status=status.HTTP_200_OK
        )
    else:
        return Response(
            {'error': 'Failed to send test email'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def simulate_seat_opening(request):
    """
    TEST ENDPOINT: Simulate a seat opening for a specific section.
    This creates a fake "previous full" state and triggers notifications.
    
    Body:
        section_key: str (e.g., "2026SP|CSC311|01")
        term: str (e.g., "2026SP")
    """
    section_key = request.data.get('section_key')
    term = request.data.get('term', '2026SP')
    
    if not section_key:
        return Response(
            {'error': 'section_key is required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        # Validate term
        if term not in TERM_CONFIG:
            return Response(
                {'error': f'Invalid term code. Available terms: {", ".join(TERM_CONFIG.keys())}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get current schedule data
        page_url = TERM_CONFIG[term]["page_url"]
        sections = fetch_schedule_from_aurak(page_url, term)
        
        # Find the target section
        target_section = None
        for section in sections:
            if section['section_key'] == section_key:
                target_section = section
                break
        
        if not target_section:
            return Response(
                {'error': f'Section {section_key} not found in schedule'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Create a fake "previous" snapshot showing it was FULL
        # (This simulates the "before" state)
        fake_snapshot = SeatSnapshot.objects.create(
            term=term,
            section_key=section_key,
            available_seats=0,
            is_full=True,
            snapshot_time=timezone.now() - timedelta(minutes=30)  # 30 mins ago
        )
        
        # Now check if there are seats available (current state)
        current_is_full = target_section['is_full']
        current_available = target_section['available_seats']
        
        if current_is_full:
            return Response(
                {
                    'message': 'Cannot simulate opening - section is currently FULL',
                    'section': target_section['course_code'],
                    'available_seats': current_available,
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Save current state snapshot
        current_snapshot = SeatSnapshot.objects.create(
            term=term,
            section_key=section_key,
            available_seats=current_available,
            is_full=current_is_full
        )
        
        # Get users watching this section
        watchlist_items = SeatWatchlist.objects.filter(
            term=term,
            section_key=section_key,
            is_notified=False
        )
        
        if not watchlist_items.exists():
            return Response(
                {
                    'message': 'No users watching this section',
                    'section': target_section['course_code'],
                    'available_seats': current_available,
                },
                status=status.HTTP_200_OK
            )
        
        # Send notifications
        notifications_sent = 0
        notifications_failed = 0
        notified_emails = []
        
        for item in watchlist_items:
            term_name = TERM_CONFIG[term]["name"]  # e.g., "Spring 2026"
            success = send_seat_opened_notification(
                student_email=item.user.email,
                term_name=term_name,
                section_data=target_section
            )
            
            if success:
                item.is_notified = True
                item.last_notified_at = timezone.now()
                item.save()
                notifications_sent += 1
                notified_emails.append(item.user.email)
            else:
                notifications_failed += 1
        
        return Response(
            {
                'message': 'Simulation completed successfully',
                'section': f"{target_section['course_code']} {target_section['section_number']}",
                'available_seats': current_available,
                'notifications_sent': notifications_sent,
                'notifications_failed': notifications_failed,
                'notified_users': notified_emails,
            },
            status=status.HTTP_200_OK
        )
        
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
