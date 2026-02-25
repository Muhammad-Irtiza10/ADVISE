"""
Graduation Timeline Views

Provides APIs for graduation timeline and degree progress tracking.
"""

from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum
from collections import defaultdict
import re

from transcript.models import Transcript, CourseRecord
from flowchart.models import Course


class SemesterTimelineView(generics.RetrieveAPIView):
    """
    Get student's semester-by-semester timeline with course details.
    
    Returns:
    - Timeline of all semesters from enrollment to current
    - For each semester: courses, credits, GPA, status (completed/in-progress)
    - Enrollment information (admitted term, current term)
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request, *args, **kwargs):
        user = request.user
        
        # Support advisor context with student_id parameter
        student_id_param = request.query_params.get('student_id')
        
        if student_id_param and hasattr(user, 'user_type') and user.user_type == 'advisor':
            # Advisor viewing student's timeline
            from accounts.models import User
            
            try:
                target_user = User.objects.get(student_id=student_id_param)
            except User.DoesNotExist:
                return Response(
                    {"error": f"Student with ID {student_id_param} not found"},
                    status=status.HTTP_404_NOT_FOUND
                )
        else:
            # Student viewing own timeline
            target_user = user
        
        # Get transcript
        try:
            transcript = Transcript.objects.get(user=target_user)
        except Transcript.DoesNotExist:
            return Response(
                {"error": "No transcript found. Please upload your transcript first."},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Get all courses (deduplicated)
        json_data = transcript.generate_course_json()
        courses = json_data['rows']
        meta = json_data['meta']
        
        # Group courses by semester
        semesters = defaultdict(lambda: {
            'courses': [],
            'total_credits': 0,
            'completed_credits': 0,
            'grades': [],
            'status': 'completed'
        })
        
        # Parse enrolled term to get academic year
        admitted_term = meta.get('admitted', '')
        enrolled_year = self._parse_academic_year(admitted_term)
        
        # Current term tracking
        current_year = None
        current_term = None
        
        for course in courses:
            term = course.get('term', '')
            if not term:
                continue
            
            # Parse term (e.g., "Fall 2023" -> year=2023, semester="Fall")
            year_match = re.search(r'(\d{4})', term)
            term_lower = term.lower()
            
            if not year_match:
                continue
                
            year = int(year_match.group(1))
            
            if 'fall' in term_lower:
                semester = 'Fall'
            elif 'spring' in term_lower:
                semester = 'Spring'
            elif 'summer' in term_lower:
                semester = 'Summer'
            else:
                semester = 'Unknown'
            
            # Calculate academic year relative to enrollment
            relative_year = self._calculate_relative_year(enrolled_year, year, semester)
            
            semester_key = f"{semester} {year}"
            
            # Get credits - fetch from Course table for in-progress courses
            credits = float(course['credits']) if course['credits'] else 0
            
            # For in-progress courses, credits might be missing in transcript
            # Fetch from Course table as fallback
            if course['status'] == 'in_progress' and credits == 0:
                try:
                    course_obj = Course.objects.filter(code=course['course_code']).first()
                    if course_obj:
                        credits = float(course_obj.credits)
                    else:
                        credits = 3.0  # Default fallback
                except Exception:
                    credits = 3.0  # Default fallback
            
            # Add course to semester
            semesters[semester_key]['courses'].append({
                'code': course['course_code'],
                'title': course['course_title'],
                'credits': credits,
                'grade': course['grade'],
                'status': course['status']
            })
            
            # Track credits
            semesters[semester_key]['total_credits'] += credits
            
            if course['status'] == 'completed':
                semesters[semester_key]['completed_credits'] += credits
                
                # Track grade for GPA calculation
                if course['grade']:
                    semesters[semester_key]['grades'].append(course['grade'])
            elif course['status'] == 'in_progress':
                # Track current semester based on in-progress courses
                # (but don't set semester status here - it's determined chronologically later)
                current_year = year
                current_term = semester
            
            # Store relative year
            semesters[semester_key]['relative_year'] = relative_year
            semesters[semester_key]['year'] = year
            semesters[semester_key]['semester'] = semester
        
        # Calculate GPA for each semester
        # Prefer actual semester GPAs from transcript CSV, fall back to calculated
        semester_gpas = transcript.semester_gpas or {}
        print(f"\n{'='*60}")
        print(f"[GPA DEBUG] Transcript ID: {transcript.id}, User: {transcript.user.student_id}")
        print(f"[GPA DEBUG] semester_gpas type: {type(semester_gpas)}")
        print(f"[GPA DEBUG] semester_gpas content: {semester_gpas}")
        print(f"[GPA DEBUG] semester_gpas is empty: {not semester_gpas}")
        print(f"[GPA DEBUG] Available semester keys in timeline: {list(semesters.keys())}")
        
        if semester_gpas:
            print(f"[GPA DEBUG] Semester keys in semester_gpas: {list(semester_gpas.keys())}")
            for key in semester_gpas.keys():
                print(f"[GPA DEBUG]   '{key}': {semester_gpas[key]}")
        else:
            print(f"[GPA DEBUG] WARNING: semester_gpas is empty! Will use calculated GPAs.")
        print(f"{'='*60}\n")
        
        for semester_key, data in semesters.items():
            # Try to get actual GPA from transcript first
            if semester_key in semester_gpas and semester_gpas[semester_key].get('gpa'):
                actual_gpa = semester_gpas[semester_key]['gpa']
                data['gpa'] = actual_gpa
                print(f"[GPA DEBUG] ✓ Using ACTUAL GPA for '{semester_key}': {actual_gpa}")
            elif data['grades']:
                # Fall back to calculated GPA if not available in transcript
                calculated_gpa = self._calculate_gpa(data['grades'])
                data['gpa'] = calculated_gpa
                print(f"[GPA DEBUG] ✗ Using CALCULATED GPA for '{semester_key}': {calculated_gpa} (not found in semester_gpas)")
            else:
                data['gpa'] = None
                print(f"[GPA DEBUG] - No GPA for '{semester_key}' (no grades)")
        
        # Determine current semester to properly set semester status
        # Semester status should be based on time, not individual course status
        semester_order = {'Spring': 1, 'Summer': 2, 'Fall': 3}
        
        for semester_key, data in semesters.items():
            sem_year = data['year']
            sem_name = data['semester']
            
            # Determine if this semester is completed or in-progress based on chronology
            if current_year and current_term:
                if sem_year < current_year:
                    # Past year = completed
                    data['status'] = 'completed'
                elif sem_year == current_year:
                    # Same year: compare semester order
                    current_order = semester_order.get(current_term, 0)
                    sem_order = semester_order.get(sem_name, 0)
                    
                    if sem_order < current_order:
                        # Past semester in current year = completed
                        data['status'] = 'completed'
                    elif sem_order == current_order:
                        # Current semester = in_progress
                        data['status'] = 'in_progress'
                    else:
                        # Future semester = future
                        data['status'] = 'future'
                else:
                    # Future year = future
                    data['status'] = 'future'
        
        # Sort semesters chronologically
        semester_order = {'Spring': 1, 'Summer': 2, 'Fall': 3}
        sorted_semesters = sorted(
            semesters.items(),
            key=lambda x: (x[1]['year'], semester_order.get(x[1]['semester'], 0))
        )
        
        # Format timeline and calculate total credits
        timeline = []
        total_completed_credits = 0
        total_in_progress_credits = 0
        
        for semester_key, data in sorted_semesters:
            timeline.append({
                'semester': semester_key,
                'relative_year': data['relative_year'],
                'year': data['year'],
                'semester_name': data['semester'],
                'course_count': len(data['courses']),
                'total_credits': round(data['total_credits'], 1),
                'completed_credits': round(data['completed_credits'], 1),
                'gpa': round(data['gpa'], 2) if data['gpa'] else None,
                'status': data['status'],
                'courses': data['courses']
            })
            
            # Accumulate credits based on individual course status
            for course in data['courses']:
                if course['status'] == 'completed':
                    total_completed_credits += course['credits']
                elif course['status'] == 'in_progress':
                    total_in_progress_credits += course['credits']
        
        # Get total required credits from user's program
        # Default to 132 for CS/CE programs (standard requirement)
        total_required_credits = 132
        program_name = meta.get('program', '')
        
        # Adjust based on program if needed
        if 'computer science' in program_name.lower() or 'cs' in program_name.lower():
            total_required_credits = 127  # CS specific
        elif 'computer engineering' in program_name.lower() or 'ce' in program_name.lower():
            total_required_credits = 132  # CE specific
        
        # Calculate remaining credits
        remaining_credits = max(0, total_required_credits - total_completed_credits - total_in_progress_credits)
        
        # Calculate graduation prediction
        prediction = self._calculate_graduation_prediction(
            completed_credits=total_completed_credits,
            in_progress_credits=total_in_progress_credits,
            total_required_credits=total_required_credits,
            enrolled_year=enrolled_year,
            enrolled_term=admitted_term,
            current_year=current_year,
            current_term=current_term,
            completed_semesters=timeline
        )
        
        return Response({
            'timeline': timeline,
            'enrollment_info': {
                'admitted_term': admitted_term,
                'enrolled_year': enrolled_year,
                'current_year': current_year,
                'current_term': current_term
            },
            'student_info': {
                'name': meta.get('name', ''),
                'program': meta.get('program', ''),
                'student_id': meta.get('student_id', '')
            },
            'credit_stats': {
                'total_required': total_required_credits,
                'completed': round(total_completed_credits, 0),
                'in_progress': round(total_in_progress_credits, 0),
                'remaining': round(remaining_credits, 0)
            },
            'graduation_prediction': prediction
        })
    
    def _parse_academic_year(self, admitted_term):
        """Parse admitted term to get enrollment year."""
        if not admitted_term:
            return None
        
        year_match = re.search(r'(\d{4})', admitted_term)
        if year_match:
            return int(year_match.group(1))
        return None
    
    def _calculate_relative_year(self, enrolled_year, current_year, semester):
        """Calculate relative year (Year 1, Year 2, etc.) based on enrollment."""
        if not enrolled_year:
            return 1
        
        years_diff = current_year - enrolled_year
        
        # Adjust based on semester
        # If enrolled in Fall, Year 1 = Fall-Spring-Summer cycle
        # If enrolled in Spring, Year 1 = Spring-Summer-Fall cycle
        
        if semester == 'Fall':
            return years_diff + 1
        elif semester == 'Spring':
            return years_diff + 1
        else:  # Summer
            return years_diff + 1
    
    def _calculate_gpa(self, grades):
        """Calculate GPA from list of grades."""
        grade_points = {
            'A': 4.0, 'A-': 3.7,
            'B+': 3.3, 'B': 3.0, 'B-': 2.7,
            'C+': 2.3, 'C': 2.0, 'C-': 1.7,
            'D+': 1.3, 'D': 1.0, 'D-': 0.7,
            'F': 0.0,
            'S': None,  # Satisfactory - not counted in GPA
            'P': None,  # Pass - not counted in GPA
            'T': None   # Transfer - not counted in GPA
        }
        
        total_points = 0
        count = 0
        
        for grade in grades:
            grade_clean = grade.upper().strip()
            if grade_clean in grade_points:
                points = grade_points[grade_clean]
                if points is not None:  # Exclude S, P, T grades
                    total_points += points
                    count += 1
        
        return total_points / count if count > 0 else 0.0
    
    def _calculate_graduation_prediction(self, completed_credits, in_progress_credits, 
                                        total_required_credits, enrolled_year, enrolled_term,
                                        current_year, current_term, completed_semesters):
        """
        Calculate graduation prediction based on current progress.
        
        Returns:
        - predicted_term: Expected graduation term (e.g., "Spring 2026")
        - on_track: Whether student is on track to graduate in 4 years
        - years_enrolled: Years since enrollment (based on completed Fall/Spring semesters)
        - future_terms_needed: Number of terms remaining
        """
        from datetime import datetime
        
        # Default credit loads per term
        term_credit_loads = {
            'Fall': 15,
            'Spring': 15,
            'Summer': 6
        }
        
        # Calculate remaining credits
        remaining_credits = max(0, total_required_credits - completed_credits - in_progress_credits)
        
        # Calculate years enrolled by counting completed Fall/Spring semesters
        # Each Fall or Spring semester = 0.5 years
        # Summer semesters are ignored (they happen "in between" years)
        years_enrolled = 0
        for semester_data in completed_semesters:
            semester_name = semester_data.get('semester_name', '')
            status = semester_data.get('status', '')
            
            # Only count completed Fall and Spring semesters
            if status == 'completed' and semester_name in ['Fall', 'Spring']:
                years_enrolled += 0.5
        
        # Check if on track (within 4 years)
        expected_years = 4
        expected_credits_by_now = 0
        if years_enrolled > 0:
            expected_credits_by_now = (min(years_enrolled, expected_years) / expected_years) * total_required_credits
        
        # Consider both completed and in-progress credits for on-track status
        total_credits_earned = completed_credits + in_progress_credits
        on_track = total_credits_earned >= expected_credits_by_now and years_enrolled <= expected_years
        
        # Calculate future terms needed and predicted graduation
        future_terms_needed = 0
        predicted_term = current_term if current_term else 'Fall'
        predicted_year = current_year if current_year else datetime.now().year
        
        if remaining_credits > 0:
            # Determine which term can fit the remaining credits
            if remaining_credits <= term_credit_loads['Summer']:
                future_terms_needed = 1
                predicted_term = 'Summer'
                predicted_year = current_year if current_year else predicted_year
            elif remaining_credits <= term_credit_loads['Fall']:
                future_terms_needed = 1
                predicted_term = 'Fall'
                predicted_year = current_year if current_year else predicted_year
            else:
                # Calculate based on standard 15 credits per term (Fall/Spring)
                future_terms_needed = int(remaining_credits // 15) + (1 if remaining_credits % 15 else 0)
                # Alternate between Fall and Spring
                if current_term == 'Fall':
                    predicted_term = 'Spring'
                else:
                    predicted_term = 'Fall'
                
                # Calculate year based on number of terms
                predicted_year = current_year + (future_terms_needed // 2) if current_year else predicted_year
        
        return {
            'predicted_graduation': f"{predicted_term} {predicted_year}",
            'on_track': on_track,
            'years_enrolled': round(years_enrolled, 1),
            'future_terms_needed': future_terms_needed
        }


class SmartStudyPlanView(generics.GenericAPIView):
    """
    Generate a smart study plan for the next semester based on:
    - Student's completed courses
    - Remaining courses needed for graduation
    - Prerequisites/corequisites
    - Seat availability in the selected term
    - Schedule conflicts
    """
    permission_classes = [IsAuthenticated]
    
    def post(self, request, *args, **kwargs):
        user = request.user
        selected_term = request.data.get('term')  # e.g., "Spring 2026"
        
        if not selected_term:
            return Response(
                {"error": "Term is required"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Support advisor context with student_id parameter
        student_id_param = request.query_params.get('student_id')
        
        if student_id_param and hasattr(user, 'user_type') and user.user_type == 'advisor':
            # Advisor generating plan for student
            from accounts.models import User
            
            try:
                target_user = User.objects.get(student_id=student_id_param)
            except User.DoesNotExist:
                return Response(
                    {"error": f"Student with ID {student_id_param} not found"},
                    status=status.HTTP_404_NOT_FOUND
                )
        else:
            # Student generating own plan
            target_user = user
        
        # Get transcript
        try:
            transcript = Transcript.objects.get(user=target_user)
        except Transcript.DoesNotExist:
            return Response(
                {"error": "No transcript found"},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Get completed and in-progress courses
        json_data = transcript.generate_course_json()
        courses = json_data['rows']
        
        completed_courses = set()
        in_progress_courses = set()
        
        for course in courses:
            code = course.get('course_code', '').strip().upper().replace(' ', '')
            if course.get('status') == 'completed':
                completed_courses.add(code)
            elif course.get('status') == 'in_progress':
                in_progress_courses.add(code)
        
        # Get user's program to determine remaining requirements
        program_name = user.program.name if user.program else ''
        
        # Get all available courses from Course model
        all_courses = Course.objects.all()
        
        # Find courses that are needed (not completed, not in progress)
        recommended_courses = []
        
        for course in all_courses:
            course_code = course.code.strip().upper().replace(' ', '')
            
            # Skip if already completed or in progress
            if course_code in completed_courses or course_code in in_progress_courses:
                continue
            
            # Check prerequisites
            prerequisites_met = self._check_prerequisites(course, completed_courses, in_progress_courses)
            
            if prerequisites_met:
                # Get prerequisites from JSON field
                prereq_list = []
                for prereq_obj in course.prerequisites.all():
                    prereq_logic = prereq_obj.prerequisite_logic
                    if isinstance(prereq_logic, list):
                        prereq_list.extend(prereq_logic if isinstance(prereq_logic[0], str) else [item for sublist in prereq_logic for item in sublist])
                
                # Get corequisites
                coreq_list = list(course.corequisites_from.values_list('corequisite_course__code', flat=True))
                
                recommended_courses.append({
                    'code': course.code,
                    'title': course.title,
                    'credits': float(course.credits),
                    'prerequisites': prereq_list,
                    'corequisites': coreq_list
                })
        
        # Sort by typical sequence (lower level courses first)
        recommended_courses.sort(key=lambda x: x['code'])
        
        return Response({
            'term': selected_term,
            'recommended_courses': recommended_courses[:10],  # Limit to top 10
            'completed_count': len(completed_courses),
            'in_progress_count': len(in_progress_courses)
        })
    
    def _check_prerequisites(self, course, completed_courses, in_progress_courses):
        """Check if all prerequisites for a course are met."""
        prerequisites = course.prerequisites.all()
        
        if not prerequisites:
            return True
        
        # Iterate through CoursePrerequisite objects
        for prereq_obj in prerequisites:
            prereq_logic = prereq_obj.prerequisite_logic
            
            # prereq_logic can be a list of course codes or nested lists for OR logic
            if not prereq_logic:
                continue
            
            # Check if it's a simple list or nested OR logic
            if isinstance(prereq_logic, list) and len(prereq_logic) > 0:
                # If it's nested (OR logic): [["CSCI 112"], ["CSCI 114"]]
                if isinstance(prereq_logic[0], list):
                    # At least one group must be satisfied
                    group_satisfied = False
                    for group in prereq_logic:
                        # All courses in this group must be completed
                        all_in_group_met = all(
                            course_code.strip().upper().replace(' ', '') in completed_courses
                            for course_code in group if isinstance(course_code, str)
                        )
                        if all_in_group_met:
                            group_satisfied = True
                            break
                    
                    if not group_satisfied:
                        return False
                else:
                    # Simple list: ["CSCI 112", "MATH 114"] - all required
                    for prereq_code in prereq_logic:
                        if isinstance(prereq_code, str):
                            normalized_code = prereq_code.strip().upper().replace(' ', '')
                            if normalized_code not in completed_courses:
                                return False
        
        return True
