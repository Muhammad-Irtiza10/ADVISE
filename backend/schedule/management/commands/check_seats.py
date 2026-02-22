"""
Management command to check seat availability and send notifications.

Usage:
    python manage.py check_seats --term 2026SP
    python manage.py check_seats --all  # Check all active terms
    python manage.py check_seats  # Check all active terms (default)
"""
from django.core.management.base import BaseCommand, CommandError
from schedule.models import TermConfiguration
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

    def handle(self, *args, **options):
        term_code = options.get('term')
        check_all = options.get('all')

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
                    fetch_schedule_func=fetch_schedule_from_aurak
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
        
        # Next steps
        self.stdout.write('\n💡 Next Steps:')
        self.stdout.write('   1. Set up a cron job to run this every 5-15 minutes')
        self.stdout.write('   2. Example: */10 * * * * cd /path/to/backend && python manage.py check_seats')
        self.stdout.write('   3. Or use Django-Q/Celery for scheduled tasks')
