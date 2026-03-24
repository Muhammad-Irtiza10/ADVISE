"""
Management command to check seat availability and send notifications.

Usage:
    python manage.py check_seats --term 2026SP
    python manage.py check_seats --all  # Check all active terms
    python manage.py check_seats  # Check all active terms (default)
"""
from django.core.management.base import BaseCommand, CommandError
from schedule.models import TermConfiguration, SeatSnapshot
from schedule.seat_checker import check_seat_openings_for_term
from schedule.views import fetch_schedule_from_aurak


class Command(BaseCommand):
    help = 'Check seat availability for courses and send notifications for watchlist items'

    def add_arguments(self, parser):
        parser.add_argument(
            '--term',
            type=str,
            help='Specific term code to check (e.g., 2026SP)',
        )
        parser.add_argument(
            '--all',
            action='store_true',
            help='Check all active terms',
        )
        parser.add_argument(
            '--mock-open-section',
            type=str,
            help='Test mode: force one section_key to appear open in fetched data (e.g., "2025FA|ARAB 211|90")',
        )
        parser.add_argument(
            '--mock-open-seats',
            type=int,
            default=1,
            help='Test mode: available seats to inject for --mock-open-section (default: 1)',
        )
        parser.add_argument(
            '--mock-baseline-full',
            action='store_true',
            help='Test mode: create an immediate full snapshot (0 seats) before checking to guarantee FULL->AVAILABLE transition',
        )

    def handle(self, *args, **options):
        term_code = options.get('term')
        mock_open_section = options.get('mock_open_section')
        mock_open_seats = options.get('mock_open_seats')
        mock_baseline_full = options.get('mock_baseline_full')

        mock_term = None
        mock_state = {'matched': False}

        if mock_open_section:
            parts = mock_open_section.split('|')
            if len(parts) != 3:
                raise CommandError('--mock-open-section must be in format TERM|COURSE CODE|SECTION')
            mock_term = parts[0]
            if not term_code:
                term_code = mock_term

            self.stdout.write(self.style.WARNING(
                f'🧪 Test mode enabled: forcing {mock_open_section} to {mock_open_seats} seat(s)'
            ))

            if mock_baseline_full:
                SeatSnapshot.objects.create(
                    term=mock_term,
                    section_key=mock_open_section,
                    available_seats=0,
                    is_full=True,
                )
                self.stdout.write(self.style.WARNING(
                    f'🧪 Baseline created: {mock_open_section} set to FULL (0 seats)'
                ))

        # Determine which terms to check
        if term_code:
            # Specific term
            try:
                term_config = TermConfiguration.objects.get(term_code=term_code, is_active=True)
                terms = [term_config]
            except TermConfiguration.DoesNotExist:
                raise CommandError(f'Term {term_code} not found or not active')
        else:
            # All active terms (default behavior)
            terms = TermConfiguration.objects.filter(is_active=True)
            if not terms.exists():
                self.stdout.write(self.style.WARNING('⚠ No active terms found'))
                return

        def fetch_with_optional_mock(term_url, current_term_code):
            sections = fetch_schedule_from_aurak(term_url, current_term_code)
            if not mock_open_section or current_term_code != mock_term:
                return sections

            for section in sections:
                if section.get('section_key') == mock_open_section:
                    section['available_seats'] = mock_open_seats
                    section['is_full'] = mock_open_seats <= 0
                    mock_state['matched'] = True
                    break
            return sections

        # Check each term
        total_opened = 0
        total_notifications = 0
        total_snapshots = 0

        for term in terms:
            self.stdout.write(f'\n🔍 Checking {term.term_name} ({term.term_code})...')
            
            try:
                # Run seat checking
                results = check_seat_openings_for_term(
                    term_code=term.term_code,
                    fetch_schedule_func=fetch_with_optional_mock
                )
                
                # Display results
                self.stdout.write(
                    f'   📊 Snapshots created: {results["snapshots_created"]}'
                )
                
                if results['opened_sections'] > 0:
                    self.stdout.write(
                        self.style.SUCCESS(
                            f'   ✅ Seats opened: {results["opened_sections"]}'
                        )
                    )
                
                if results['notifications_sent'] > 0:
                    self.stdout.write(
                        self.style.SUCCESS(
                            f'   📧 Notifications sent: {results["notifications_sent"]}'
                        )
                    )
                
                if results['notifications_failed'] > 0:
                    self.stdout.write(
                        self.style.WARNING(
                            f'   ⚠ Notifications failed: {results["notifications_failed"]}'
                        )
                    )
                
                # Accumulate totals
                total_opened += results['opened_sections']
                total_notifications += results['notifications_sent']
                total_snapshots += results['snapshots_created']
                
            except Exception as e:
                self.stdout.write(
                    self.style.ERROR(f'   ❌ Error checking {term.term_code}: {str(e)}')
                )

        # Summary
        self.stdout.write('\n' + '='*60)
        self.stdout.write(self.style.SUCCESS(
            f'✓ Checked {len(terms)} term(s)'
        ))
        self.stdout.write(f'  Total snapshots: {total_snapshots}')
        if total_opened > 0:
            self.stdout.write(f'  Total seats opened: {total_opened}')
        if total_notifications > 0:
            self.stdout.write(f'  Total notifications: {total_notifications}')
        self.stdout.write('='*60)

        if mock_open_section and not mock_state['matched']:
            self.stdout.write(self.style.WARNING(
                f'⚠ Test mode section not found in fetched data: {mock_open_section}'
            ))
            self.stdout.write(self.style.WARNING(
                '  Make sure the selected section exists in the active term schedule.'
            ))
        
        # Next steps
        self.stdout.write('\n💡 Next Steps:')
        self.stdout.write('   1. Set up a cron job to run this every 5-15 minutes')
        self.stdout.write('   2. Example: */10 * * * * cd /path/to/backend && python manage.py check_seats')
        self.stdout.write('   3. Or use Django-Q/Celery for scheduled tasks')
