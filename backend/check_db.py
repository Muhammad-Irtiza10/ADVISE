"""Quick script to check database counts"""
import os
import sys
import django

current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, current_dir)
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Course, CoursePrerequisite, CourseCorequisite

print("\n=== DATABASE STATISTICS ===")
print(f"Courses: {Course.objects.count()}")
print(f"Prerequisites: {CoursePrerequisite.objects.count()}")
print(f"Corequisites: {CourseCorequisite.objects.count()}")
print("===========================\n")
