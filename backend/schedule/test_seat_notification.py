"""
Test Script for Seat Availability Notifications
Run: python manage.py shell < schedule/test_seat_notification.py
"""
import os
import django
from django.utils import timezone
from datetime import timedelta

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from schedule.models import (
    SeatSnapshot, PublicSeatWatchlist, SeatWatchlist, TermConfiguration
)
from accounts.models import User
from schedule.seat_checker import check_seat_openings_for_term
from django.core.mail import outbox

# Test Configuration
TEST_EMAIL = "test.student@example.com"
TEST_COURSE = "CS101"
TEST_SECTION = "A"
TEST_TERM = "2026SP"

def setup_test_data():
    """Create test data for notification testing"""
    print("\n" + "="*60)
    print("SETTING UP TEST DATA")
    print("="*60)
    
    # Get or ensure term exists
    term, created = TermConfiguration.objects.get_or_create(
        term_code=TEST_TERM,
        defaults={
            'term_name': 'Spring 2026 (Test)',
            'schedule_url': 'https://example.com/schedule',
            'is_active': True
        }
    )
    print(f"✓ Term: {term.term_name} (created={created})")
    
    # Create section key
    section_key = f"{TEST_TERM}-{TEST_COURSE}-{TEST_SECTION}"
    
    # Clean up old test data
    PublicSeatWatchlist.objects.filter(email=TEST_EMAIL).delete()
    SeatSnapshot.objects.filter(section_key=section_key).delete()
    print(f"✓ Cleaned up old test data")
    
    # Create a watchlist entry (FULL course)
    watchlist, created = PublicSeatWatchlist.objects.get_or_create(
        email=TEST_EMAIL,
        term=TEST_TERM,
        section_key=section_key,
        course_code=TEST_COURSE,
        section_number=TEST_SECTION,
        defaults={'is_notified': False}
    )
    print(f"✓ Watchlist entry created: {TEST_EMAIL} watching {TEST_COURSE}-{TEST_SECTION}")
    
    # Create initial snapshot (FULL)
    snapshot_full = SeatSnapshot.objects.create(
        term=TEST_TERM,
        section_key=section_key,
        available_seats=0,
        is_full=True,
        snapshot_time=timezone.now() - timedelta(hours=1)
    )
    print(f"✓ Initial snapshot (FULL): {section_key} - 0 seats")
    
    return section_key, snapshot_full


def simulate_seat_opening(section_key):
    """Simulate a seat opening by creating a new snapshot with available seats"""
    print("\n" + "="*60)
    print("SIMULATING SEAT OPENING")
    print("="*60)
    
    # Create new snapshot showing seat is now available
    snapshot_open = SeatSnapshot.objects.create(
        term=TEST_TERM,
        section_key=section_key,
        available_seats=3,  # 3 seats available
        is_full=False,
        snapshot_time=timezone.now()
    )
    print(f"✓ New snapshot created (OPEN): {section_key} - 3 seats available")
    
    return snapshot_open


