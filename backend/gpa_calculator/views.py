"""
GPA Calculator Views

Provides endpoints for GPA calculation and prediction.
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from transcript.models import Transcript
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
        # Check if user has a transcript
        try:
            transcript = Transcript.objects.get(user=request.user)
        except Transcript.DoesNotExist:
            # Return empty data for users without transcripts (e.g., advisors)
            return Response(
                {
                    'current_cgpa': 0.0,
                    'earned_credits': 0,
                    'total_credits_required': 127,
                    'in_progress_courses': [],
                    'completed_courses': [],
                    'semester_gpas': [],
                    'message': 'No transcript data available'
                },
                status=status.HTTP_200_OK
            )
        
        data = transcript.course_json
        
        # Validate data structure
        if not data or not isinstance(data, dict):
            return Response(
                {
                    'current_cgpa': 0.0,
                    'earned_credits': 0,
                    'total_credits_required': 127,
                    'in_progress_courses': [],
                    'completed_courses': [],
                    'semester_gpas': [],
                    'message': 'Invalid or empty transcript data'
                },
                status=status.HTTP_200_OK
            )
        
        # Extract basic info
        stats = data.get('stats', {})
        rows = data.get('rows', [])
        
        # Group courses by term
        from collections import defaultdict
        courses_by_term = defaultdict(list)
        for course in rows:
            if isinstance(course, dict):
                term = course.get('term', 'Unknown')
                courses_by_term[term].append(course)
        
        # Calculate ALL completed credits (including P/S/NP grades that don't count toward GPA)
        all_completed_credits = 0.0
        for course in rows:
            if isinstance(course, dict) and course.get('status', '').lower() == 'completed':
                try:
                    all_completed_credits += float(course.get('credits', 0))
                except (ValueError, TypeError):
                    pass

        # Get total_credits_required from DegreeRequirements based on user's program
        from graduation.models import DegreeRequirements
        total_credits_required = 127  # fallback default
        try:
            major_code = None
            if hasattr(request.user, 'program') and request.user.program:
                major_code = request.user.program.code
            else:
                pn = (transcript.program_name or '').lower()
                if 'computer engineering' in pn:
                    major_code = 'CE'
                elif 'computer science' in pn:
                    major_code = 'CS'
                elif 'software engineering' in pn:
                    major_code = 'SE'
            if major_code:
                dr = DegreeRequirements.objects.filter(major=major_code).first()
                if dr:
                    total_credits_required = dr.total_credits_required
        except Exception:
            pass

        # Calculate current CGPA from completed courses
        completed_courses = []
        for course in rows:
            if not isinstance(course, dict):
                continue
            
            # Check status field first (preferred method)
            status_value = course.get('status', '').lower()
            if status_value == 'completed':
                grade = str(course.get('grade', '')).strip().upper()
                if grade and grade in GRADE_POINTS and GRADE_POINTS[grade] is not None:
                    try:
                        credits = float(course.get('credits', 0))
                        completed_courses.append({
                            'course_code': course.get('course_code', ''),
                            'course_title': course.get('course_title', ''),
                            'credits': credits,
                            'grade': grade,
                            'grade_points': GRADE_POINTS[grade],
                            'quality_points': GRADE_POINTS[grade] * credits
                        })
                    except (ValueError, TypeError):
                        continue
        
        cgpa, earned_credits, total_qp = calculate_gpa_from_courses(completed_courses)
        
        # Find in-progress courses using status field
        in_progress_courses = []
        for course in rows:
            if not isinstance(course, dict):
                continue
            
            # Check status field
            status_value = course.get('status', '').lower()
            if status_value == 'in_progress':
                try:
                    credits = float(course.get('credits', 0))
                    in_progress_courses.append({
                        'course_code': course.get('course_code', ''),
                        'course_title': course.get('course_title', ''),
                        'credits': credits,
                        'grade': None,
                        'grade_points': None,
                        'quality_points': None
                    })
                except (ValueError, TypeError):
                    continue
        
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
            'current_cgpa': round(cgpa, 2),
            'earned_credits': all_completed_credits,
            'total_credits_required': total_credits_required,
            'in_progress_courses': in_progress_courses,
            'completed_courses': completed_courses,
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
                'total_credits_required': 127,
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
    current_gpa = float(request.data.get('current_gpa', 0))
    earned_credits = int(request.data.get('earned_credits', 0))
    courses = request.data.get('courses', [])
    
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
    total_credits = earned_credits + term_credits
    total_qp = current_qp + term_qp
    predicted_cgpa = total_qp / total_credits if total_credits > 0 else 0.0
    
    return Response({
        'term_gpa': round(term_gpa, 2),
        'predicted_cgpa': round(predicted_cgpa, 2),
        'total_credits': total_credits,
        'term_quality_points': round(term_qp, 1),
        'total_quality_points': round(total_qp, 1)
    }, status=status.HTTP_200_OK)
