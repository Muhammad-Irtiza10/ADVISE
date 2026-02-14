import os
import django
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Course
from collections import defaultdict

print("=" * 60)
print("FINDING DUPLICATE COURSES")
print("=" * 60)

# Group courses by code + year + semester (should be unique)
course_groups = defaultdict(list)

for course in Course.objects.all().order_by('code', 'year', 'semester'):
    key = f"{course.code}|{course.year}|{course.semester}"
    course_groups[key].append(course)

# Find duplicates
duplicates = {k: v for k, v in course_groups.items() if len(v) > 1}

if duplicates:
    print(f"\nFound {len(duplicates)} sets of duplicate courses:\n")
    
    for key, courses in duplicates.items():
        code, year, sem = key.split('|')
        print(f"\nCode: '{code}' | Year: {year} | Semester: {sem}")
        print(f"  {len(courses)} entries:")
        for c in courses:
            prereqs = c.prerequisites.count()
            coreqs = c.corequisites_from.count()
            print(f"    ID: {c.id} | Title: '{c.title}' | Prerequisites: {prereqs} | Corequisites: {coreqs}")
else:
    print("\n✅ No duplicate courses found!")

print("\n" + "=" * 60)
print("TOTAL COURSE COUNT")
print("=" * 60)
print(f"\nTotal courses in database: {Course.objects.count()}")
