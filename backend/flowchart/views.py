"""
Flowchart API Views

Provides data for the course flowchart visualization.
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from django.core.serializers import serialize
from django.db.models import Q
from .models import Course, CoursePrerequisite, CourseCorequisite
from transcript.models import Transcript
import json
import re
from typing import Dict, Tuple, Optional, List
import requests
import pandas as pd


def parse_term(term_str: str) -> Tuple[Optional[str], Optional[int]]:
    """
    Parse term string like 'Fall 2022' into (season, year).
    Returns (None, None) if parsing fails.
    """
    if not term_str:
        return (None, None)
    
    term_str = term_str.strip().lower()
    
    # Extract year (4 digit number)
    year_match = re.search(r'\b(20\d{2})\b', term_str)
    year = int(year_match.group(1)) if year_match else None
    
    # Extract season
    season = None
    if 'fall' in term_str:
        season = 'Fall'
    elif 'spring' in term_str:
        season = 'Spring'
    elif 'summer' in term_str:
        season = 'Summer'
    
    return (season, year)


def calculate_year_semester_from_terms(term_mapping: Dict[str, str]) -> Dict[str, Tuple[str, str]]:
    """
    Calculate academic year and semester (Y1/Y2/etc, S1/S2/S3) based on term strings.
    
    Logic:
    1. Sort all unique terms chronologically
    2. Count semesters sequentially: 1st = S1, 2nd = S2, 3rd = S3
    3. After 2 consecutive semesters, check if there's a 3rd
    4. If no 3rd semester, start new academic year
    5. After 3 semesters, always start new academic year
    
    Examples:
    - Spring 2024, Summer 2024, Fall 2024 → Y1 S1, Y1 S2, Y1 S3
    - Fall 2023, Spring 2024, Summer 2024 → Y1 S1, Y1 S2, Y1 S3
    - Spring 2024, Fall 2024, Spring 2025 → Y1 S1, Y1 S2, Y2 S1
    - Fall 2023, Spring 2024, Fall 2024 → Y1 S1, Y1 S2, Y2 S1
    
    Returns: { "CSCI 104": ("Y1", "S1"), ... }
    """
    if not term_mapping:
        return {}
    
    # Parse all terms and group by unique term strings
    unique_terms = {}  # term_string -> list of courses
    
    for code, term_str in term_mapping.items():
        semester, year = parse_term(term_str)
        if semester and year:
            # Create a sortable key for TRUE chronological ordering based on calendar months
            # Spring (Jan-May) happens early in the calendar year → 0.2
            # Summer (Jun-Aug) happens mid calendar year → 0.5
            # Fall (Sept-Dec) happens late in the calendar year → 0.7
            # This gives: Fall 2022 (2022.7) < Spring 2023 (2023.2) < Summer 2023 (2023.5) < Fall 2023 (2023.7)
            if semester == "Spring":
                sort_key = year + 0.2  # Early in calendar year
            elif semester == "Summer":
                sort_key = year + 0.5  # Middle of calendar year
            else:  # Fall
                sort_key = year + 0.7  # Late in calendar year
            
            if term_str not in unique_terms:
                unique_terms[term_str] = {
                    "courses": [],
                    "semester": semester,
                    "year": year,
                    "sort_key": sort_key
                }
            unique_terms[term_str]["courses"].append(code)
    
    if not unique_terms:
        return {}
    
    # Sort unique terms chronologically
    sorted_terms = sorted(unique_terms.items(), key=lambda x: x[1]["sort_key"])
    
    # Assign academic year/semester based on sequential counting
    year_sem_mapping = {}
    current_academic_year = 1
    semester_in_year = 1
    
    for i, (term_str, term_info) in enumerate(sorted_terms):
        # Assign current position
        current_semester = f"S{semester_in_year}"
        
        # Assign to all courses in this term
        for course_code in term_info["courses"]:
            year_sem_mapping[course_code] = (f"Y{current_academic_year}", current_semester)
        
        # Determine next semester position
        if semester_in_year == 3:
            # Completed 3 semesters, start new academic year
            current_academic_year += 1
            semester_in_year = 1
        elif semester_in_year == 2:
            # After 2nd semester, check if there's a Summer term coming (3rd semester)
            if i + 1 < len(sorted_terms):
                next_term_info = sorted_terms[i + 1][1]
                next_semester_name = next_term_info["semester"]
                
                # Only continue to S3 if next term is actually Summer
                # Otherwise, start new academic year
                if next_semester_name == "Summer":
                    # Continue to S3 (Summer)
                    semester_in_year = 3
                else:
                    # Next term is Fall or Spring, so start new academic year
                    current_academic_year += 1
                    semester_in_year = 1
            else:
                # No more terms, start new year (though this doesn't matter)
                current_academic_year += 1
                semester_in_year = 1
        else:
            # After S1, move to S2
            semester_in_year = 2
    
    return year_sem_mapping


def process_transcript_with_terms(transcript_data: List[Dict], courses_data: List[Dict] = None) -> Dict[str, Tuple[str, str]]:
    """
    Process transcript JSON to calculate year/semester for each course based on term taken.
    Exactly matches app.py's logic: sequential counting of terms for non-transferred courses.
    
    Returns Dict of {course_code: (year, semester)}
    """
    if not transcript_data:
        return {}
    
    # Build term mapping and grade mapping from transcript
    term_mapping = {}
    grade_mapping = {}
    transferred_courses = []
    
    for row in transcript_data:
        code = row.get('course_code', '').strip()
        term = row.get('term', '').strip()
        grade = (row.get('grade') or '').strip().upper()
        
        if code and term:
            term_mapping[code] = term
            
        if code and grade:
            grade_mapping[code] = grade
            
        # Check if this is a transferred course (grade="T")
        if grade == 'T':
            transferred_courses.append(row)
    
    # Calculate year/semester from terms for non-transferred courses
    # Filter out transferred courses from term_mapping for initial calculation
    non_transfer_term_mapping = {
        code: term for code, term in term_mapping.items()
        if grade_mapping.get(code, '') != 'T'
    }
    
    # Calculate year/semester for non-transferred courses (just like app.py)
    year_sem_mapping = calculate_year_semester_from_terms(non_transfer_term_mapping)
    
    # Note: We do NOT call adjust_for_transferred_students here (not in app.py)
    # Transferred courses will be added to mapping in the main API view using schedule positions
    
    return year_sem_mapping


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_flowchart_data(request):
    """
    GET /api/flowchart/
    
    Returns combined data for flowchart visualization:
    - User's transcript courses (completed, in progress) for status
    - Courses from user's specific schedule (based on major + academic year)
    - Course positioning updated based on when student actually took courses (from transcript terms)
    
    IMPORTANT: Mimics app.py's merge_status logic:
    - Adds transferred courses not in schedule to courses list
    - Overwrites year/semester for non-transferred courses based on term taken
    - Keeps transferred courses in their schedule positions
    
    Supports advisor context with ?student_id= parameter.
    """
    try:
        # Support advisor context with student_id parameter
        student_id_param = request.query_params.get('student_id')
        
        if student_id_param and hasattr(request.user, 'user_type') and request.user.user_type == 'advisor':
            # Advisor viewing student's flowchart
            from accounts.models import User
            
            try:
                target_user = User.objects.get(student_id=student_id_param)
            except User.DoesNotExist:
                return Response(
                    {'error': f'Student with ID {student_id_param} not found'},
                    status=status.HTTP_404_NOT_FOUND
                )
        else:
            # Student viewing own flowchart
            target_user = request.user
        
        # Get user's major (with advisor override support)
        major_override = request.query_params.get('major_override')
        
        if major_override:
            # Advisor has manually selected a major
            major = major_override
            print(f"[FLOWCHART DEBUG] Using advisor-selected major override: {major}")
        elif not target_user.program:
            print(f"[FLOWCHART ERROR] User {target_user.student_id} has no program assigned")
            return Response(
                {'error': 'User has no program assigned. Please update your profile.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        else:
            major = target_user.program.code  # CS, CE, SE
        
        print(f"[FLOWCHART DEBUG] User: {target_user.student_id}, Major: {major}")
        
        # Get user's academic year from transcript
        academic_year = target_user.get_academic_year()
        
        print(f"[FLOWCHART DEBUG] Academic year result: {academic_year}")
        
        if not academic_year:
            # Try to get transcript directly for debugging
            try:
                transcript = Transcript.objects.get(user=target_user)
                print(f"[FLOWCHART DEBUG] Transcript exists! Admitted term: {transcript.admitted_term}")
                print(f"[FLOWCHART DEBUG] Transcript program: {transcript.program_name}")
            except Transcript.DoesNotExist:
                print(f"[FLOWCHART ERROR] No transcript found for user {target_user.student_id}")
            
            return Response(
                {'error': f'Cannot determine academic year. Please upload your transcript first. (User: {target_user.student_id}, Has transcript: {hasattr(target_user, "transcript")})'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Find the schedule for this major and academic year
        from .models import Schedule
        try:
            print(f"[FLOWCHART DEBUG] Looking for schedule: major={major}, academic_year={academic_year}")
            schedule = Schedule.objects.get(academic_year=academic_year, major=major)
            print(f"[FLOWCHART DEBUG] Found schedule: ID={schedule.id}")
        except Schedule.DoesNotExist:
            # List all available schedules for debugging
            all_schedules = Schedule.objects.all().values_list('major', 'academic_year', 'id')
            print(f"[FLOWCHART ERROR] No schedule found for {major} {academic_year}")
            print(f"[FLOWCHART DEBUG] Available schedules: {list(all_schedules)}")
            return Response(
                {'error': f'No schedule found for {major} {academic_year}. Please contact administrator. (Available: {list(all_schedules)})'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Get transcript data for statuses
        try:
            transcript = Transcript.objects.get(user=target_user)
            # Extract the 'rows' array from course_json if it exists (already deduplicated)
            if transcript.course_json and isinstance(transcript.course_json, dict):
                transcript_data = transcript.course_json.get('rows', [])
            else:
                transcript_data = []
        except Transcript.DoesNotExist:
            transcript_data = []
        
        # Get courses from schedule: both normal courses AND placeholder courses
        courses = Course.objects.filter(
            Q(year__isnull=False, semester__isnull=False) & ~Q(year='', semester='')
        ).prefetch_related('prerequisites', 'corequisites_from')
        
        courses_data = []
        for course in courses:
            # Get prerequisites
            prereqs_obj = course.prerequisites.first()
            prerequisites = prereqs_obj.prerequisite_logic if prereqs_obj else []
            
            # Get corequisites
            corequisites = [
                {
                    'code': coreq.corequisite_course.code,
                    'title': coreq.corequisite_course.title
                }
                for coreq in course.corequisites_from.all()
            ]
            
            courses_data.append({
                'code': course.code,
                'title': course.title,
                'credits': course.credits,
                'year': course.year,
                'semester': course.semester,
                'prerequisites': prerequisites,
                'corequisites': corequisites
            })
        
        # ========== APPLY app.py's merge_status LOGIC ========== #
        # Extract status_mapping, grade_mapping, term_mapping, transferred_courses from transcript
        status_mapping = {}
        grade_mapping = {}
        term_mapping = {}
        transferred_courses = []
        
        for row in transcript_data:
            code = row.get('course_code', '').strip()
            if not code:
                continue
                
            course_status = row.get('status', '').strip().lower()
            grade = (row.get('grade') or '').strip().upper()
            term = (row.get('term') or '').strip()
            
            # Build mappings
            if course_status:
                status_mapping[code] = course_status
            if grade:
                grade_mapping[code] = grade
            if term:
                term_mapping[code] = term
            
            # Track transferred courses (grade="T")
            if grade == 'T':
                transferred_courses.append({
                    'code': code,
                    'title': row.get('course_title', ''),
                    'credits': row.get('credits'),
                    'status': course_status or 'completed',
                    'grade': 'T',
                    'term': term,
                    'is_transferred': True
                })
        
        # Calculate year/semester from terms (non-transferred only)
        year_sem_mapping = {}
        if term_mapping:
            # Filter out transferred courses
            filtered_term_mapping = {
                code: term for code, term in term_mapping.items()
                if grade_mapping.get(code, '') != 'T'
            }
            
            if filtered_term_mapping:
                year_sem_mapping = calculate_year_semester_from_terms(filtered_term_mapping)
            
            # Add transferred courses to mapping using their SCHEDULE positions
            for c in courses_data:
                code = c.get('code', '')
                grade = grade_mapping.get(code, '')
                
                if grade == 'T' and code and c.get('year') and c.get('semester'):
                    year_sem_mapping[code] = (c['year'], c['semester'])
        
        # Add transferred courses NOT in schedule to courses_data (like app.py line 883-895)
        if transferred_courses:
            existing_codes = {c['code'] for c in courses_data}
            for tc in transferred_courses:
                if tc['code'] not in existing_codes:
                    # Add with Y1 S1 default position
                    courses_data.append({
                        'code': tc['code'],
                        'title': tc['title'],
                        'credits': tc.get('credits'),
                        'year': 'Y1',
                        'semester': 'S1',
                        'status': tc['status'],
                        'grade': tc['grade'],
                        'prerequisites': [],
                        'corequisites': []
                    })
        
        # Update each course with status, grade, and OVERWRITE year/semester (like app.py line 897-999)
        for c in courses_data:
            course_code = c['code']
            
            # Check for status (with OR logic like app.py line 900-920)
            s = status_mapping.get(course_code)
            
            # If no direct match, check if the code contains " or " or " OR " (e.g., "ARAB 101 OR ARAB 110")
            if not s and (" or " in course_code.lower() or " OR " in course_code):
                # Split by "or" or "OR" and check each alternative
                alternatives = re.split(r'\s+or\s+', course_code, flags=re.IGNORECASE)
                alternatives = [alt.strip().upper() for alt in alternatives]
                
                for alt in alternatives:
                    if alt in status_mapping:
                        # Student took one of the alternatives
                        s = status_mapping[alt]
                        # Update title to show which one was taken
                        note = f" (taken as {alt})"
                        if note not in c.get('title', ''):
                            c['title'] = c.get('title', '') + note
                        break
            
            if s:
                c['status'] = s
            
            # Check for grade (with OR logic)
            grade = grade_mapping.get(course_code)
            
            if not grade and (" or " in course_code.lower() or " OR " in course_code):
                alternatives = re.split(r'\s+or\s+', course_code, flags=re.IGNORECASE)
                alternatives = [alt.strip().upper() for alt in alternatives]
                
                for alt in alternatives:
                    if alt in grade_mapping:
                        grade = grade_mapping[alt]
                        break
            
            if grade:
                c['grade'] = grade
            
            # CRITICAL: Update year/semester for NON-transferred courses from term calculation
            current_grade = grade_mapping.get(course_code, '')
            
            # Also check OR alternatives for transferred status
            if not current_grade and (" or " in course_code.lower() or " OR " in course_code):
                alternatives = re.split(r'\s+or\s+', course_code, flags=re.IGNORECASE)
                alternatives = [alt.strip().upper() for alt in alternatives]
                
                for alt in alternatives:
                    if alt in grade_mapping:
                        current_grade = grade_mapping[alt]
                        break
            
            is_transferred = (current_grade == 'T')
            
            # For non-transferred courses, check year_sem_mapping (also check OR alternatives)
            if not is_transferred and year_sem_mapping:
                year_sem = year_sem_mapping.get(course_code)
                
                # If no direct match, check OR alternatives
                if not year_sem and (" or " in course_code.lower() or " OR " in course_code):
                    alternatives = re.split(r'\s+or\s+', course_code, flags=re.IGNORECASE)
                    alternatives = [alt.strip().upper() for alt in alternatives]
                    
                    for alt in alternatives:
                        if alt in year_sem_mapping:
                            year_sem = year_sem_mapping[alt]
                            break
                
                if year_sem:
                    # OVERWRITE schedule position with actual term-based position
                    year, semester = year_sem
                    c['year'] = year
                    c['semester'] = semester
            # Transferred courses keep their schedule year/semester (no update)
        
        # Add calculated year/semester to transcript rows for frontend reference
        for row in transcript_data:
            code = row.get('course_code', '').strip()
            if code in year_sem_mapping:
                calc_year, calc_sem = year_sem_mapping[code]
                row['calculated_year'] = calc_year
                row['calculated_semester'] = calc_sem
        
        # Load saved course mappings from transcript model
        saved_mappings = {}
        if transcript:
            saved_mappings = transcript.course_mappings or {}
        
        return Response({
            'transcript': transcript_data,
            'courses': courses_data,  # Now includes transferred courses and updated positions!
            'academic_year': academic_year,
            'major': major,
            'course_mappings': saved_mappings  # Return saved mappings to frontend
        })
    
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def save_course_mappings(request):
    """
    POST /api/flowchart/mappings/
    
    Saves course mappings (placeholder -> transcript course) to database.
    Request body: {"mappings": {"placeholder_id": "COURSE CODE", ...}, "student_id": "123"}
    For advisors: student_id in body is used to save to the student's transcript.
    """
    try:
        mappings = request.data.get('mappings', {})
        student_id = request.data.get('student_id')
        
        # Determine whose transcript to save mappings to
        target_user = request.user
        if student_id and hasattr(request.user, 'user_type') and request.user.user_type == 'advisor':
            try:
                from accounts.models import User
                target_user = User.objects.get(student_id=student_id)
            except User.DoesNotExist:
                return Response(
                    {'error': f'Student with ID {student_id} not found'},
                    status=status.HTTP_404_NOT_FOUND
                )
        
        # Get transcript for target user - do NOT create one if it doesn't exist
        transcript = Transcript.objects.filter(user=target_user).first()
        if not transcript:
            return Response(
                {'error': 'No transcript found for this student. Please upload a transcript first.'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Save mappings to transcript
        transcript.course_mappings = mappings
        transcript.save()
        
        return Response({
            'success': True,
            'message': 'Course mappings saved successfully',
            'mappings': mappings
        })
    
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_course_details(request, course_code):
    """
    GET /api/flowchart/course/<course_code>/
    
    Returns detailed information about a specific course.
    """
    try:
        course = Course.objects.get(code=course_code.upper())
        
        # Get prerequisites
        prereqs_obj = course.prerequisites.first()
        prerequisites = prereqs_obj.prerequisite_logic if prereqs_obj else []
        
        # Get corequisites
        corequisites = [
            {
                'code': coreq.corequisite_course.code,
                'title': coreq.corequisite_course.title
            }
            for coreq in course.corequisites_from.all()
        ]
        
        # Get courses that have this as a prerequisite
        required_for = []
        for other_course in Course.objects.all():
            prereqs_obj = other_course.prerequisites.first()
            if prereqs_obj and prereqs_obj.prerequisite_logic:
                # Check if this course appears in the prerequisite logic
                prereq_str = str(prereqs_obj.prerequisite_logic)
                if course_code.upper() in prereq_str:
                    required_for.append({
                        'code': other_course.code,
                        'title': other_course.title
                    })
        
        return Response({
            'code': course.code,
            'title': course.title,
            'credits': course.credits,
            'description': course.description,
            'year': course.year,
            'semester': course.semester,
            'prerequisites': prerequisites,
            'corequisites': corequisites,
            'required_for': required_for
        })
    
    except Course.DoesNotExist:
        return Response(
            {'error': 'Course not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


# ---------------------------------------------------------
# SCHEDULE BUILDER ENDPOINTS
# ---------------------------------------------------------

# Term configuration with AURAK public schedule URLs
TERM_CONFIG = {
    "2026SP": {
        "name": "Spring 2026",
        "page_url": "https://eums.aurak.ac.ae/Public/Schedule?O4Q3pr/tXYacjW5DcF31VgsNp7OGnGQaGPOWaghvO1Cmkzcrbna7gkBQzA/RZgy6",
    },
    "2025FA": {
        "name": "Fall 2025",
        "page_url": "https://eums.aurak.ac.ae/Public/Schedule?pP2B+WCXM9sACe+cp4Q16A6gEIfjTaNVFaBGrVQLhJk=",
    },
}


def fetch_schedule_from_aurak(page_url: str, term_code: str):
    """
    Fetch public schedule page from AURAK and parse its HTML table.
    Returns a list of course sections.
    """
    try:
        # Fetch the page with timeout
        resp = requests.get(page_url, timeout=30)
        resp.raise_for_status()

        # Parse HTML tables using pandas
        tables = pd.read_html(resp.text)
        raw_df = tables[0]

        # Rename columns to match our API format
        rename_map = {
            "Course Code": "course_code",
            "Section": "section_number",
            "Course Description": "course_title",
            "No. of Credits": "credits",
            "Available Seats": "available_seats",
            "Registered": "registered",
            "Teacher": "teacher",
            "Day/Time/Room": "day_time_raw",
        }
        raw_df = raw_df.rename(columns=rename_map)

        # Select required columns
        cols = [
            "course_code",
            "section_number",
            "course_title",
            "credits",
            "available_seats",
            "registered",
            "teacher",
            "day_time_raw",
        ]
        df = raw_df[cols].copy()

        # Clean and convert data types
        df["credits"] = pd.to_numeric(df["credits"], errors="coerce").fillna(0).astype(int)
        df["available_seats"] = pd.to_numeric(df["available_seats"], errors="coerce").fillna(0).astype(int)
        df["registered"] = pd.to_numeric(df["registered"], errors="coerce").fillna(0).astype(int)

        # Calculate capacity and full status
        df["capacity"] = df["available_seats"] + df["registered"]
        df["is_full"] = df["available_seats"] <= 0

        # Add term and section key
        df["term"] = term_code
        df["section_key"] = (
            df["term"].astype(str)
            + "|"
            + df["course_code"].astype(str)
            + "|"
            + df["section_number"].astype(str)
        )

        # Replace NaN values with appropriate defaults for JSON serialization
        df = df.fillna({
            'course_code': '',
            'section_number': '',
            'course_title': '',
            'credits': 0,
            'available_seats': 0,
            'registered': 0,
            'capacity': 0,
            'teacher': '',
            'day_time_raw': '',
            'term': term_code,
            'section_key': ''
        })

        # Convert to list of dictionaries
        return df.to_dict('records')

    except Exception as e:
        raise Exception(f"Error fetching schedule from AURAK: {str(e)}")


@api_view(['GET'])
@permission_classes([AllowAny])  # Allow unauthenticated access for schedule browsing
def get_schedule_data(request):
    """
    GET /api/flowchart/schedule/?term=2026SP
    
    Fetches course schedule data from AURAK public schedule page.
    Returns list of all course sections for the specified term.
    
    Query Parameters:
        term: Term code (e.g., "2026SP", "2025FA")
    """
    try:
        # Get term from query parameters
        term_code = request.GET.get('term', '2026SP')
        
        # Validate term
        if term_code not in TERM_CONFIG:
            return Response(
                {
                    'error': f'Invalid term code. Available terms: {", ".join(TERM_CONFIG.keys())}',
                    'available_terms': list(TERM_CONFIG.keys())
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get the page URL for this term
        page_url = TERM_CONFIG[term_code]["page_url"]
        term_name = TERM_CONFIG[term_code]["name"]
        
        # Fetch and parse schedule data from AURAK
        sections = fetch_schedule_from_aurak(page_url, term_code)
        
        return Response({
            'term': term_code,
            'term_name': term_name,
            'total_sections': len(sections),
            'sections': sections
        })
    
    except Exception as e:
        return Response(
            {
                'error': str(e),
                'message': 'Failed to fetch schedule data from AURAK. Please try again later.'
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
