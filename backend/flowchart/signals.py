"""
Signals for automatic schedule parsing when files are uploaded.
"""

from django.db.models.signals import post_save
from django.dispatch import receiver
from django.core.management import call_command
from .models import Schedule


@receiver(post_save, sender=Schedule)
def parse_schedule_on_upload(sender, instance, created, **kwargs):
    """
    Automatically parse schedule DOCX file when a Schedule is created or updated.
    This populates Course records with year/semester positioning.
    """
    if instance.docx_file:
        try:
            # Call the parse_schedule management command
            call_command(
                'parse_schedule',
                instance.academic_year,
                instance.major,
                verbosity=0  # Silent mode
            )
            print(f"✅ Auto-parsed schedule: {instance}")
        except Exception as e:
            print(f"⚠️  Error auto-parsing schedule {instance}: {e}")
