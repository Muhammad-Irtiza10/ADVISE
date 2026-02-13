"""
Flowchart API Views

Provides data for the course flowchart visualization.
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from django.core.serializers import serialize
from .models import Course, CoursePrerequisite, CourseCorequisite
from transcript.models import Transcript
import json
import requests
import pandas as pd


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_flowchart_data(request):
    """
    GET /api/flowchart/
    
    Returns combined data for flowchart visualization:
    - User's transcript courses (completed, in progress) for status
    - Courses from user's specific schedule (based on major + academic year)
    - Course positioning data from schedule
    """
    try:
        # Get user's major
        if not request.user.program:
            return Response(
                {'error': 'User has no program assigned. Please update your profile.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        major = request.user.program.code  # CS, CE, SE
        
        # Get user's academic year from transcript
        academic_year = request.user.get_academic_year()
        
        if not academic_year:
            return Response(
                {'error': 'Cannot determine academic year. Please upload your transcript first.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Find the schedule for this major and academic year
        from .models import Schedule
        try:
            schedule = Schedule.objects.get(academic_year=academic_year, major=major)
        except Schedule.DoesNotExist:
            return Response(
                {'error': f'No schedule found for {major} {academic_year}. Please contact administrator.'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Get transcript data for statuses
        try:
            transcript = Transcript.objects.get(user=request.user)
            # Extract the 'rows' array from course_json if it exists (already deduplicated)
            if transcript.course_json and isinstance(transcript.course_json, dict):
                transcript_data = transcript.course_json.get('rows', [])
            else:
                transcript_data = []
        except Transcript.DoesNotExist:
            transcript_data = []
        
        # Get courses that have year/semester data (from schedule parsing)
        # Only courses with positioning data belong to this schedule
        courses = Course.objects.filter(
            year__isnull=False,
            semester__isnull=False
        ).exclude(
            year='',
            semester=''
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
        
        return Response({
            'transcript': transcript_data,
            'courses': courses_data,
            'academic_year': academic_year,
            'major': major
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
