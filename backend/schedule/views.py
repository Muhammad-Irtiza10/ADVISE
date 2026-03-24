"""

Schedule and Watchlist API Views

"""

from rest_framework import status

from rest_framework.decorators import api_view, permission_classes

from rest_framework.permissions import IsAuthenticated, AllowAny

from rest_framework.response import Response

from django.utils import timezone

from datetime import timedelta

from io import StringIO

import requests

import pandas as pd



from .models import SeatWatchlist, SeatSnapshot, TermConfiguration, PublicSeatWatchlist

from .serializers import SeatWatchlistSerializer, SeatSnapshotSerializer, TermConfigurationSerializer, PublicSeatWatchlistSerializer

from .email_service import send_seat_opened_notification, send_test_notification





@api_view(['GET'])

@permission_classes([AllowAny])

def get_active_terms(request):

    """

    Get list of active terms.

    

    GET /api/schedule/terms/

    """

    terms = TermConfiguration.objects.filter(is_active=True)

    serializer = TermConfigurationSerializer(terms, many=True)

    return Response(serializer.data, status=status.HTTP_200_OK)





def fetch_schedule_from_aurak(page_url: str, term_code: str):

    """

    Fetch public schedule page from AURAK and parse its HTML table.

    Returns a list of course sections.

    """

    try:

        # Fetch the page with timeout (no special headers needed for EUMS)

        resp = requests.get(page_url, timeout=30, verify=True)

        resp.raise_for_status()



        # Parse HTML tables using pandas

        tables = pd.read_html(StringIO(resp.text))

        raw_df = tables[0]



        # Rename columns to match our API format

        rename_map = {

            "Course Code": "course_code",

            "Section": "section_number",

            "Course Description": "course_title",

            "No. of Credits": "credits",

            "Available Seats": "available_seats",

            "Registered": "registered",

            "Teacher": "teacher",

            "Day/Time/Room": "day_time_raw",

        }

        raw_df = raw_df.rename(columns=rename_map)



        # Select required columns

        cols = [

            "course_code",

            "section_number",

            "course_title",

            "credits",

            "available_seats",

            "registered",

            "teacher",

            "day_time_raw",

        ]

        df = raw_df[cols].copy()



        # Clean and convert data types

        df["credits"] = pd.to_numeric(df["credits"], errors="coerce").fillna(0).astype(int)

        df["available_seats"] = pd.to_numeric(df["available_seats"], errors="coerce").fillna(0).astype(int)

        df["registered"] = pd.to_numeric(df["registered"], errors="coerce").fillna(0).astype(int)



        # Calculate capacity and full status

        df["capacity"] = df["available_seats"] + df["registered"]

        df["is_full"] = df["available_seats"] <= 0



        # Add term and section key

        df["term"] = term_code

        df["section_key"] = (

            df["term"].astype(str)

            + "|"

            + df["course_code"].astype(str)

            + "|"

            + df["section_number"].astype(str)

        )



        # Replace NaN values with appropriate defaults for JSON serialization

        df = df.fillna({

            'course_code': '',

            'section_number': '',

            'course_title': '',

            'credits': 0,

            'available_seats': 0,

            'registered': 0,

            'capacity': 0,

            'teacher': '',

            'day_time_raw': '',

            'term': term_code,

            'section_key': ''

        })



        # Convert to list of dictionaries

        return df.to_dict('records')



    except Exception as e:

        raise Exception(f"Error fetching schedule from AURAK: {str(e)}")





@api_view(['GET'])

@permission_classes([AllowAny])

def get_courses(request):

    """

    GET /api/schedule/courses/?term=2026SP

    

    Fetches course schedule data from AURAK public schedule page using

    TermConfiguration URLs. Returns list of all course sections for the specified term.

    

    Query Parameters:

        term: Term code (e.g., "2026SP", "2025FA")

    """

    try:

        # Get term from query parameters

        term_code = request.GET.get('term')

        

        if not term_code:

            return Response(

                {'error': 'term query parameter is required'},

                status=status.HTTP_400_BAD_REQUEST

            )

        

        # Get term configuration from database

        try:

            term_config = TermConfiguration.objects.get(term_code=term_code, is_active=True)

        except TermConfiguration.DoesNotExist:

            return Response(

                {'error': f'Term {term_code} not found or not active'},

                status=status.HTTP_404_NOT_FOUND

            )

        

        # Fetch and parse schedule data from AURAK using the configured URL

        sections = fetch_schedule_from_aurak(term_config.schedule_url, term_code)

        

        return Response({

            'term': term_code,

            'term_name': term_config.term_name,

            'total_sections': len(sections),

            'sections': sections

        })

    

    except Exception as e:

        # Log the error for debugging

        import traceback

        print(f"Error in get_courses: {str(e)}")

        print(traceback.format_exc())

        

        return Response(

            {'error': str(e)},

            status=status.HTTP_500_INTERNAL_SERVER_ERROR

        )





@api_view(['POST'])

@permission_classes([IsAuthenticated])

