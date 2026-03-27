"""
GPA Calculator Views

Provides endpoints for GPA calculation and prediction.
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from transcript.models import Transcript
from flowchart.models import Course
from graduation.models import DegreeRequirements
from .serializers import GPADataSerializer


# Grade point mapping
GRADE_POINTS = {
    'A': 4.0, 'A-': 3.7,
    'B+': 3.3, 'B': 3.0, 'B-': 2.7,
    'C+': 2.3, 'C': 2.0, 'C-': 1.7,
    'D+': 1.3, 'D': 1.0,
    'F': 0.0,
    'P': None,   # Pass (legacy P/F grading) - not counted in GPA
    'NP': None,  # No Pass (legacy P/F grading) - not counted in GPA
    'S': None,   # Satisfactory - not counted in GPA
    'W': None, 'I': None, 'IP': None
}


def _resolve_total_required_credits(user, transcript=None):
    """Resolve total required credits based on user's major/program."""
    fallback_by_major = {'CS': 127, 'CE': 132, 'SE': 132, 'ME': 134}

    major_code = getattr(getattr(user, 'program', None), 'code', None)

    if not major_code and transcript is not None:
        program_name = (getattr(transcript, 'program_name', '') or '').lower()
        if 'computer engineering' in program_name:
            major_code = 'CE'
        elif 'computer science' in program_name:
            major_code = 'CS'
        elif 'software engineering' in program_name:
            major_code = 'SE'
        elif 'mechanical engineering' in program_name:
            major_code = 'ME'

    if major_code:
        try:
            return int(DegreeRequirements.objects.get(major=major_code).total_credits_required)
        except DegreeRequirements.DoesNotExist:
            return fallback_by_major.get(major_code, 127)

    return 127


def _resolve_course_credits(course_code, transcript=None):
    """Resolve course credits for rows where transcript credits are blank."""
    try:
        if transcript is not None and getattr(transcript, 'course_mappings', None):
            mapped_code = transcript.course_mappings.get(course_code)
            if mapped_code:
                obj = Course.objects.filter(code=mapped_code).exclude(year='', semester='').first()
                if obj:
                    return float(obj.credits)

        obj = Course.objects.filter(code=course_code).exclude(year='', semester='').first()
        if obj:
            return float(obj.credits)
    except Exception:
        pass
    return 3.0


def _build_gpa_context_from_rows(rows, transcript=None):
    """Build dynamic GPA context from transcript rows."""
    completed_courses = []
    in_progress_courses = []
    earned_credits_all = 0.0

    for course in rows:
        if not isinstance(course, dict):
            continue

        status_value = str(course.get('status', '')).lower()
        code = course.get('course_code', '')
        title = course.get('course_title', '')

        if status_value == 'completed':
            try:
                earned_credits_all += float(course.get('credits', 0) or 0)
            except (ValueError, TypeError):
                pass

            grade = str(course.get('grade', '')).strip().upper()
            if grade and grade in GRADE_POINTS and GRADE_POINTS[grade] is not None:
                try:
                    credits = float(course.get('credits', 0))
                    completed_courses.append({
                        'course_code': code,
                        'course_title': title,
                        'credits': credits,
                        'grade': grade,
                        'grade_points': GRADE_POINTS[grade],
                        'quality_points': GRADE_POINTS[grade] * credits
                    })
                except (ValueError, TypeError):
                    continue

        elif status_value == 'in_progress':
            raw_credits = course.get('credits', 0)
            try:
                credits = float(raw_credits)
            except (ValueError, TypeError):
                credits = 0.0

            if credits == 0.0:
                credits = _resolve_course_credits(code, transcript)

            in_progress_courses.append({
                'course_code': code,
                'course_title': title,
                'credits': credits,
                'grade': None,
                'grade_points': None,
                'quality_points': None
            })

    cgpa, _gpa_credits, _total_qp = calculate_gpa_from_courses(completed_courses)
    return {
        'current_cgpa': round(cgpa, 2),
        'earned_credits': round(earned_credits_all, 1),
        'completed_courses': completed_courses,
        'in_progress_courses': in_progress_courses,
    }


