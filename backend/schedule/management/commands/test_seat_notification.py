"""
Django Management Command: Test Seat Availability Notifications

Run: python manage.py test_seat_notification
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from schedule.models import (
    SeatSnapshot, PublicSeatWatchlist, TermConfiguration
)
from schedule.email_service import send_seat_opened_notification


class Command(BaseCommand):
    help = 'Test the seat availability notification system'

    def add_arguments(self, parser):
        parser.add_argument(
            '--email',
            type=str,
            default='test.student@example.com',
            help='Test email address'
        )
        parser.add_argument(
            '--course',
            type=str,
            default='CS101',
            help='Test course code'
        )
        parser.add_argument(
            '--section',
            type=str,
            default='A',
            help='Test section number'
        )
        parser.add_argument(
            '--term',
            type=str,
            default='2026SP',
            help='Test term code'
        )

    def handle(self, *args, **options):
        test_email = options['email']
        test_course = options['course']
        test_section = options['section']
        test_term = options['term']

        self.stdout.write(self.style.SUCCESS('\n' + '='*60))
        self.stdout.write(self.style.SUCCESS('SEAT NOTIFICATION TEST SUITE'))
        self.stdout.write(self.style.SUCCESS('='*60))

        section_key = f"{test_term}-{test_course}-{test_section}"

        # Setup test data
        self.stdout.write(self.style.SUCCESS('\nSTEP 1: Setting up test data'))
        self.stdout.write('-' * 60)

        term, created = TermConfiguration.objects.get_or_create(
            term_code=test_term,
            defaults={
                'term_name': f'{test_term} (Test)',
                'schedule_url': 'https://example.com/schedule',
                'is_active': True
            }
        )
        self.stdout.write(f"✓ Term: {term.term_name} (created={created})")

        # Clean up old test data
        PublicSeatWatchlist.objects.filter(email=test_email).delete()
        SeatSnapshot.objects.filter(section_key=section_key).delete()
        self.stdout.write(f"✓ Cleaned up old test data")

        # Create watchlist entry
        watchlist, created = PublicSeatWatchlist.objects.get_or_create(
            email=test_email,
            term=test_term,
            section_key=section_key,
            course_code=test_course,
            section_number=test_section,
            defaults={'is_notified': False}
        )
        self.stdout.write(
            f"✓ Watchlist entry: {test_email} watching {test_course}-{test_section}"
        )

        # Create initial snapshot (FULL)
        snapshot_full = SeatSnapshot.objects.create(
            term=test_term,
            section_key=section_key,
            available_seats=0,
            is_full=True
        )
        self.stdout.write(f"✓ Initial snapshot (FULL): {section_key} - 0 seats")

        # Simulate seat opening
        self.stdout.write(self.style.SUCCESS('\nSTEP 2: Simulating seat opening'))
        self.stdout.write('-' * 60)

        snapshot_open = SeatSnapshot.objects.create(
            term=test_term,
            section_key=section_key,
            available_seats=3,
            is_full=False
        )
        self.stdout.write(f"✓ New snapshot (OPEN): {section_key} - 3 seats")

        # Test notification trigger
        self.stdout.write(self.style.SUCCESS('\nSTEP 3: Testing notification trigger'))
        self.stdout.write('-' * 60)

        latest_snapshot = SeatSnapshot.objects.filter(
            section_key=section_key
        ).order_by('-snapshot_time').first()

        self.stdout.write(f"Current state:")
        self.stdout.write(f"  - Section: {section_key}")
        self.stdout.write(
            f"  - Latest: {latest_snapshot.available_seats} seats, "
            f"full={latest_snapshot.is_full}"
        )
        self.stdout.write(f"  - Watchlist is_notified: {watchlist.is_notified}")

        # Check for opening
        snapshots = SeatSnapshot.objects.filter(
            section_key=section_key
        ).order_by('-snapshot_time')[:2]

        if len(snapshots) >= 2:
            current = snapshots[0]
            previous = snapshots[1]

            if previous.is_full and not current.is_full:
                self.stdout.write(self.style.SUCCESS('✓ OPENING DETECTED!'))
                self.stdout.write(f"  - Previous: {previous.available_seats} seats (full)")
                self.stdout.write(f"  - Current: {current.available_seats} seats (available)")

                # Send notification
                self.stdout.write(self.style.SUCCESS('\nSTEP 4: Sending email notification'))
                self.stdout.write('-' * 60)

                section_data = {
                    'course_code': test_course,
                    'section_number': test_section,
                    'course_title': 'Test Notification Course',
                    'available_seats': current.available_seats,
                    'teacher': 'Dr. Faculty Member',
                    'day_time_raw': 'MWF 10:00 AM - 11:15 AM'
                }

                success = send_seat_opened_notification(
                    student_email=test_email,
                    term_name=term.term_name,
                    section_data=section_data
                )

                if success:
                    self.stdout.write(self.style.SUCCESS(f'✓ EMAIL SENT to {test_email}'))
                    watchlist.is_notified = True
                    watchlist.last_notified_at = timezone.now()
                    watchlist.save()
                    self.stdout.write(self.style.SUCCESS('✓ Watchlist marked as notified'))
                    test_passed = True
                else:
                    self.stdout.write(self.style.WARNING('✗ EMAIL FAILED'))
                    test_passed = False
            else:
                self.stdout.write(self.style.WARNING('✗ No opening detected'))
                test_passed = False
        else:
            self.stdout.write(self.style.WARNING(
                f'✗ Not enough snapshots (have {len(snapshots)}, need 2)'
            ))
            test_passed = False

        # Summary
        self.stdout.write(self.style.SUCCESS('\nSTEP 5: Test summary'))
        self.stdout.write('-' * 60)

        final_snapshot = SeatSnapshot.objects.filter(
            section_key=section_key
        ).order_by('-snapshot_time').first()

        final_watchlist = PublicSeatWatchlist.objects.filter(
            email=test_email,
            section_key=section_key
        ).first()

        self.stdout.write(f"Section: {section_key}")
        self.stdout.write(f"Snapshots: {SeatSnapshot.objects.filter(section_key=section_key).count()}")
        if final_snapshot:
            self.stdout.write(
                f"  Latest: {final_snapshot.available_seats} seats, "
                f"full={final_snapshot.is_full}"
            )

        if final_watchlist:
            self.stdout.write(f"Watchlist: {test_email}")
            self.stdout.write(f"  is_notified: {final_watchlist.is_notified}")
            self.stdout.write(f"  last_notified_at: {final_watchlist.last_notified_at}")

        # Final result
        self.stdout.write(self.style.SUCCESS('\n' + '█'*60))
        if test_passed:
            self.stdout.write(self.style.SUCCESS(
                '✓ TEST PASSED - Notification sent successfully!'
            ))
        else:
            self.stdout.write(self.style.WARNING('✗ TEST FAILED - Check above for details'))
        self.stdout.write(self.style.SUCCESS('█'*60 + '\n'))
