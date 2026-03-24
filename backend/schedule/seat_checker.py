"""
Seat Availability Checking Service

Handles fetching schedules from AURAK and detecting seat openings.
"""
from django.utils import timezone
from datetime import timedelta
from .models import SeatWatchlist, SeatSnapshot, TermConfiguration, PublicSeatWatchlist
from .email_service import send_seat_opened_notification


def check_seat_openings_for_term(term_code: str, fetch_schedule_func):
    """
    Check for seat openings in a specific term.
    
    Args:
        term_code: Term code (e.g., "2026SP")
        fetch_schedule_func: Function to fetch schedule data (term_url, term_code) -> list of sections
    
    Returns:
        dict with results: opened_sections, notifications_sent, notifications_failed
    """
    try:
        # Get term configuration
        term_config = TermConfiguration.objects.get(term_code=term_code, is_active=True)
    except TermConfiguration.DoesNotExist:
        raise ValueError(f"Term {term_code} not found or not active")
    
    # Fetch latest schedule from AURAK
    latest_sections = fetch_schedule_func(term_config.schedule_url, term_code)
    
    # Create a map of current seat availability
    current_availability = {}
    for section in latest_sections:
        current_availability[section['section_key']] = {
            'available_seats': section['available_seats'],
            'is_full': section['is_full'],
            **section
        }
    
    # Get most recent snapshots for comparison (within last 2 hours)
    two_hours_ago = timezone.now() - timedelta(hours=2)
    recent_snapshots = SeatSnapshot.objects.filter(
        term=term_code,
        section_key__in=current_availability.keys(),
        snapshot_time__gte=two_hours_ago
    ).order_by('section_key', '-snapshot_time').distinct('section_key')
    
    # Create map of previous availability
    previous_availability = {
        snapshot.section_key: {
            'available_seats': snapshot.available_seats,
            'is_full': snapshot.is_full,
        }
        for snapshot in recent_snapshots
    }
    
    # Detect openings (FULL → AVAILABLE) and changes
    opened_sections = []
    snapshots_to_create = []
    
    for section_key, current in current_availability.items():
        previous = previous_availability.get(section_key)
        
        # Check if this is a seat opening (was full, now available)
        if previous and previous['is_full'] and not current['is_full']:
            opened_sections.append(section_key)
        
        # Only save snapshot if availability changed OR this is first time seeing this section
        if not previous or previous['available_seats'] != current['available_seats']:
            snapshots_to_create.append(
                SeatSnapshot(
                    term=term_code,
                    section_key=section_key,
                    available_seats=current['available_seats'],
                    is_full=current['is_full']
                )
            )
    
    # Bulk create only changed snapshots
    if snapshots_to_create:
        SeatSnapshot.objects.bulk_create(snapshots_to_create)
    
    # Send notifications for opened sections
    notifications_sent = 0
    notifications_failed = 0
    
    if opened_sections:
        # AUTHENTICATED USERS
        watchlist_items = SeatWatchlist.objects.filter(
            term=term_code,
            section_key__in=opened_sections,
            is_notified=False
        ).select_related('user')
        
        for item in watchlist_items:
            section_data = current_availability.get(item.section_key)
            if section_data:
                # Send email
                success = send_seat_opened_notification(
                    student_email=item.user.email,
                    term_name=term_config.term_name,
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

        # TEASER/PUBLIC USERS
        public_watchlist_items = PublicSeatWatchlist.objects.filter(
            term=term_code,
            section_key__in=opened_sections,
            is_notified=False
        )
        
        for item in public_watchlist_items:
            section_data = current_availability.get(item.section_key)
            if section_data:
                # Send email to public user
                success = send_seat_opened_notification(
                    student_email=item.email,
                    term_name=term_config.term_name,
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
    
    # Cleanup old snapshots (keep only last 30 days)
    cleanup_old_snapshots(days=30)
    
    return {
        'opened_sections': len(opened_sections),
        'notifications_sent': notifications_sent,
        'notifications_failed': notifications_failed,
        'snapshots_created': len(snapshots_to_create)
    }


def cleanup_old_snapshots(days=30):
    """
    Delete snapshots older than the specified number of days.
    
    Args:
        days: Number of days to keep (default: 30)
    
    Returns:
        Number of snapshots deleted
    """
    cutoff = timezone.now() - timedelta(days=days)
    deleted_count, _ = SeatSnapshot.objects.filter(snapshot_time__lt=cutoff).delete()
    return deleted_count
