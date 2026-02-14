import os
import django
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Course

print("=" * 60)
print("DELETING ALL COURSES")
print("=" * 60)

count = Course.objects.count()
print(f"\nFound {count} courses in database")

confirmation = input("\nAre you sure you want to delete ALL courses? (yes/no): ")
if confirmation.lower() == 'yes':
    Course.objects.all().delete()
    print("\n✅ All courses deleted!")
else:
    print("\n❌ Deletion cancelled")
