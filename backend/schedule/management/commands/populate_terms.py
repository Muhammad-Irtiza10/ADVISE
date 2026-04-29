"""
Management command to populate initial term configurations
"""
from django.core.management.base import BaseCommand
from schedule.models import TermConfiguration
from datetime import date


class Command(BaseCommand):
    help = 'Populate initial term configurations for AURAK'

    def handle(self, *args, **options):
        terms = [
            {
                'term_code': '2026SP',
                'term_name': 'Spring 2026',
                'schedule_url': 'https://banner.aurak.ac.ae/PROD/ar_ara_web_full_pr.p_view_web_page',
                'is_active': True,
                'start_date': date(2026, 1, 1),
                'end_date': date(2026, 5, 31),
            },
        ]
        
        created_count = 0
        updated_count = 0
        
        for term_data in terms:
            term, created = TermConfiguration.objects.get_or_create(
                term_code=term_data['term_code'],
                defaults=term_data
            )

            if not created:
                term.term_name = term_data['term_name']
                term.schedule_url = term_data['schedule_url']
                term.start_date = term_data['start_date']
                term.end_date = term_data['end_date']
                term.save(update_fields=['term_name', 'schedule_url', 'start_date', 'end_date', 'updated_at'])
            
            if created:
                created_count += 1
                self.stdout.write(
                    self.style.SUCCESS(f'✓ Created term: {term.term_name}')
                )
            else:
                updated_count += 1
                self.stdout.write(
                    self.style.WARNING(f'↻ Updated term: {term.term_name}')
                )
        
        self.stdout.write(
            self.style.SUCCESS(
                f'\nSummary: {created_count} created, {updated_count} updated'
            )
        )
        self.stdout.write(
            self.style.SUCCESS(
                '\n📝 You can add more terms via Django Admin at /admin/schedule/termconfiguration/'
            )
        )
