import os
import django
import sys

# Add the backend directory to the path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Course

print("=" * 60)
print("COURSES WITH EMPTY/NULL CODE:")
print("=" * 60)
placeholders = Course.objects.filter(code__isnull=True) | Course.objects.filter(code='')
print(f"\nFound {placeholders.count()} courses with empty code\n")
for c in placeholders[:20]:
    print(f'Code: "{c.code}" | Title: "{c.title}" | Year: {c.year} | Sem: {c.semester}')

print("\n" + "=" * 60)
print("COURSES WITH 'GEN ED' AS CODE:")
print("=" * 60)
gen_eds = Course.objects.filter(code__iexact='GEN ED')
print(f"\nFound {gen_eds.count()} courses\n")
for c in gen_eds[:20]:
    print(f'Code: "{c.code}" | Title: "{c.title}" | Year: {c.year} | Sem: {c.semester}')

print("\n" + "=" * 60)
print("COURSES WITH 'Elective' IN TITLE:")
print("=" * 60)
electives = Course.objects.filter(title__icontains='Elective')
print(f"\nFound {electives.count()} courses\n")
for c in electives[:20]:
    print(f'Code: "{c.code}" | Title: "{c.title}" | Year: {c.year} | Sem: {c.semester}')
