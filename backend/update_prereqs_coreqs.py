"""
Script to update prerequisites and corequisites WITHOUT deleting existing courses.
This preserves schedule data (year, semester, credits) while adding prerequisite/corequisite relationships.
"""

import os
import sys
import django

# Setup Django
current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, current_dir)
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.management.commands.load_course_descriptions import extract_prerequisites_corequisites
from flowchart.models import Course, CoursePrerequisite, CourseCorequisite
from django.db import transaction


def main():
    print("=" * 60)
    print("UPDATING PREREQUISITES AND COREQUISITES")
    print("=" * 60)
    
    # Path to DOCX file (go up one level from backend to root)
    root_dir = os.path.dirname(current_dir)
    docx_path = os.path.join(
        root_dir,
        '_streamlit_prototypes',
        'data',
        'COURSE DESCRIPTIONS.docx'
    )
    
    if not os.path.exists(docx_path):
        print(f"\n❌ File not found: {docx_path}")
        print("\nPlease make sure 'COURSE DESCRIPTIONS.docx' exists in:")
        print("   _streamlit_prototypes/data/")
        return
    
    print(f"\n📖 Reading {docx_path}...")
    
    # Extract data from DOCX
    course_data = extract_prerequisites_corequisites(docx_path)
    print(f"✅ Found {len(course_data)} courses in DOCX file")
    
    # Get existing courses from database
    existing_courses = Course.objects.all()
    course_count = existing_courses.count()
    print(f"\n📊 Current courses in database: {course_count}")
    
    # Create a mapping of course codes to course objects
    # Handle courses with the same code (GEN ED, etc.) - we'll just use the first match
    course_map = {}
    for course in existing_courses:
        if course.code and course.code not in course_map:
            course_map[course.code] = course
    
    print(f"📊 Unique course codes: {len(course_map)}")
    
    # Confirm update
    print("\n⚠️  This will:")
    print("   1. Delete all existing prerequisite/corequisite relationships")
    print("   2. Add new prerequisite/corequisite relationships from COURSE DESCRIPTIONS.docx")
    print("   3. Keep all existing courses and their schedule data intact")
    
    # Auto-confirm if running as script
    if len(sys.argv) > 1 and sys.argv[1] == '--auto-confirm':
        print("\n✅ Auto-confirmed. Proceeding...")
        response = 'yes'
    else:
        response = input("\n⚠️  Continue? (yes/no): ").strip().lower()
    
    if response != 'yes':
        print("\n❌ Cancelled.")
        return
    
    # Update prerequisites and corequisites
    with transaction.atomic():
        # Clear existing prerequisite/corequisite data only
        print("\n🗑️  Deleting existing prerequisite/corequisite relationships...")
        CourseCorequisite.objects.all().delete()
        CoursePrerequisite.objects.all().delete()
        print("✅ Deleted!")
        
        # Create prerequisites
        print("\n📝 Creating prerequisites...")
        prereq_count = 0
        prereq_skipped = 0
        for code, data in course_data.items():
            if 'prerequisites' in data:
                if code in course_map:
                    CoursePrerequisite.objects.create(
                        course=course_map[code],
                        prerequisite_logic=data['prerequisites']
                    )
                    prereq_count += 1
                else:
                    prereq_skipped += 1
                    print(f"   ⚠️  Skipped {code} (not in database)")
        
        print(f"✅ Created {prereq_count} prerequisite relationships")
        if prereq_skipped > 0:
            print(f"   ⚠️  Skipped {prereq_skipped} courses (not in database)")
        
        # Create corequisites
        print("\n📝 Creating corequisites...")
        coreq_count = 0
        coreq_skipped = 0
        for code, data in course_data.items():
            if 'corequisites' in data and code in course_map:
                course = course_map[code]
                coreqs = data['corequisites']
                
                for coreq_code in coreqs:
                    # Only create if the corequisite course exists in database
                    if coreq_code in course_map:
                        CourseCorequisite.objects.create(
                            course=course,
                            corequisite_course=course_map[coreq_code]
                        )
                        coreq_count += 1
                    else:
                        coreq_skipped += 1
                        print(f"   ⚠️  Skipped corequisite {coreq_code} (not in database)")
        
        print(f"✅ Created {coreq_count} corequisite relationships")
        if coreq_skipped > 0:
            print(f"   ⚠️  Skipped {coreq_skipped} corequisites (not in database)")
    
    # Final stats
    print("\n" + "=" * 60)
    print("✅ DONE!")
    print("=" * 60)
    print(f"\n📊 Final Statistics:")
    print(f"   • Total courses: {Course.objects.count()}")
    print(f"   • Courses with prerequisites: {CoursePrerequisite.objects.count()}")
    print(f"   • Corequisite relationships: {CourseCorequisite.objects.count()}")
    print()


if __name__ == '__main__':
    main()
