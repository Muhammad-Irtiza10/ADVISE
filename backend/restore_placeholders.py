import os
import django
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Course

print("=" * 60)
print("RESTORING MISSING PLACEHOLDER COURSES")
print("=" * 60)

# Check what placeholders exist
existing_placeholders = Course.objects.filter(code='')
print(f"\nCurrent placeholder courses: {existing_placeholders.count()}")
for p in existing_placeholders:
    print(f"  - {p.title} ({p.year}/{p.semester})")

# Define the placeholders that should exist
required_placeholders = [
    {"code": "", "title": "Free Elective I", "credits": 3, "year": "Y4", "semester": "S1"},
    {"code": "", "title": "Free Elective II", "credits": 3, "year": "Y4", "semester": "S2"},
    {"code": "", "title": "Technical Elective I", "credits": 3, "year": "Y4", "semester": "S1"},
    {"code": "", "title": "Technical Elective II", "credits": 3, "year": "Y4", "semester": "S2"},
]

print("\n" + "=" * 60)
print("CREATING MISSING PLACEHOLDERS")
print("=" * 60)

created_count = 0

for placeholder_data in required_placeholders:
    # Check if this placeholder exists
    exists = Course.objects.filter(
        code=placeholder_data['code'],
        title=placeholder_data['title'],
        year=placeholder_data['year'],
        semester=placeholder_data['semester']
    ).exists()
    
    if not exists:
        # Create it
        course = Course.objects.create(**placeholder_data)
        print(f"  ✅ Created: {course.title} ({course.year}/{course.semester})")
        created_count += 1
    else:
        print(f"  ℹ️  Already exists: {placeholder_data['title']} ({placeholder_data['year']}/{placeholder_data['semester']})")

print(f"\n✅ Created {created_count} missing placeholder(s)")

print("\n" + "=" * 60)
print("FINAL PLACEHOLDER COUNT")
print("=" * 60)

final_placeholders = Course.objects.filter(code='')
print(f"\nTotal placeholder courses: {final_placeholders.count()}")
for p in final_placeholders.order_by('year', 'semester', 'title'):
    print(f"  - {p.title} ({p.year}/{p.semester})")
