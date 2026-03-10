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
    existing_courses = list(Course.objects.all())
    course_count = len(existing_courses)
    print(f"\n📊 Current courses in database: {course_count}")
    
    # Build a multi-map: code → list of ALL Course instances with that code
    # (Each code may appear once per schedule, e.g. CSCI 215 in CS and in CE)
    course_multimap = {}  # code -> [Course, ...]
    for course in existing_courses:
        if course.code:
            course_multimap.setdefault(course.code, []).append(course)
    
    # Also keep a single-instance map for corequisite FK target lookups
    coreq_target_map = {}  # code -> first Course instance (any schedule is fine)
    for code, instances in course_multimap.items():
        coreq_target_map[code] = instances[0]
    
    print(f"📊 Unique course codes currently: {len(course_multimap)}")
    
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
            if code not in course_multimap:
                # Create a placeholder course (without year/semester) so prereqs/coreqs can reference it
                course = Course.objects.create(
                    code=code,
                    title=data.get('title', ''),
                    credits=data.get('credits', 3),
                    year='',
                    semester=''
                )
                course_multimap[code] = [course]
                coreq_target_map[code] = course
                courses_created += 1
                print(f"  ✅ Created placeholder: {code} - {data.get('title', '')}")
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
            if 'prerequisites' in data and code in course_multimap:
                # Create a CoursePrerequisite for EVERY instance of this course
                # (one per schedule, so both CS and CE flowcharts get arrows)
                for course_instance in course_multimap[code]:
                    CoursePrerequisite.objects.create(
                        course=course_instance,
                        prerequisite_logic=data['prerequisites']
                    )
                    prereq_count += 1
                print(f"  ✅ {code}: {len(data['prerequisites'])} prereq(s) × {len(course_multimap[code])} instance(s)")
        
        print(f"\n📊 Total prerequisite relationships created: {prereq_count}")
        
        print("\n" + "=" * 70)
        print("STEP 4: Creating corequisite relationships")
        print("=" * 70)
        
        coreq_count = 0
        coreq_skipped = 0
        
        for code, data in course_data.items():
            if 'corequisites' in data and code in course_multimap:
                coreqs = data['corequisites']
                
                for coreq_code in coreqs:
                    if coreq_code not in coreq_target_map:
                        coreq_skipped += 1
                        print(f"  ⚠️  Skipped: {code} → {coreq_code} (corequisite not in DB)")
                        continue
                    
                    coreq_target = coreq_target_map[coreq_code]
                    
                    # Create a CourseCorequisite for EVERY instance of this course
                    for course_instance in course_multimap[code]:
                        CourseCorequisite.objects.create(
                            course=course_instance,
                            corequisite_course=coreq_target
                        )
                        coreq_count += 1
                    print(f"  ✅ {code} → {coreq_code} ({len(course_multimap[code])} instance(s))")
        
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
    print(f"   • CoursePrerequisite records: {CoursePrerequisite.objects.count()}")
    print(f"   • CourseCorequisite records: {CourseCorequisite.objects.count()}")
    print()


if __name__ == '__main__':
    main()
