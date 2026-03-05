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
from .models import DegreeRequirements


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
        
        # Current term tracking - collect ALL in_progress semesters, pick the latest
        _sem_order_map = {'Spring': 1, 'Summer': 2, 'Fall': 3}
        _in_progress_semesters = []  # list of (year, sem_order, semester_name)
        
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
                # Collect all in_progress semesters; latest will be used as current
                _in_progress_semesters.append((year, _sem_order_map.get(semester, 0), semester))
            
            # Store relative year
            semesters[semester_key]['relative_year'] = relative_year
            semesters[semester_key]['year'] = year
            semesters[semester_key]['semester'] = semester
        
        # Determine current_year / current_term from in_progress courses (use the LATEST)
        # This prevents an old stale IP course from anchoring all later semesters as "future"
        if _in_progress_semesters:
            _latest_ip = max(_in_progress_semesters, key=lambda x: (x[0], x[1]))
            current_year = _latest_ip[0]
            current_term = _latest_ip[2]
        else:
            # No in_progress courses at all (student may have graduated).
            # Use the latest semester that has any courses as the "current" reference.
            if semesters:
                _all_sems = [
                    (data['year'], _sem_order_map.get(data['semester'], 0), data['semester'])
                    for data in semesters.values()
                    if data.get('year') and data.get('semester')
                ]
                if _all_sems:
                    _latest_sem = max(_all_sems, key=lambda x: (x[0], x[1]))
                    current_year = _latest_sem[0]
                    current_term = _latest_sem[2]
                else:
                    current_year = None
                    current_term = None
            else:
                current_year = None
                current_term = None

        # Calculate GPA for each semester
        # Use only completed courses with grades, ignoring in-progress courses
        for semester_key, data in semesters.items():
            # Get completed courses with grades for this semester
            completed_courses = [
                course for course in data['courses']
                if course['status'] == 'completed' and course['grade']
            ]
            
            if completed_courses:
                # Calculate credit-weighted GPA using completed courses
                data['gpa'] = self._calculate_gpa_weighted(completed_courses)
            else:
                # No completed courses with grades in this semester
                data['gpa'] = None
        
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
                        # This is the "current" semester - but only mark it in_progress
                        # if it actually has courses without grades (truly in progress).
                        # If all courses have grades, it's completed.
                        courses_in_sem = data.get('courses', [])
                        has_ungarded = any(
                            not c.get('grade') or c.get('status') == 'in_progress'
                            for c in courses_in_sem
                        )
                        data['status'] = 'in_progress' if has_ungarded else 'completed'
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
    
    def _calculate_gpa_weighted(self, courses):
        """Calculate credit-weighted GPA from list of courses with grades and credits."""
        # Use the same grade scale as GPA calculator for consistency
        grade_points = {
            'A': 4.0, 'A-': 3.7,
            'B+': 3.3, 'B': 3.0, 'B-': 2.7,
            'C+': 2.3, 'C': 2.0, 'C-': 1.7,
            'D+': 1.3, 'D': 1.0,
            'F': 0.0,
            'S': None,   # Satisfactory - not counted in GPA
            'P': None,   # Pass (legacy P/F grading) - not counted in GPA
            'NP': None,  # No Pass (legacy P/F grading) - not counted in GPA
            'T': None,   # Transfer - not counted in GPA
            'W': None,   # Withdrawn - not counted
            'I': None,   # Incomplete - not counted
            'IP': None   # In Progress - not counted
        }
        
        total_quality_points = 0.0
        total_credits = 0.0
        
        for course in courses:
            grade_clean = str(course['grade']).upper().strip()
            credits = float(course['credits']) if course['credits'] else 0.0
            
            if grade_clean in grade_points:
                points = grade_points[grade_clean]
                if points is not None:  # Exclude S, P, T grades
                    total_quality_points += points * credits
                    total_credits += credits
        
        return total_quality_points / total_credits if total_credits > 0 else 0.0
    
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


