import os
import django
import sys
import re

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Course
from collections import defaultdict

print("=" * 60)
print("FIXING DUPLICATE COURSES")
print("=" * 60)

# Group courses by code + year + semester
course_groups = defaultdict(list)

for course in Course.objects.all().order_by('code', 'year', 'semester'):
    key = f"{course.code}|{course.year}|{course.semester}"
    course_groups[key].append(course)

# Find and fix duplicates
duplicates = {k: v for k, v in course_groups.items() if len(v) > 1}

deleted_count = 0
cleaned_count = 0

if duplicates:
    print(f"\nProcessing {len(duplicates)} sets of duplicates...\n")
    
    for key, courses in duplicates.items():
        code, year, sem = key.split('|')
        
        # Separate by whether they have prerequisites/corequisites
        with_relations = [c for c in courses if c.prerequisites.count() > 0 or c.corequisites_from.count() > 0]
        without_relations = [c for c in courses if c.prerequisites.count() == 0 and c.corequisites_from.count() == 0]
        
        # Keep the one with relations, delete others
        if with_relations:
            # Keep first one with relations
            keep = with_relations[0]
            
            # Delete all others
            for c in courses:
                if c.id != keep.id:
                    print(f"  ❌ Deleting: ID {c.id} - {c.code} - {c.title[:50]}")
                    c.delete()
                    deleted_count += 1
        elif len(without_relations) > 1:
            # No relations on any - keep first, delete rest
            keep = without_relations[0]
            for c in without_relations[1:]:
                print(f"  ❌ Deleting: ID {c.id} - {c.code} - {c.title[:50]}")
                c.delete()
                deleted_count += 1

print(f"\n✅ Deleted {deleted_count} duplicate courses")

print("\n" + "=" * 60)
print("CLEANING COURSE TITLES")
print("=" * 60)

# Clean titles - remove (3:3:0) format and extra whitespace
for course in Course.objects.all():
    original = course.title
    
    # Remove patterns like (3:3:0) or (1:0:3) at the end
    cleaned = re.sub(r'\s*\(\d+:\d+:\d+\)\s*$', '', course.title)
    
    # Remove extra whitespace and newlines
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()
    
    if cleaned != original:
        course.title = cleaned
        course.save()
        cleaned_count += 1
        print(f"  ✅ Cleaned: {course.code} - '{original[:40]}...' → '{cleaned[:40]}'")

print(f"\n✅ Cleaned {cleaned_count} course titles")

print("\n" + "=" * 60)
print("FINAL COUNT")
print("=" * 60)
print(f"\nTotal courses remaining: {Course.objects.count()}")
print(f"Expected: ~663 courses (702 - 39 duplicates)")
