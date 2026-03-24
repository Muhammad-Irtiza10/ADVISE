"""
Django Management Command: Real Data Notification Test

Run: python manage.py test_real_seats --help
"""
from django.core.management.base import BaseCommand
from schedule.models import SeatSnapshot, PublicSeatWatchlist
from django.utils import timezone


class Command(BaseCommand):
    help = 'Manage real seat notification testing'

    def add_arguments(self, parser):
        parser.add_argument(
            '--action',
            type=str,
            choices=['list-full', 'list-available', 'open-seat', 'fill-seat', 'check-watchlist', 'clear-watchlist'],
            required=True,
            help='Action to perform'
        )
        parser.add_argument(
            '--section',
            type=str,
            help='Section key (e.g., "2025FA|BIOL 113|5")'
        )
        parser.add_argument(
            '--email',
            type=str,
            help='Student email'
        )
        parser.add_argument(
            '--seats',
            type=int,
            help='Number of seats to open'
        )

    def handle(self, *args, **options):
        action = options['action']

        if action == 'list-full':
            self.list_full_courses()
        elif action == 'list-available':
            self.list_available_courses()
        elif action == 'open-seat':
            self.open_seat(options['section'], options['seats'])
        elif action == 'fill-seat':
            self.fill_seat(options['section'])
        elif action == 'check-watchlist':
            self.check_watchlist(options['email'])
        elif action == 'clear-watchlist':
            self.clear_watchlist(options['email'])

    def list_full_courses(self):
        """List all FULL courses available to trigger a notification"""
        self.stdout.write(self.style.SUCCESS('\n' + '='*80))
        self.stdout.write(self.style.SUCCESS('FULL COURSES (0 Seats Available)'))
        self.stdout.write('='*80)

        # Get latest snapshot for each section
        snapshots = SeatSnapshot.objects.filter(is_full=True).order_by('section_key', '-snapshot_time').distinct('section_key')
        
        if not snapshots.exists():
            self.stdout.write(self.style.WARNING('No full courses found'))
            return

        for i, snapshot in enumerate(snapshots[:20], 1):
            self.stdout.write(
                f"\n{i}. {snapshot.section_key}\n"
                f"   Seats: {snapshot.available_seats} | Full: {snapshot.is_full}\n"
                f"   Last update: {snapshot.snapshot_time}"
            )

        self.stdout.write(self.style.SUCCESS('\n' + '='*80))
        self.stdout.write("Pick one and use: --section '<section_key>' --open-seat --seats 5")
        self.stdout.write('='*80 + '\n')

    def list_available_courses(self):
        """List all courses with available seats"""
        self.stdout.write(self.style.SUCCESS('\n' + '='*80))
        self.stdout.write(self.style.SUCCESS('COURSES WITH AVAILABLE SEATS'))
        self.stdout.write('='*80)

        snapshots = SeatSnapshot.objects.filter(is_full=False).order_by('section_key', '-snapshot_time').distinct('section_key')
        
        if not snapshots.exists():
            self.stdout.write(self.style.WARNING('No available courses found'))
            return

        for i, snapshot in enumerate(snapshots[:20], 1):
            self.stdout.write(
                f"\n{i}. {snapshot.section_key}\n"
                f"   Seats: {snapshot.available_seats} | Full: {snapshot.is_full}\n"
                f"   Last update: {snapshot.snapshot_time}"
            )

        self.stdout.write(self.style.SUCCESS('\n' + '='*80 + '\n'))

    def open_seat(self, section_key, seats):
        """Open seats in a course (simulate FULL -> AVAILABLE)"""
        if not section_key or seats is None:
            self.stdout.write(self.style.ERROR('--section and --seats required'))
            return

        self.stdout.write(self.style.SUCCESS('\n' + '='*80))
        self.stdout.write(self.style.SUCCESS('OPENING SEATS IN COURSE'))
        self.stdout.write('='*80)

        try:
            # Get the latest snapshot for this section
            latest = SeatSnapshot.objects.filter(
                section_key=section_key
            ).order_by('-snapshot_time').first()

            if not latest:
                self.stdout.write(self.style.ERROR(f'Course not found: {section_key}'))
                return

            # Create new snapshot with seats available
            new_snapshot = SeatSnapshot.objects.create(
                term=latest.term,
                section_key=section_key,
                available_seats=seats,
                is_full=False,
                snapshot_time=timezone.now()
            )

            self.stdout.write(self.style.SUCCESS(f'✓ Seats opened!'))
            self.stdout.write(f"\nBefore: {latest.available_seats} seats, full={latest.is_full}")
            self.stdout.write(f"After:  {new_snapshot.available_seats} seats, full={new_snapshot.is_full}")
            self.stdout.write(f"Time:   {new_snapshot.snapshot_time}")
            
            self.stdout.write(self.style.WARNING(
                '\nℹ️  The scheduler will detect this in the next check (every 5 minutes)'
            ))
            self.stdout.write(self.style.WARNING(
                'Anyone with this course in their watchlist will get an email!\n'
            ))
            self.stdout.write('='*80 + '\n')

        except Exception as e:
            self.stdout.write(self.style.ERROR(f'Error: {e}'))

    def fill_seat(self, section_key):
        """Fill all seats (simulate AVAILABLE -> FULL)"""
        if not section_key:
            self.stdout.write(self.style.ERROR('--section required'))
            return

        self.stdout.write(self.style.SUCCESS('\n' + '='*80))
        self.stdout.write(self.style.SUCCESS('FILLING SEATS IN COURSE'))
        self.stdout.write('='*80)

        try:
            latest = SeatSnapshot.objects.filter(
                section_key=section_key
            ).order_by('-snapshot_time').first()

            if not latest:
                self.stdout.write(self.style.ERROR(f'Course not found: {section_key}'))
                return

            new_snapshot = SeatSnapshot.objects.create(
                term=latest.term,
                section_key=section_key,
                available_seats=0,
                is_full=True,
                snapshot_time=timezone.now()
            )

            self.stdout.write(self.style.SUCCESS(f'✓ Course filled!'))
            self.stdout.write(f"\nBefore: {latest.available_seats} seats available")
            self.stdout.write(f"After:  {new_snapshot.available_seats} seats (FULL)")
            self.stdout.write('='*80 + '\n')

        except Exception as e:
            self.stdout.write(self.style.ERROR(f'Error: {e}'))

    def check_watchlist(self, email):
        """Check watchlist entries for a student"""
        if not email:
            self.stdout.write(self.style.ERROR('--email required'))
            return

        self.stdout.write(self.style.SUCCESS('\n' + '='*80))
        self.stdout.write(self.style.SUCCESS(f'WATCHLIST FOR: {email}'))
        self.stdout.write('='*80)

        entries = PublicSeatWatchlist.objects.filter(email=email)

        if not entries.exists():
            self.stdout.write(self.style.WARNING('No watchlist entries found'))
            self.stdout.write('='*80 + '\n')
            return

        for i, entry in enumerate(entries, 1):
            self.stdout.write(f"\n{i}. {entry.section_key}")
            self.stdout.write(f"   Course: {entry.course_code} - Section {entry.section_number}")
            self.stdout.write(f"   Term: {entry.term}")
            self.stdout.write(f"   Notified: {entry.is_notified}")
            self.stdout.write(f"   Last notified: {entry.last_notified_at}")

        self.stdout.write(self.style.SUCCESS('\n' + '='*80 + '\n'))

    def clear_watchlist(self, email):
        """Clear all watchlist entries for a student"""
        if not email:
            self.stdout.write(self.style.ERROR('--email required'))
            return

        self.stdout.write(self.style.SUCCESS('\n' + '='*80))
        self.stdout.write(self.style.WARNING(f'Clearing watchlist for: {email}'))

        count, _ = PublicSeatWatchlist.objects.filter(email=email).delete()

        self.stdout.write(self.style.SUCCESS(f'✓ Deleted {count} entries'))
        self.stdout.write('='*80 + '\n')
