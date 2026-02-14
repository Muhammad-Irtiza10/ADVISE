import os
import django
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Course

print("=" * 60)
print("FINDING DUPLICATE GEN ED COURSES")
print("=" * 60)

gen_ed_courses = Course.objects.filter(code='GEN ED')
print(f"\nFound {gen_ed_courses.count()} GEN ED courses:\n")

for course in gen_ed_courses:
    print(f"ID: {course.id} | Code: '{course.code}' | Title: '{course.title}' | Year: {course.year} | Sem: {course.semester}")

print("\n" + "=" * 60)
print("DELETING INCORRECT ENTRY")
print("=" * 60)

# Delete the wrong one: Social and Behavioral Sciences Y3S1 (should be Y3S2)
try:
    wrong_course = Course.objects.get(
        code='GEN ED',
        title='Social and Behavioral Sciences',
        year='Y3',
        semester='S1'
    )
    print(f"\nFound incorrect course: {wrong_course.title} ({wrong_course.year}/{wrong_course.semester})")
    wrong_course.delete()
    print("✅ Deleted!")
except Course.DoesNotExist:
    print("\n❌ Course not found (maybe already deleted)")

print("\n" + "=" * 60)
print("REMAINING GEN ED COURSES")
print("=" * 60)

gen_ed_courses = Course.objects.filter(code='GEN ED')
print(f"\nNow have {gen_ed_courses.count()} GEN ED courses:\n")

for course in gen_ed_courses:
    print(f"Code: '{course.code}' | Title: '{course.title}' | Year: {course.year} | Sem: {course.semester}")
