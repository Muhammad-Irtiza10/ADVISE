"""
Script to fix credits by deleting all courses and re-parsing schedules.
This applies the fixed credit parsing logic to correctly read 1, 2, and 3 credit courses.
"""

import os
import sys
import django

# Setup Django
current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, current_dir)
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from django.core.management import call_command
from flowchart.models import Course, Schedule

def main():
    print("=" * 60)
    print("FIXING COURSE CREDITS")
    print("=" * 60)
    
    # Get count of existing courses
    course_count = Course.objects.count()
    print(f"\n📊 Current courses in database: {course_count}")
    
    # Get all schedules
    schedules = Schedule.objects.all()
    schedule_count = schedules.count()
    print(f"📊 Schedules found: {schedule_count}")
    
    for schedule in schedules:
        print(f"   • {schedule.academic_year} - {schedule.major}")
    
    if schedule_count == 0:
        print("\n❌ No schedules found! Please upload a schedule first.")
        return
    
    # Confirm deletion
    print("\n⚠️  This will:")
    print("   1. Delete all existing Course records")
    print("   2. Re-parse schedules with fixed credit parsing")
    print("   3. Correctly assign 1, 2, or 3 credits to each course")
    
    response = input("\n⚠️  Continue? (yes/no): ").strip().lower()
    
    if response != 'yes':
        print("\n❌ Cancelled.")
        return
    
    # Delete all courses
    print(f"\n🗑️  Deleting {course_count} courses...")
    Course.objects.all().delete()
    print("✅ All courses deleted!")
    
    # Re-parse each schedule
    print("\n📝 Re-parsing schedules with fixed credit parsing...")
    for schedule in schedules:
        print(f"\n   Parsing: {schedule.academic_year} - {schedule.major}")
        try:
            call_command('parse_schedule', schedule.academic_year, schedule.major)
        except Exception as e:
            print(f"   ❌ Error parsing {schedule}: {e}")
    
    # Show final count
    new_count = Course.objects.count()
    print("\n" + "=" * 60)
    print(f"✅ DONE! Courses in database: {new_count}")
    print("=" * 60)
    
    # Show credit distribution
    print("\n📊 Credit Distribution:")
    credit_1 = Course.objects.filter(credits=1).count()
    credit_2 = Course.objects.filter(credits=2).count()
    credit_3 = Course.objects.filter(credits=3).count()
    print(f"   • 1 credit courses: {credit_1}")
    print(f"   • 2 credit courses: {credit_2}")
    print(f"   • 3 credit courses: {credit_3}")
    print(f"   • Total credits: {credit_1 * 1 + credit_2 * 2 + credit_3 * 3}")
    print()

if __name__ == '__main__':
    main()