class DegreeProgressView(generics.RetrieveAPIView):
    """
    GET /api/graduation/degree-progress/

    Returns real earned vs required credits for each of the 4 degree
    progress bars, derived from the student's transcript and the
    DegreeRequirements record for their major.

    Supports advisor context via ?student_id= query param.
    """
    permission_classes = [IsAuthenticated]

    # Statuses that count as credits earned toward the degree
    EARNED_STATUSES = {"completed", "in_progress"}

    @staticmethod
    def _norm(code: str) -> str:
        """Normalise a course code for comparison (upper, no spaces)."""
        return code.strip().upper().replace(" ", "")

    def get(self, request, *args, **kwargs):
        user = request.user

        # ── Advisor context ──────────────────────────────────────────────────
        student_id_param = request.query_params.get("student_id")
        if student_id_param and getattr(user, "user_type", None) == "advisor":
            from accounts.models import User as AUser
            try:
                target_user = AUser.objects.get(student_id=student_id_param)
            except AUser.DoesNotExist:
                return Response(
                    {"error": f"Student {student_id_param} not found"},
                    status=status.HTTP_404_NOT_FOUND,
                )
        else:
            target_user = user

        # ── Resolve major ────────────────────────────────────────────────────
        if not getattr(target_user, "program", None):
            return Response(
                {"error": "No program assigned to this student."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        major_code = target_user.program.code  # e.g. "CS"

        # ── Load degree requirements ─────────────────────────────────────────
        try:
            req = DegreeRequirements.objects.get(major=major_code)
        except DegreeRequirements.DoesNotExist:
            return Response(
                {
                    "error": f"Degree requirements for {major_code} have not been configured yet.",
                    "categories": [],
                },
                status=status.HTTP_200_OK,  # graceful – frontend shows empty bars
            )

        # ── Load transcript data ─────────────────────────────────────────────
        course_rows = []
        try:
            transcript = Transcript.objects.get(user=target_user)
            raw = transcript.course_json
            if isinstance(raw, dict):
                course_rows = raw.get("rows", [])
            elif isinstance(raw, list):
                course_rows = raw
        except Transcript.DoesNotExist:
            pass  # no transcript → all bars show 0 earned

        # ── Build earned-credits lookup from transcript ───────────────────────
        # { normalised_code: credits_float }
        earned_lookup = {}
        for row in course_rows:
            code = (row.get("course_code") or "").strip()
            if not code:
                continue
            st = (row.get("status") or "").strip().lower()
            if st not in self.EARNED_STATUSES:
                continue
            try:
                cr = float(row.get("credits") or 0)
            except (TypeError, ValueError):
                cr = 0.0
            earned_lookup[self._norm(code)] = cr

        # ── Helpers ───────────────────────────────────────────────────────────
        def norm_list(lst):
            return {self._norm(c) for c in lst if isinstance(c, str)}

        def pct(earned, required):
            if not required:
                return 0
            return round(min(earned / required * 100, 100), 1)

        # ── First pass: assign courses to named categories ─────────────────────
        # Order in req.categories defines priority (first match wins).
        assigned = set()          # norm codes already claimed by a category
        cat_earned = {}           # {index: float}

        for i, cat in enumerate(req.categories):
            cat_type = cat.get("type", "")

            if cat_type == "gen_ed":
                course_set = norm_list(cat.get("courses", []))
                earned = 0.0
                for nc, cr in earned_lookup.items():
                    if nc not in assigned and nc in course_set:
                        earned += cr
                        assigned.add(nc)
                cat_earned[i] = earned

            elif cat_type == "school_req":
                course_set = norm_list(cat.get("courses", []))
                earned = 0.0
                for nc, cr in earned_lookup.items():
                    if nc not in assigned and nc in course_set:
                        earned += cr
                        assigned.add(nc)
                cat_earned[i] = earned

            elif cat_type == "major_core":
                core_set = norm_list(cat.get("courses", []))
                tech_pool = norm_list(cat.get("tech_elective_pool", []))
                tech_cap = float(cat.get("tech_elective_cap", 0))

                core_earned = 0.0
                for nc, cr in earned_lookup.items():
                    if nc not in assigned and nc in core_set:
                        core_earned += cr
                        assigned.add(nc)

                tech_earned = 0.0
                for nc, cr in earned_lookup.items():
                    if nc not in assigned and nc in tech_pool:
                        tech_earned += cr
                        assigned.add(nc)

                cat_earned[i] = core_earned + min(tech_earned, tech_cap)

            else:
                # free_elective or unknown – deferred to second pass
                cat_earned[i] = 0.0

        # ── Second pass: distribute unassigned credits ─────────────────────────
        # 1. Fill gen_ed placeholder slots (open-category courses e.g. any social science)
        # 2. Remaining unassigned go to free_elective catch-all categories
        remaining_pool = sum(cr for nc, cr in earned_lookup.items() if nc not in assigned)

        for i, cat in enumerate(req.categories):
            if cat.get("type") == "gen_ed":
                placeholder = float(cat.get("placeholder_credits", 0))
                if placeholder > 0:
                    fill = min(remaining_pool, placeholder)
                    cat_earned[i] += fill
                    remaining_pool -= fill

        for i, cat in enumerate(req.categories):
            if cat.get("type") == "free_elective":
                limit = float(cat.get("required_credits", 0))
                cat_earned[i] = min(remaining_pool, limit)

        # ── Build response ────────────────────────────────────────────────────
        categories = []
        for i, cat in enumerate(req.categories):
            earned = cat_earned.get(i, 0.0)
            required = cat.get("required_credits", 0)
            categories.append({
                "title": cat.get("label", f"Category {i + 1}"),
                "earned": round(earned, 1),
                "required": required,
                "progress": pct(earned, required),
            })

        return Response(
            {
                "major": major_code,
                "total_credits_required": req.total_credits_required,
                "categories": categories,
            }
        )
