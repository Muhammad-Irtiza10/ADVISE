"""
Django Management Command: Test Notifications with Mock Data

This command allows testing the notification system without relying on live AURAK data.

Usage:
    python manage.py test_notification_flow --email <email> --section <section_key>
    
Example:
    python manage.py test_notification_flow --email rashid.ibrahim@aurak.ac.ae --section "2025FA|ARAB 211|90"
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from schedule.models import SeatSnapshot, PublicSeatWatchlist
from schedule.email_service import send_seat_opened_notification


class Command(BaseCommand):
    help = 'Test the complete notification flow with mock data'

    def add_arguments(self, parser):
        parser.add_argument('--email', type=str, required=True, help='Email to test')
        parser.add_argument('--section', type=str, required=True, help='Section key (e.g., 2025FA|ARAB 211|90)')

    def handle(self, *args, **options):
        email = options['email']
        section_key = options['section']
        
        term = section_key.split('|')[0]

        self.stdout.write(self.style.SUCCESS('\n' + '='*80))
        self.stdout.write(self.style.SUCCESS('MANUAL NOTIFICATION TEST'))
        self.stdout.write('='*80)

        # Check if email is in watchlist
        self.stdout.write(f'\nStep 1: Checking watchlist')
        self.stdout.write('-' * 80)
        
        try:
            watchlist = PublicSeatWatchlist.objects.get(email=email, section_key=section_key)
            self.stdout.write(self.style.SUCCESS(f'✓ Found watchlist entry: {email} watching {section_key}'))
        except PublicSeatWatchlist.DoesNotExist:
            self.stdout.write(self.style.ERROR(f'✗ Email not in watchlist: {email}'))
            return

        # Get latest snapshot
        self.stdout.write(f'\nStep 2: Checking latest seat status')
        self.stdout.write('-' * 80)
        
        latest = SeatSnapshot.objects.filter(section_key=section_key).order_by('-snapshot_time').first()
        if latest:
            self.stdout.write(f'Current status: {latest.available_seats} seats, full={latest.is_full}')
        else:
            self.stdout.write(self.style.WARNING('No snapshot history found'))
            return

        # Simulate seat opening by directly sending the notification
        self.stdout.write(f'\nStep 3: Sending notification email')
        self.stdout.write('-' * 80)
        
        try:
            # Extract course info from section_key
            parts = section_key.split('|')
            course_code = parts[1]
            section_number = parts[2]
            
            # Get term name
            from schedule.models import TermConfiguration
            try:
                term_config = TermConfiguration.objects.get(term_code=term)
                term_name = term_config.term_name
            except:
                term_name = f"Term {term}"
            
            section_data = {
                'course_code': course_code,
                'section_number': section_number,
                'course_title': f'Test Course {course_code}',
                'available_seats': latest.available_seats,
                'teacher': 'Dr. Faculty',
                'day_time_raw': 'TBA'
            }
            
            success = send_seat_opened_notification(
                student_email=email,
                term_name=term_name,
                section_data=section_data
            )
            
            if success:
                self.stdout.write(self.style.SUCCESS(f'✓ Email sent to {email}'))
                
                # Mark watchlist as notified
                watchlist.is_notified = True
                watchlist.last_notified_at = timezone.now()
                watchlist.save()
                self.stdout.write(self.style.SUCCESS('✓ Watchlist marked as notified'))
            else:
                self.stdout.write(self.style.WARNING('✗ Email sending failed (may be using console backend)'))
                
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'✗ Error: {e}'))
            import traceback
            traceback.print_exc()
            return

        # Summary
        self.stdout.write(f'\n' + '='*80)
        self.stdout.write(self.style.SUCCESS('✓ TEST COMPLETE'))
        self.stdout.write('='*80)
        
        # Check console output
        self.stdout.write(f'\nℹ️  Check your terminal/console for email output (console email backend is active)')
        self.stdout.write(f'The email should look like:')
        self.stdout.write(f'  Subject: [AURAK Seat Alert] Seat opened: {course_code}-{section_number} ({term_name})')
        self.stdout.write(f'  To: {email}')