def add_to_watchlist(request):

    """

    Add a section to the user's watchlist.

    

    POST /api/schedule/watchlist/add/

    Body: {

        "term": "2026SP",

        "course_code": "CSC 201",

        "section_number": "001",

        "section_key": "2026SP-CSC 201-001"

    }

    

    For Advisors: Adds to student's watchlist if student_id is in query params.

    For Students: Adds to own watchlist.

    """

    # Support advisor context with student_id parameter

    student_id_param = request.query_params.get('student_id')

    

    if student_id_param and hasattr(request.user, 'user_type') and request.user.user_type == 'advisor':

        # Advisor adding to student's watchlist

        from accounts.models import User

        

        try:

            target_user = User.objects.get(student_id=student_id_param)

        except User.DoesNotExist:

            return Response(

                {'error': f'Student with ID {student_id_param} not found'},

                status=status.HTTP_404_NOT_FOUND

            )

    else:

        # Student adding to own watchlist

        target_user = request.user

    

    term = request.data.get('term')

    course_code = request.data.get('course_code')

    section_number = request.data.get('section_number')

    section_key = request.data.get('section_key')

    

    if not all([term, course_code, section_number, section_key]):

        return Response(

            {'error': 'Missing required fields: term, course_code, section_number, section_key'},

            status=status.HTTP_400_BAD_REQUEST

        )

    

    # Check if already in watchlist

    watchlist_item, created = SeatWatchlist.objects.get_or_create(

        user=target_user,

        section_key=section_key,

        defaults={

            'term': term,

            'course_code': course_code,

            'section_number': section_number,

        }

    )

    

    if created:

        serializer = SeatWatchlistSerializer(watchlist_item)

        return Response(

            {

                'message': 'Added to watchlist successfully',

                'watchlist_item': serializer.data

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

    

    DELETE /api/schedule/watchlist/remove/<section_key>/

    

    For Advisors: Removes from student's watchlist if student_id is in query params.

    For Students: Removes from own watchlist.

    """

    # Support advisor context with student_id parameter

    student_id_param = request.query_params.get('student_id')

    

    if student_id_param and hasattr(request.user, 'user_type') and request.user.user_type == 'advisor':

        # Advisor removing from student's watchlist

        from accounts.models import User

        

        try:

            target_user = User.objects.get(student_id=student_id_param)

        except User.DoesNotExist:

            return Response(

                {'error': f'Student with ID {student_id_param} not found'},

                status=status.HTTP_404_NOT_FOUND

            )

    else:

        # Student removing from own watchlist

        target_user = request.user

    

    try:

        watchlist_item = SeatWatchlist.objects.get(user=target_user, section_key=section_key)

        watchlist_item.delete()

        return Response(

            {'message': 'Removed from watchlist successfully'},

            status=status.HTTP_200_OK

        )

    except SeatWatchlist.DoesNotExist:

        return Response(

            {'error': 'Section not found in watchlist'},

            status=status.HTTP_404_NOT_FOUND

        )





@api_view(['GET'])

@permission_classes([IsAuthenticated])

def get_watchlist(request):

    """

    Get the user's watchlist, optionally filtered by term.

    

    GET /api/schedule/watchlist/

    Query params:

        - term (optional): Filter by term (e.g., "2026SP")

        - student_id (optional, advisor only): Get specific student's watchlist

    

    For Advisors: Can view student's watchlist using ?student_id= parameter.

    For Students: Views own watchlist.

    """

    # Support advisor context with student_id parameter

    student_id_param = request.query_params.get('student_id')

    

    print(f"\n[WATCHLIST DEBUG] get_watchlist called")

    print(f"[WATCHLIST DEBUG] Logged-in user: {request.user.email} (ID: {request.user.id})")

    print(f"[WATCHLIST DEBUG] student_id parameter: {student_id_param}")

    

    if student_id_param and hasattr(request.user, 'user_type') and request.user.user_type == 'advisor':

        # Advisor viewing student's watchlist

        from accounts.models import User

        

        try:

            target_user = User.objects.get(student_id=student_id_param)

            print(f"[WATCHLIST DEBUG] Advisor mode: viewing student {target_user.email} (Student ID: {student_id_param})")

        except User.DoesNotExist:

            print(f"[WATCHLIST DEBUG] ERROR: Student with ID {student_id_param} not found")

            return Response(

                {'error': f'Student with ID {student_id_param} not found'},

                status=status.HTTP_404_NOT_FOUND

            )

    else:

        # Student viewing own watchlist

        target_user = request.user

        print(f"[WATCHLIST DEBUG] Student mode: viewing own watchlist")

    

    term = request.query_params.get('term')

    print(f"[WATCHLIST DEBUG] Target user: {target_user.email} (ID: {target_user.id})")

    print(f"[WATCHLIST DEBUG] Term filter: {term}")

    

    watchlist = SeatWatchlist.objects.filter(user=target_user)

    

    if term:

        watchlist = watchlist.filter(term=term)

    

    print(f"[WATCHLIST DEBUG] Found {watchlist.count()} items in watchlist")

    for item in watchlist:

        print(f"[WATCHLIST DEBUG]   - {item.course_code} {item.section_number} ({item.term})")

    print(f"[WATCHLIST DEBUG] Returning watchlist\n")

    

    serializer = SeatWatchlistSerializer(watchlist, many=True)

    return Response(serializer.data, status=status.HTTP_200_OK)





@api_view(['POST'])

@permission_classes([IsAuthenticated])

def send_test_email(request):

    """

    Send a test email to verify notification system.

    

    POST /api/schedule/test-email/

    """

    user = request.user

    

    success = send_test_notification(user.email)

    

    if success:

        return Response(

            {'message': f'Test email sent to {user.email} successfully'},

            status=status.HTTP_200_OK

        )

    else:

        return Response(

            {'error': 'Failed to send test email. Please check email configuration.'},

            status=status.HTTP_500_INTERNAL_SERVER_ERROR

        )





@api_view(['GET'])

@permission_classes([IsAuthenticated])

def get_seat_history(request, section_key):

    """

    Get seat availability history for a section.

    

    GET /api/schedule/seat-history/<section_key>/

    Query params:

        - hours (optional): Number of hours to look back (default: 24)

    """

    hours = int(request.query_params.get('hours', 24))

    since = timezone.now() - timedelta(hours=hours)

    

    snapshots = SeatSnapshot.objects.filter(

        section_key=section_key,

        snapshot_time__gte=since

    ).order_by('snapshot_time')

    

    serializer = SeatSnapshotSerializer(snapshots, many=True)

    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
def public_add_to_watchlist(request):
    """Add teaser/public watchlist entries without authentication."""
    email = request.data.get('email')
    course_code = request.data.get('course_code')
    section_number = request.data.get('section_no')
    term = request.data.get('term')

    if not all([email, course_code, section_number, term]):
        return Response({'error': 'Missing required fields'}, status=status.HTTP_400_BAD_REQUEST)

    section_key = f"{term}|{course_code}|{section_number}"
    entry, _created = PublicSeatWatchlist.objects.get_or_create(
        email=email,
        section_key=section_key,
        defaults={
            'term': term,
            'course_code': course_code,
            'section_number': section_number,
        },
    )

    serializer = PublicSeatWatchlistSerializer(entry)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([AllowAny])
def scheduler_status(request):
    """
    Get real-time scheduler status and snapshot statistics.
    
    GET /api/schedule/scheduler/status/
    
    Returns:
        - Scheduler status (running/stopped)
        - Snapshots created in last 5/10/30 minutes
        - Snapshot trends by term
        - Latest 10 snapshots
    """
    try:
        from .scheduler import scheduler
        
        # Check scheduler status
        is_running = scheduler is not None and scheduler.running
        
        next_run_time = None
        last_run_time = None
        if scheduler and scheduler.running:
            job = scheduler.get_job('seat_check_job')
            if job:
                next_run_time = job.next_run_time.isoformat() if job.next_run_time else None
        
        # Get snapshot statistics
        now = timezone.now()
        
        # Snapshots by time window
        snapshots_5min = SeatSnapshot.objects.filter(
            snapshot_time__gte=now - timedelta(minutes=5)
        ).count()
        
        snapshots_10min = SeatSnapshot.objects.filter(
            snapshot_time__gte=now - timedelta(minutes=10)
        ).count()
        
        snapshots_30min = SeatSnapshot.objects.filter(
            snapshot_time__gte=now - timedelta(minutes=30)
        ).count()
        
        snapshots_24h = SeatSnapshot.objects.filter(
            snapshot_time__gte=now - timedelta(hours=24)
        ).count()
        
        total_snapshots = SeatSnapshot.objects.count()
        
        # Term breakdown
        term_stats = []
        for term in TermConfiguration.objects.filter(is_active=True):
            term_snapshots = SeatSnapshot.objects.filter(term=term.term_code)
            recent = term_snapshots.filter(
                snapshot_time__gte=now - timedelta(minutes=10)
            )
            
            latest = term_snapshots.order_by('-snapshot_time').first()
            
            term_stats.append({
                'term': term.term_code,
                'term_name': term.term_name,
                'total_snapshots': term_snapshots.count(),
                'snapshots_10min': recent.count(),
                'unique_sections': term_snapshots.values('section_key').distinct().count(),
                'latest_snapshot': latest.snapshot_time.isoformat() if latest else None,
            })
        
        # Latest snapshots
        latest_snapshots = SeatSnapshot.objects.order_by('-snapshot_time')[:10].values(
            'section_key', 'available_seats', 'is_full', 'snapshot_time', 'term'
        )
        
        return Response({
            'status': 'success',
            'scheduler': {
                'is_running': is_running,
                'next_run': next_run_time,
                'interval_minutes': 5,
            },
            'snapshots': {
                'total': total_snapshots,
                'last_5_minutes': snapshots_5min,
                'last_10_minutes': snapshots_10min,
                'last_30_minutes': snapshots_30min,
                'last_24_hours': snapshots_24h,
            },
            'terms': term_stats,
            'latest_snapshots': list(latest_snapshots),
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response({
            'status': 'error',
            'message': str(e),
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

