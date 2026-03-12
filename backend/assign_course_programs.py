"""
Script to assign courses to their correct programs (CS, CE, SE, etc.)

Run this script to update existing courses in the database.

SCALABLE DESIGN:
- Data-driven: Add new majors by simply adding to PROGRAM_MAPPING
- No hardcoding: All program assignments are configuration-based
- Easy to maintain: Single source of truth for all course-program mappings
"""

import os
import django

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from flowchart.models import Course
from accounts.models import Program


# ============================================================================
# CONFIGURATION: Program-to-Course-Prefix Mapping
# ============================================================================
# Add new programs here with their course prefixes
# Format: 'PROGRAM_CODE': {
#     'name': 'Full Program Name',
#     'prefixes': ['PREFIX1', 'PREFIX2', ...]
# }
PROGRAM_MAPPING = {
    'CS': {
        'name': 'Computer Science',
        'prefixes': ['CSCI', 'CSAI'],  # Computer Science and AI courses
    },
    'CE': {
        'name': 'Computer Engineering',
        'prefixes': ['CENG', 'CMPE'],  # Computer Engineering courses
    },
    'SE': {
        'name': 'Software Engineering',
        'prefixes': ['SWEN'],  # Software Engineering courses
    },
    'EE': {
        'name': 'Electrical Engineering',
        'prefixes': ['EEEN', 'ELEC'],  # Electrical Engineering courses
    },
    'ME': {
        'name': 'Mechanical Engineering',
        'prefixes': ['MEEN', 'MECH'],  # Mechanical Engineering courses
    },
    'CE_CIVIL': {
        'name': 'Civil Engineering',
        'prefixes': ['CVEN', 'CIVL'],  # Civil Engineering courses
    },
    'BIO': {
        'name': 'Biology',
        'prefixes': ['BIOL'],
    },
    'CHEM': {
        'name': 'Chemistry',
        'prefixes': ['CHEM'],
    },
    # Add more programs as needed
}

# Shared course prefixes (general education, math, sciences, etc.)
# These courses are available to ALL programs
SHARED_PREFIXES = [
    'MATH', 'PHYS',  # Math and Physics (shared across programs)
    'ENGL', 'WRIT',  # English/Writing
    'ARAB', 'FREN', 'SPAN', 'ITAL', 'GERM',  # Languages
    'HIST', 'PHIL', 'PSYC', 'SOCI', 'ANTH',  # Humanities/Social Sciences
    'ECON', 'ACCT', 'MGMT', 'MKTG', 'FINC',  # Business
    'ARTS', 'MUSC', 'THEA', 'DANC',  # Arts
    'PHED', 'HLTH',  # Physical Education & Health
    'GEN ED', 'GENED',  # General Education placeholders
    'ENGR',  # General Engineering (shared across programs)
    'MEST', 'ISLM',  # Islamic Studies
    'UAES', 'EMST',  # UAE Studies / Emirates Studies
    'UNIV',  # University-wide courses
]
# ============================================================================


def get_or_create_program(code, name):
    """Get existing program or create it if not found."""
    try:
        program = Program.objects.get(code=code)
        print(f"✓ Found program: {program.name} ({code})")
        return program
    except Program.DoesNotExist:
        program = Program.objects.create(code=code, name=name)
        print(f"✓ Created program: {name} ({code})")
        return program


def assign_course_programs():
    """
    Assign courses to their correct programs based on course prefixes.
    Dynamically handles any number of programs defined in PROGRAM_MAPPING.
    """
    
    print("="*70)
    print("STEP 1: Setting up programs")
    print("="*70)
    
    # Build a reverse lookup: prefix -> program
    prefix_to_program = {}
    program_counts = {}
    
    for program_code, config in PROGRAM_MAPPING.items():
        program = get_or_create_program(program_code, config['name'])
        program_counts[program_code] = 0
        
        for prefix in config['prefixes']:
            prefix_to_program[prefix] = program
    
    print(f"\n✓ Loaded {len(PROGRAM_MAPPING)} programs with {len(prefix_to_program)} course prefixes")
    
    print("\n" + "="*70)
    print("STEP 2: Assigning courses to programs")
    print("="*70 + "\n")
    
    # Get all courses
    all_courses = Course.objects.all()
    shared_count = 0
    unassigned_count = 0
    
    for course in all_courses:
        code = course.code.strip().upper()
        
        # Check if it's a shared course (first priority)
        is_shared = False
        for prefix in SHARED_PREFIXES:
            if code.startswith(prefix):
                course.program = None  # Shared course
                course.save()
                shared_count += 1
                is_shared = True
                print(f"✓ {course.code} ({course.title[:40]:40s} → Shared")
                break
        
        if is_shared:
            continue
        
        # Check if it matches any program-specific prefix
        assigned = False
        for prefix, program in prefix_to_program.items():
            if code.startswith(prefix):
                course.program = program
                course.save()
                # Count for this program
                for prog_code, prog in PROGRAM_MAPPING.items():
                    if prefix in prog['prefixes']:
                        program_counts[prog_code] += 1
                        break
                print(f"✓ {course.code} ({course.title[:40]:40s} → {program.code}")
                assigned = True
                break
        
        if not assigned:
            # Unknown prefix - leave as None (shared) and warn
            course.program = None
            course.save()
            unassigned_count += 1
            print(f"⚠️  {course.code} ({course.title[:40]:40s} → Shared (unknown prefix)")
    
    # Print detailed summary
    print("\n" + "="*70)
    print("📊 SUMMARY")
    print("="*70)
    
    for program_code, count in sorted(program_counts.items()):
        program_name = PROGRAM_MAPPING[program_code]['name']
        print(f"{program_name:30s} ({program_code:10s}): {count:3d} courses")
    
    print("-"*70)
    print(f"{'Shared courses':30s} {'':10s}: {shared_count:3d} courses")
    print(f"{'Unassigned (unknown prefix)':30s} {'':10s}: {unassigned_count:3d} courses")
    print("-"*70)
    print(f"{'TOTAL':30s} {'':10s}: {all_courses.count():3d} courses")
    print("="*70)


if __name__ == '__main__':
    print("🚀 Assigning courses to programs...\n")
    assign_course_programs()
    print("\n✅ Done!")

