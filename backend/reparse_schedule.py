import os
import django
import sys

# Add the backend directory to the path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Schedule
from django.core.management import call_command

print("=" * 60)
print("FINDING SCHEDULES IN DATABASE")
print("=" * 60)

schedules = Schedule.objects.all()
print(f"\nFound {schedules.count()} schedule(s)\n")

for schedule in schedules:
    print(f"Schedule: {schedule.academic_year} - {schedule.major}")
    print(f"File: {schedule.docx_file}")
    print()
    
    # Re-parse this schedule
    print(f"Re-parsing {schedule.academic_year} {schedule.major}...")
    try:
        call_command('parse_schedule', schedule.academic_year, schedule.major)
        print("✅ Success!")
    except Exception as e:
        print(f"❌ Error: {e}")
    print("=" * 60)
