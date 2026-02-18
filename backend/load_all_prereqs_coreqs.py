"""
Script to load ALL prerequisites and corequisites from COURSE DESCRIPTIONS.docx.
This will:
1. Keep all existing courses with their year/semester data intact
2. Create any missing courses (without year/semester) so prereqs/coreqs can be added
3. Update all prerequisite/corequisite relationships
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
    print("=" * 70)
    print("LOADING ALL PREREQUISITES AND COREQUISITES")
    print("=" * 70)
    
    # Path to DOCX file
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
    # For duplicate codes (like GEN ED), we'll map to the first one without year/semester
    course_map = {}
    for course in existing_courses:
        if course.code and course.code not in course_map:
            # Prefer courses without year/semester (the base course definitions)
            if not course.year and not course.semester:
                course_map[course.code] = course
            elif course.code not in course_map:
                course_map[course.code] = course
    
    # For codes already mapped, add the base version if it exists
    for course in existing_courses:
        if course.code and not course.year and not course.semester:
            course_map[course.code] = course
    
    print(f"📊 Unique course codes currently: {len(course_map)}")
    
    # Confirm update
    print("\n⚠️  This will:")
    print("   1. Keep ALL existing courses and their schedule data intact")
    print("   2. Create missing courses (without year/semester) for prereq/coreq storage")
    print("   3. Delete and recreate ALL prerequisite/corequisite relationships")
    print("   4. Add prereqs/coreqs for ALL courses from COURSE DESCRIPTIONS.docx")
    
    response = input("\n⚠️  Continue? (yes/no): ").strip().lower()
    
    if response != 'yes':
        print("\n❌ Cancelled.")
        return
    
    # Process all courses
    with transaction.atomic():
        print("\n" + "=" * 70)
        print("STEP 1: Ensuring all courses exist in database")
        print("=" * 70)
        
        courses_created = 0
        courses_existing = 0
        
        for code, data in course_data.items():
            if code not in course_map:
                # Create the course (without year/semester)
                course = Course.objects.create(
                    code=code,
                    title=data.get('title', ''),
                    credits=data.get('credits', 3),
                    year='',
                    semester=''
                )
                course_map[code] = course
                courses_created += 1
                print(f"  ✅ Created: {code} - {data.get('title', '')}")
            else:
                courses_existing += 1
        
        print(f"\n📊 Courses created: {courses_created}")
        print(f"📊 Courses already existed: {courses_existing}")
        print(f"📊 Total courses now: {Course.objects.count()}")
        
        print("\n" + "=" * 70)
        print("STEP 2: Clearing existing prerequisite/corequisite relationships")
        print("=" * 70)
        
        old_prereq_count = CoursePrerequisite.objects.count()
        old_coreq_count = CourseCorequisite.objects.count()
        
        CourseCorequisite.objects.all().delete()
        CoursePrerequisite.objects.all().delete()
        
        print(f"  🗑️  Deleted {old_prereq_count} prerequisite relationships")
        print(f"  🗑️  Deleted {old_coreq_count} corequisite relationships")
        
        print("\n" + "=" * 70)
        print("STEP 3: Creating prerequisite relationships")
        print("=" * 70)
        
        prereq_count = 0
        for code, data in course_data.items():
            if 'prerequisites' in data and code in course_map:
                CoursePrerequisite.objects.create(
                    course=course_map[code],
                    prerequisite_logic=data['prerequisites']
                )
                prereq_count += 1
                print(f"  ✅ {code}: {len(data['prerequisites'])} prerequisite(s)")
        
        print(f"\n📊 Total prerequisite relationships created: {prereq_count}")
        
        print("\n" + "=" * 70)
        print("STEP 4: Creating corequisite relationships")
        print("=" * 70)
        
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
                        print(f"  ✅ {code} → {coreq_code}")
                    else:
                        coreq_skipped += 1
                        print(f"  ⚠️  Skipped: {code} → {coreq_code} (corequisite not in DOCX)")
        
        print(f"\n📊 Total corequisite relationships created: {coreq_count}")
        if coreq_skipped > 0:
            print(f"⚠️  Skipped {coreq_skipped} corequisites (courses not found)")
    
    # Final summary
    print("\n" + "=" * 70)
    print("✅ COMPLETE!")
    print("=" * 70)
    print(f"\n📊 Final Database Statistics:")
    print(f"   • Total courses: {Course.objects.count()}")
    print(f"   • Courses with year/semester: {Course.objects.exclude(year='', semester='').count()}")
    print(f"   • Courses without year/semester: {Course.objects.filter(year='', semester='').count()}")
    print(f"   • Courses with prerequisites: {CoursePrerequisite.objects.count()}")
    print(f"   • Corequisite relationships: {CourseCorequisite.objects.count()}")
    print()


if __name__ == '__main__':
    main()