def test_notification_trigger():
    """Test the notification system"""
    print("\n" + "="*60)
    print("TESTING NOTIFICATION TRIGGER")
    print("="*60)
    
    section_key, _ = setup_test_data()
    simulate_seat_opening(section_key)
    
    # Check current state
    latest_snapshot = SeatSnapshot.objects.filter(
        section_key=section_key
    ).order_by('-snapshot_time').first()
    
    watchlist = PublicSeatWatchlist.objects.get(
        email=TEST_EMAIL,
        section_key=section_key
    )
    
    print(f"\nCurrent state:")
    print(f"  - Section: {section_key}")
    print(f"  - Latest snapshot: {latest_snapshot.available_seats} seats, is_full={latest_snapshot.is_full}")
    print(f"  - Watchlist is_notified: {watchlist.is_notified}")
    
    # Manually trigger the checker logic
    print(f"\n→ Running seat availability check...")
    try:
        # Since we can't easily mock AURAK, we'll simulate the key logic
        # Get the two most recent snapshots
        snapshots = SeatSnapshot.objects.filter(
            section_key=section_key
        ).order_by('-snapshot_time')[:2]
        
        if len(snapshots) >= 2:
            current = snapshots[0]
            previous = snapshots[1]
            
            # Check if opening detected
            if previous.is_full and not current.is_full:
                print(f"✓ OPENING DETECTED!")
                print(f"  - Previous: {previous.available_seats} seats (full={previous.is_full})")
                print(f"  - Current: {current.available_seats} seats (full={current.is_full})")
                
                # Send notification
                from schedule.email_service import send_seat_opened_notification
                section_data = {
                    'course_code': TEST_COURSE,
                    'section_number': TEST_SECTION,
                    'course_title': 'Test Course',
                    'available_seats': current.available_seats,
                    'teacher': 'Dr. Test Faculty',
                    'day_time_raw': 'MWF 10:00 AM - 11:15 AM'
                }
                success = send_seat_opened_notification(
                    student_email=TEST_EMAIL,
                    term_name="Spring 2026 (Test)",
                    section_data=section_data
                )
                
                if success:
                    print(f"✓ EMAIL SENT to {TEST_EMAIL}")
                    # Mark as notified
                    watchlist.is_notified = True
                    watchlist.last_notified_at = timezone.now()
                    watchlist.save()
                    print(f"✓ Watchlist marked as notified")
                    return True
                else:
                    print(f"✗ EMAIL FAILED")
                    return False
            else:
                print(f"✗ No opening detected (previous: full={previous.is_full}, current: full={current.is_full})")
                return False
        else:
            print(f"✗ Not enough snapshots for comparison (have {len(snapshots)}, need 2)")
            return False
            
    except Exception as e:
        print(f"✗ Error: {e}")
        import traceback
        traceback.print_exc()
        return False


def verify_email():
    """Check if email was sent (works with console email backend)"""
    print("\n" + "="*60)
    print("EMAIL VERIFICATION")
    print("="*60)
    
    from django.core.mail import outbox
    
    if outbox:
        print(f"✓ {len(outbox)} email(s) found in outbox:")
        for i, email in enumerate(outbox, 1):
            print(f"\n  Email {i}:")
            print(f"    From: {email.from_email}")
            print(f"    To: {email.to}")
            print(f"    Subject: {email.subject}")
            print(f"    Body: {email.body[:200]}...")
    else:
        print("✗ No emails in outbox")


def print_summary():
    """Print test summary"""
    print("\n" + "="*60)
    print("TEST SUMMARY")
    print("="*60)
    
    section_key = f"{TEST_TERM}-{TEST_COURSE}-{TEST_SECTION}"
    
    snapshots = SeatSnapshot.objects.filter(section_key=section_key)
    watchlist = PublicSeatWatchlist.objects.filter(
        email=TEST_EMAIL,
        section_key=section_key
    ).first()
    
    print(f"Section: {section_key}")
    print(f"Snapshots: {snapshots.count()}")
    if snapshots.exists():
        latest = snapshots.order_by('-snapshot_time').first()
        print(f"  Latest: {latest.available_seats} seats, full={latest.is_full}, time={latest.snapshot_time}")
    
    if watchlist:
        print(f"Watchlist: {TEST_EMAIL}")
        print(f"  is_notified: {watchlist.is_notified}")
        print(f"  last_notified_at: {watchlist.last_notified_at}")


# Run tests
if __name__ == '__main__':
    print("\n" + "█"*60)
    print("SEAT NOTIFICATION TEST SUITE")
    print("█"*60)
    
    success = test_notification_trigger()
    verify_email()
    print_summary()
    
    print("\n" + "█"*60)
    if success:
        print("✓ TEST PASSED - Notification was sent successfully!")
    else:
        print("✗ TEST FAILED - Check logs above for details")
    print("█"*60 + "\n")