def calculate_gpa_from_courses(courses):
    """
    Calculate GPA from a list of courses.
    
    Args:
        courses: List of course dictionaries with 'grade' and 'credits' keys
    
    Returns:
        Tuple of (gpa, total_credits, quality_points)
    """
    total_credits = 0
    quality_points = 0.0
    
    for course in courses:
        grade = course.get('grade', '').strip().upper()
        credits = course.get('credits', 0)
        
        if grade in GRADE_POINTS and GRADE_POINTS[grade] is not None:
            total_credits += credits
            quality_points += GRADE_POINTS[grade] * credits
    
    gpa = quality_points / total_credits if total_credits > 0 else 0.0
    return gpa, total_credits, quality_points


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_gpa_data(request):
    """
    Get GPA data and in-progress courses for the authenticated user.
    
    GET /api/gpa-calculator/data/
    
    Returns:
        - current_cgpa: Current cumulative GPA
        - earned_credits: Total earned credits
        - total_credits_required: Total credits required for graduation (usually 127)
        - in_progress_courses: List of courses currently in progress
        - completed_courses: List of completed courses with grades
        - semester_gpas: GPA for each semester
    """
    try:
        total_required_credits = _resolve_total_required_credits(request.user)

        # Check if user has a transcript
        try:
            transcript = Transcript.objects.get(user=request.user)
            total_required_credits = _resolve_total_required_credits(request.user, transcript)
        except Transcript.DoesNotExist:
            # Return empty data for users without transcripts (e.g., advisors)
            return Response(
                {
                    'current_cgpa': 0.0,
                    'earned_credits': 0,
                    'total_credits_required': total_required_credits,
                    'in_progress_courses': [],
                    'completed_courses': [],
                    'semester_gpas': [],
                    'message': 'No transcript data available'
                },
                status=status.HTTP_200_OK
            )
        
        # Always build from latest normalized transcript rows to avoid stale course_json.
        data = transcript.generate_course_json()
        transcript.course_json = data
        transcript.save(update_fields=['course_json'])
        
        # Validate data structure
        if not data or not isinstance(data, dict):
            return Response(
                {
                    'current_cgpa': 0.0,
                    'earned_credits': 0,
                    'total_credits_required': total_required_credits,
                    'in_progress_courses': [],
                    'completed_courses': [],
                    'semester_gpas': [],
                    'message': 'Invalid or empty transcript data'
                },
                status=status.HTTP_200_OK
            )
        
        # Extract basic info
        rows = data.get('rows', [])
        
        # Group courses by term
        from collections import defaultdict
        courses_by_term = defaultdict(list)
        for course in rows:
            if isinstance(course, dict):
                term = course.get('term', 'Unknown')
                courses_by_term[term].append(course)
        
        context = _build_gpa_context_from_rows(rows, transcript)
        
        # Calculate semester GPAs
        semester_gpas = []
        for term, courses in courses_by_term.items():
            if not isinstance(courses, list):
                continue
            term_gpa, term_credits, term_qp = calculate_gpa_from_courses(courses)
            if term_credits > 0:
                semester_gpas.append({
                    'term': term,
                    'gpa': round(term_gpa, 2),
                    'credits': term_credits,
                    'quality_points': round(term_qp, 1)
                })
        
        response_data = {
            'current_cgpa': context['current_cgpa'],
            'earned_credits': context['earned_credits'],
            'total_credits_required': total_required_credits,
            'in_progress_courses': context['in_progress_courses'],
            'completed_courses': context['completed_courses'],
            'semester_gpas': semester_gpas
        }
        
        return Response(response_data, status=status.HTTP_200_OK)
    
    except Exception as e:
        # Log the error for debugging
        import traceback
        print(f"Error in get_gpa_data: {str(e)}")
        print(traceback.format_exc())
        
        # Return empty data instead of error
        return Response(
            {
                'current_cgpa': 0.0,
                'earned_credits': 0,
                'total_credits_required': _resolve_total_required_credits(request.user),
                'in_progress_courses': [],
                'completed_courses': [],
                'semester_gpas': [],
                'error': f'Error processing GPA data: {str(e)}'
            },
            status=status.HTTP_200_OK
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def predict_gpa(request):
    """
    Predict future GPA based on expected grades.
    
    POST /api/gpa-calculator/predict/
    Body: {
        "current_gpa": 3.45,
        "earned_credits": 45,
        "courses": [
            {"credits": 3, "expected_grade": "A"},
            {"credits": 3, "expected_grade": "B+"}
        ]
    }
    
    Returns:
        - term_gpa: Predicted GPA for the term
        - predicted_cgpa: Predicted cumulative GPA
        - total_credits: Total credits after term
    """
    current_gpa = request.data.get('current_gpa', None)
    earned_credits = request.data.get('earned_credits', None)
    courses = request.data.get('courses', [])

    # Auto-fill current GPA context from transcript if caller omitted it.
    transcript = None
    rows = []
    context = {
        'current_cgpa': 0.0,
        'earned_credits': 0.0,
        'in_progress_courses': [],
    }
    try:
        transcript = Transcript.objects.get(user=request.user)
        data = transcript.generate_course_json()
        transcript.course_json = data
        transcript.save(update_fields=['course_json'])
        rows = data.get('rows', []) if isinstance(data, dict) else []
        full_context = _build_gpa_context_from_rows(rows, transcript)
        context = {
            'current_cgpa': full_context['current_cgpa'],
            'earned_credits': full_context['earned_credits'],
            'in_progress_courses': full_context['in_progress_courses'],
        }
    except Transcript.DoesNotExist:
        pass

    try:
        current_gpa = float(current_gpa) if current_gpa is not None else float(context['current_cgpa'])
    except (ValueError, TypeError):
        current_gpa = float(context['current_cgpa'])

    try:
        earned_credits = float(earned_credits) if earned_credits is not None else float(context['earned_credits'])
    except (ValueError, TypeError):
        earned_credits = float(context['earned_credits'])

    # If caller sends expected_grades mapping, auto-build courses from transcript in-progress list.
    # Example: {"expected_grades": {"EEEN 410": "A-", "CENG 492": "B+"}}
    expected_grades = request.data.get('expected_grades', {})
    if (not courses) and isinstance(expected_grades, dict) and context['in_progress_courses']:
        auto_courses = []
        for c in context['in_progress_courses']:
            code = c.get('course_code', '')
            exp = expected_grades.get(code)
            if exp:
                auto_courses.append({
                    'credits': c.get('credits', 0),
                    'expected_grade': exp,
                    'course_code': code,
                })
        courses = auto_courses

    # Dynamic guidance response when grades/courses are missing.
    if not courses:
        return Response({
            'message': 'Prediction needs expected grades for one or more courses.',
            'current_cgpa': round(current_gpa, 2),
            'earned_credits': round(earned_credits, 1),
            'in_progress_courses': context['in_progress_courses'],
            'required_input': {
                'courses': [
                    {'course_code': 'CENG 492', 'credits': 3, 'expected_grade': 'A-'}
                ]
            }
        }, status=status.HTTP_200_OK)
    
    # Calculate current quality points
    current_qp = current_gpa * earned_credits
    
    # Calculate term quality points
    term_credits = 0
    term_qp = 0.0
    
    for course in courses:
        grade = course.get('expected_grade', '').strip().upper()
        credits = int(course.get('credits', 0))
        
        if grade in GRADE_POINTS and GRADE_POINTS[grade] is not None:
            term_credits += credits
            term_qp += GRADE_POINTS[grade] * credits
    
    term_gpa = term_qp / term_credits if term_credits > 0 else 0.0
    
    # Calculate predicted CGPA
    total_credits = float(earned_credits) + term_credits
    total_qp = current_qp + term_qp
    predicted_cgpa = total_qp / total_credits if total_credits > 0 else 0.0
    
    return Response({
        'term_gpa': round(term_gpa, 2),
        'predicted_cgpa': round(predicted_cgpa, 2),
        'total_credits': total_credits,
        'term_quality_points': round(term_qp, 1),
        'total_quality_points': round(total_qp, 1)
    }, status=status.HTTP_200_OK)
