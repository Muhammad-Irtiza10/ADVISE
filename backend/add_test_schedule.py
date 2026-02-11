"""
Quick script to add a test schedule to database AND parse it
Run from backend directory: python add_test_schedule.py
"""
import os
import sys
import django
import shutil
from pathlib import Path

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Schedule
from django.core.management import call_command

# Path to schedule file
schedule_path = Path(__file__).parent.parent / '_streamlit_prototypes' / 'data' / 'schedule.docx'

if not schedule_path.exists():
    print(f"❌ Schedule file not found: {schedule_path}")
    sys.exit(1)

# Create media directory if it doesn't exist
media_dir = Path(__file__).parent / 'media' / 'schedules'
media_dir.mkdir(parents=True, exist_ok=True)

# Copy file to media directory
dest_path = media_dir / 'schedule_CS_2021-2022.docx'
shutil.copy(schedule_path, dest_path)

# Create Schedule record
schedule, created = Schedule.objects.get_or_create(
    academic_year='2021-2022',
    major='CS',
    defaults={'docx_file': 'schedules/schedule_CS_2021-2022.docx'}
)

if created:
    print(f"✅ Schedule created: {schedule}")
else:
    print(f"ℹ️  Schedule already exists: {schedule}")
    # Update the file path in case it changed
    schedule.docx_file = 'schedules/schedule_CS_2021-2022.docx'
    schedule.save()

print(f"📁 File location: {dest_path}")

# Parse the schedule to populate courses
print(f"\n🔄 Parsing schedule and creating courses...")
try:
    call_command('parse_schedule', '2021-2022', 'CS')
    print(f"\n✅ Schedule uploaded and parsed successfully!")
    print(f"🎓 Courses have been created/updated with year/semester positions")
except Exception as e:
    print(f"\n❌ Error parsing schedule: {e}")
    sys.exit(1)
