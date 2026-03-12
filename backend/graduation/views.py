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

        # Build a schedule-based credits lookup so in-progress courses
        # get the correct credits from the uploaded schedule file
        # instead of falling back to the 3-credit default on placeholder rows.
        schedule_credits_map = {}   # course_code -> credits (int)
        try:
            from flowchart.models import Schedule as FlowSchedule
            major_code = getattr(getattr(target_user, 'program', None), 'code', None)
            if not major_code:
                pn = (getattr(transcript, 'program_name', '') or '').lower()
                if 'computer engineering' in pn:
                    major_code = 'CE'
                elif 'computer science' in pn:
                    major_code = 'CS'
                elif 'software engineering' in pn:
                    major_code = 'SE'
                elif 'mechanical engineering' in pn:
                    major_code = 'ME'
            if major_code:
                acad_year = target_user.get_academic_year()
                if acad_year:
                    sched = FlowSchedule.objects.filter(
                        major=major_code, academic_year=acad_year
                    ).first()
                    if sched:
                        for sc in Course.objects.filter(
                            schedule=sched
                        ).exclude(year='', semester=''):
                            if sc.code and sc.code not in schedule_credits_map:
                                schedule_credits_map[sc.code] = sc.credits
        except Exception:
            pass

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

        # Accumulate transfer credits separately (term = "Transfer Term" has no year)
        transfer_completed_credits = 0.0
        for course in courses:
            term = course.get('term', '')
            year_match = re.search(r'(\d{4})', term)
            if not year_match and course.get('status') == 'completed':
                credits = float(course['credits']) if course['credits'] else 0
                transfer_completed_credits += credits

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
            
            # Get credits - fetch from schedule for in-progress courses
            credits = float(course['credits']) if course['credits'] else 0
            
            # For in-progress courses, credits are often absent from the transcript.
            # Priority: 1) schedule_credits_map (student's exact schedule)
            #           2) any non-placeholder Course row in DB
            #           3) course_mappings from flowchart if matched
            #           4) hardcoded 3.0 fallback (last resort)
            if course['status'] == 'in_progress' and credits == 0:
                code = course['course_code']
                sched_cr = schedule_credits_map.get(code)
                if sched_cr is not None:
                    credits = float(sched_cr)
                else:
                    # Exclude placeholder rows (year='', semester='') so we
                    # don't accidentally pick up a credits=3 stub from the
                    # load_all_prereqs_coreqs script.
                    try:
                        course_obj = Course.objects.filter(
                            code=code
                        ).exclude(year='', semester='').first()
                        if course_obj:
                            credits = float(course_obj.credits)
                        else:
                            # Last resort: check transcript course_mappings
                            # (placeholder → matched course code from flowchart)
                            mapped_credits = None
                            if transcript.course_mappings:
                                for _ph, mapped_code in transcript.course_mappings.items():
                                    if mapped_code == code:
                                        mc_obj = Course.objects.filter(
                                            code=code
                                        ).exclude(year='', semester='').first()
                                        if mc_obj:
                                            mapped_credits = float(mc_obj.credits)
                                        break
                            credits = mapped_credits if mapped_credits is not None else 3.0
                    except Exception:
                        credits = 3.0  # Absolute last fallback
            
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
        total_completed_credits = transfer_completed_credits  # seed with transfer credits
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
        
        # Get total required credits — look up DegreeRequirements in DB first
        # (works automatically for every current and future major).
        # Falls back to hardcoded values only if the record hasn't been seeded yet.
        total_required_credits = 132  # ultimate fallback
        program_name = meta.get('program', '')

        # Resolve major code: prefer the user's registered program, else infer from transcript
        _req_major_code = getattr(getattr(target_user, 'program', None), 'code', None)
        if not _req_major_code:
            pn = program_name.lower()
            if 'mechanical engineering' in pn:
                _req_major_code = 'ME'
            elif 'computer engineering' in pn:
                _req_major_code = 'CE'
            elif 'software engineering' in pn:
                _req_major_code = 'SE'
            elif 'computer science' in pn:
                _req_major_code = 'CS'

        if _req_major_code:
            try:
                total_required_credits = DegreeRequirements.objects.get(
                    major=_req_major_code
                ).total_credits_required
            except DegreeRequirements.DoesNotExist:
                # Seed not yet run for this major — use known defaults
                _fallback = {'CS': 127, 'CE': 132, 'SE': 132, 'ME': 134}
                total_required_credits = _fallback.get(_req_major_code, 132)
        
        # Calculate remaining credits
        remaining_credits = max(0, total_required_credits - total_completed_credits - total_in_progress_credits)

        # Calculate category breakdown (Gen Ed / School of Engineering / Major)
        category_breakdown = self._calculate_category_requirements(courses, program_name)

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
            'category_breakdown': category_breakdown,
            'graduation_prediction': prediction
        })
    
    def _classify_course_code(self, code):
        """
        Return the category ('gen_ed', 'soe', 'major') for a given course code.

        Rules (in priority order):
          1. code == 'GEN ED'   → gen_ed  (schedule placeholder)
          2. code == ''         → major   (free/technical elective placeholder)
          3. ENGR 200           → soe     (Engineering Statistics)
          4. ENGR prefix        → major   (internships, intro, seminar)
          5. GEN_ED_PREFIXES    → gen_ed
          6. SOE_PREFIXES       → soe
          7. everything else    → major
        """
        GEN_ED_PREFIXES = {
            'ARAB', 'ENGL', 'ECON', 'ENVS', 'MEST', 'PHIL', 'UAES',
            'UNIV', 'ISLS', 'HUMN', 'HIST', 'SOC', 'POLS', 'ART',
        }
        SOE_PREFIXES = {'MATH', 'PHYS', 'CHEM', 'BIOL', 'STAT'}
        SOE_SPECIFIC  = {'ENGR 200'}

        code = (code or '').strip().upper()

        if code == 'GEN ED':
            return 'gen_ed'
        if not code:
            return 'major'  # empty = free/technical elective

        # Normalise "CODE XXXX OR CODE XXXX" → use first token pair
        first_token = code.split()[0]

        if code in SOE_SPECIFIC:
            return 'soe'
        if first_token in GEN_ED_PREFIXES:
            return 'gen_ed'
        if first_token in SOE_PREFIXES:
            return 'soe'
        return 'major'

    def _calculate_category_requirements(self, courses, program_name):
        """
        Break completed/in-progress credits into three degree requirement categories:
          1. General Education
          2. School of Engineering (math, sciences, ENGR 200)
          3. Major Requirements (program-specific technical courses + electives)

        Required credit totals per category are derived dynamically from the
        schedule stored in the flowchart.Course table.  If no schedule is loaded
        a safe fallback is used.
        """
        from flowchart.models import Course as ScheduleCourse

        # ── Build required-credit totals from the stored schedule ─────────────
        req = {'gen_ed': 0, 'soe': 0, 'major': 0}
        schedule_qs = ScheduleCourse.objects.all()
        if schedule_qs.exists():
            for sc in schedule_qs:
                cat = self._classify_course_code(sc.code)
                req[cat] += sc.credits
        else:
            # Fallback credit splits when no schedule is loaded
            pn = program_name.lower()
            if 'computer science' in pn or (' cs' in pn and 'engineering' not in pn):
                req = {'gen_ed': 25, 'soe': 26, 'major': 76}   # CS 127 cr
            elif 'mechanical engineering' in pn or pn == 'me':
                req = {'gen_ed': 32, 'soe': 32, 'major': 70}   # ME 134 cr
            else:
                req = {'gen_ed': 25, 'soe': 26, 'major': 81}   # CE/SE 132 cr

        # ── Accumulate student transcript credits per category ─────────────────
        totals = {
            'gen_ed':  {'completed': 0.0, 'in_progress': 0.0},
            'soe':     {'completed': 0.0, 'in_progress': 0.0},
            'major':   {'completed': 0.0, 'in_progress': 0.0},
        }

        for course in courses:
            code    = (course.get('course_code') or '').strip().upper()
            credits = float(course.get('credits') or 0)
            status  = course.get('status', '')
            bucket  = self._classify_course_code(code)

            if status == 'completed':
                totals[bucket]['completed'] += credits
            elif status == 'in_progress':
                totals[bucket]['in_progress'] += credits

        def _build(key, label):
            comp     = round(totals[key]['completed'])
            ip       = round(totals[key]['in_progress'])
            required = req[key]
            earned   = comp + ip
            remaining = max(0, required - earned)
            pct = min(100, round((earned / required * 100))) if required else 0
            return {
                'label': label,
                'completed': comp,
                'in_progress': ip,
                'required': required,
                'remaining': remaining,
                'percent': pct,
            }

        return [
            _build('gen_ed', 'General Education'),
            _build('soe',    'School of Engineering'),
            _build('major',  'Major Requirements'),
        ]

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
            # Map Fall/Spring to an absolute semester index for correct year/term math.
            # Spring=0, Fall=1 within each calendar year.
            # abs_index = year*2 + season_idx; adding N terms gives the exact target semester.
            season_to_idx = {'Spring': 0, 'Fall': 1}
            idx_to_season = {0: 'Spring', 1: 'Fall'}

            # Determine number of future terms needed
            if remaining_credits <= term_credit_loads['Summer']:
                future_terms_needed = 1
            else:
                future_terms_needed = int(remaining_credits // 15) + (1 if remaining_credits % 15 else 0)

            if current_term and current_year:
                # Normalise Summer -> Fall for indexing purposes (Summer isn't in Spring/Fall cycle)
                base_term = current_term if current_term in season_to_idx else 'Fall'
                abs_current = current_year * 2 + season_to_idx[base_term]
                abs_target = abs_current + future_terms_needed
                predicted_year = abs_target // 2
                predicted_term = idx_to_season[abs_target % 2]
            else:
                predicted_term = 'Fall'
                predicted_year = datetime.now().year + (future_terms_needed // 2)
        
        return {
            'predicted_graduation': f"{predicted_term} {predicted_year}",
            'on_track': on_track,
            'years_enrolled': round(years_enrolled, 1),
            'future_terms_needed': future_terms_needed
        }


class SmartStudyPlanView(generics.GenericAPIView):
    """
    Generate a smart study plan for the CURRENT/UPCOMING semester based on:
    - Student's completed courses
    - Remaining courses needed for graduation
    - Prerequisites/corequisites
    - Seat availability (only recommend courses actually offered this semester)
    - Priority scoring (semester, year, dependencies)
    """
    permission_classes = [IsAuthenticated]
    
    def _determine_current_semester(self):
        """
        Determine the current or next upcoming semester based on current date.
        Returns tuple: (semester_name, term_code)
        Examples: ("Spring 2026", "2026SP"), ("Fall 2026", "2026FA")
        """
        from datetime import date
        
        today = date.today()
        current_year = today.year
        current_month = today.month
        
        # Semester date ranges (approximate):
        # Spring: January - May (months 1-5)
        # Summer: June - August (months 6-8)
        # Fall: September - December (months 9-12)
        
        if current_month >= 1 and current_month <= 5:
            # Currently in Spring semester
            semester_name = f"Spring {current_year}"
            term_code = f"{current_year}SP"
        elif current_month >= 6 and current_month <= 8:
            # Currently in Summer, show Fall semester
            semester_name = f"Fall {current_year}"
            term_code = f"{current_year}FA"
        else:  # months 9-12
            # Currently in Fall, show next Spring semester
            semester_name = f"Spring {current_year + 1}"
            term_code = f"{current_year + 1}SP"
        
        return semester_name, term_code
    
    def _fetch_available_courses(self, term_code):
        """
        Fetch available course sections from the schedule API.
        Returns a set of course codes that are offered in the specified term.
        """
        from schedule.models import TermConfiguration
        from schedule.views import fetch_schedule_from_aurak
        
        try:
            # Get term configuration
            term_config = TermConfiguration.objects.filter(
                term_code=term_code,
                is_active=True
            ).first()
            
            if not term_config:
                # If term not configured, return empty set (no courses available)
                return set()
            
            # Fetch schedule data from AURAK
            sections = fetch_schedule_from_aurak(term_config.schedule_url, term_code)
            
            # Extract unique course codes (normalize: remove spaces, uppercase)
            available_course_codes = set()
            for section in sections:
                course_code = section.get('course_code', '').strip().upper().replace(' ', '')
                if course_code:
                    available_course_codes.add(course_code)
            
            return available_course_codes
        
        except Exception as e:
            # Log error but don't fail the entire request
            print(f"Warning: Could not fetch available courses for {term_code}: {str(e)}")
            # Return all courses if schedule fetch fails (fallback to old behavior)
            return None  # None means "don't filter by availability"
    
    def post(self, request, *args, **kwargs):
        user = request.user
        
        # Automatically determine current semester (no longer require term parameter)
        semester_name, term_code = self._determine_current_semester()
        
        # Fetch available courses for this semester
        available_courses_this_semester = self._fetch_available_courses(term_code)
        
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
        
        # Add simulated completed courses (from earlier semester plans)
        simulated_completed = request.data.get('simulated_completed_courses', [])
        if simulated_completed and isinstance(simulated_completed, list):
            for course_code in simulated_completed:
                normalized_code = course_code.strip().upper().replace(' ', '')
                completed_courses.add(normalized_code)
        
        # Get course mappings to check which placeholders have been fulfilled
        course_mappings = transcript.course_mappings or {}
        fulfilled_placeholders = set()
        
        # Build a reverse map: placeholder title/id -> mapped course code
        # Also count how many of each placeholder type have been fulfilled
        placeholder_counts = defaultdict(int)
        
        for placeholder_key, mapped_course_code in course_mappings.items():
            # Normalize the mapped course code
            normalized_mapped = mapped_course_code.strip().upper().replace(' ', '')
            # Check if the mapped course is completed or in progress (including simulated)
            if normalized_mapped in completed_courses or normalized_mapped in in_progress_courses:
                fulfilled_placeholders.add(placeholder_key)
                
                # Count placeholder types (e.g., "Free Elective I" -> "Free Elective")
                # Extract base name by removing trailing " I", " II", "-1", "-2", etc.
                base_key = placeholder_key.split('-')[0]  # Remove "-1", "-2" suffixes
                base_key = re.sub(r'\s+I+$', '', base_key)  # Remove " I", " II" suffixes
                placeholder_counts[base_key] += 1
        
        # Also count simulated placeholder courses from earlier semesters
        # If "Free Elective I" or similar courses were recommended in earlier semesters,
        # we need to account for them here
        simulated_placeholders = request.data.get('simulated_placeholders', {})
        if simulated_placeholders and isinstance(simulated_placeholders, dict):
            for placeholder_type, count in simulated_placeholders.items():
                placeholder_counts[placeholder_type] += count
        
        # Track how many of each placeholder type we've seen while iterating
        encountered_placeholders = defaultdict(int)
        
        # Get user's program to determine remaining requirements
        program_name = user.program.name if user.program else ''
        
        # Get all available courses from Course model
        all_courses = Course.objects.all()
        
        # Find courses that are needed (not completed, not in progress)
        recommended_courses = []
        
        for course in all_courses:
            course_code_original = course.code.strip()  # Keep original with spaces for OR detection
            course_code = course_code_original.upper().replace(' ', '')
            course_title = course.title.strip()
            
            # Handle OR courses BEFORE normalization (e.g., "ARAB 101 OR ARAB 110")
            if ' OR ' in course_code_original.upper() or ' or ' in course_code_original.lower():
                # Split by OR and check if any option is completed/in-progress
                or_options = [
                    opt.strip().upper().replace(' ', '') 
                    for opt in course_code_original.upper().split(' OR ')
                ]
                if any(opt in completed_courses or opt in in_progress_courses for opt in or_options):
                    continue  # Skip if any OR option is satisfied
            
            # Skip if course code is empty/blank (placeholder course) and check if it's been fulfilled
            if not course_code or course_code == '':
                # This is a placeholder course (Free Elective, Technical Elective, etc.)
                # Extract base name for counting
                base_title = re.sub(r'\s+I+$', '', course_title)  # Remove " I", " II" suffixes
                
                # Increment counter for this placeholder type
                encountered_placeholders[base_title] += 1
                
                # Check if we've already fulfilled enough of this placeholder type
                fulfilled_count = placeholder_counts.get(base_title, 0)
                if encountered_placeholders[base_title] <= fulfilled_count:
                    continue  # Skip this placeholder, enough have been fulfilled
            
            # Handle "GEN ED" courses (they have code "GEN ED" but different titles)
            # The mapping key is usually "GEN ED", "GEN ED-1", etc.
            elif course_code == 'GENED':
                # Increment counter for GEN ED placeholders
                encountered_placeholders['GEN ED'] += 1
                
                # Count how many GEN ED mappings have been fulfilled
                fulfilled_gen_ed_count = placeholder_counts.get('GEN ED', 0)
                
                # Skip if we've already fulfilled enough GEN ED courses
                if encountered_placeholders['GEN ED'] <= fulfilled_gen_ed_count:
                    continue  # Skip this GEN ED, enough have been fulfilled
            
            # Skip if already completed or in progress (normal courses)
            if course_code and (course_code in completed_courses or course_code in in_progress_courses):
                continue
            
            # Special handling for internship courses
            if course_code in ['CSCI390', 'CSCI391']:
                # CSCI 390: Requires 60 credits completed (after 2nd year)
                if course_code == 'CSCI390':
                    completed_credits = sum(
                        float(c.get('credits', 0)) 
                        for c in courses 
                        if c.get('status') == 'completed'
                    )
                    if completed_credits < 60:
                        continue  # Skip CSCI 390 if less than 60 credits
                
                # CSCI 391: Requires CSCI 390 to be completed (after 3rd year)
                elif course_code == 'CSCI391':
                    if 'CSCI390' not in completed_courses:
                        continue  # Skip CSCI 391 if CSCI 390 not completed
            
            # Check prerequisites (pass total credits for credit-hour requirements)
            # Calculate total completed credits from transcript
            total_completed_credits = sum(
                float(c.get('credits', 0)) 
                for c in courses 
                if c.get('status') == 'completed'
            )
            prerequisites_met = self._check_prerequisites(course, completed_courses, in_progress_courses, total_completed_credits)
            
            if not prerequisites_met:
                continue
            
            # NEW: Check if course is available in current semester
            # Skip if we have availability data and this course is not offered
            if available_courses_this_semester is not None:
                # Special handling for OR courses: check if ANY option is available
                if ' OR ' in course_code_original.upper():
                    or_options = [
                        opt.strip().upper().replace(' ', '') 
                        for opt in course_code_original.upper().split(' OR ')
                    ]
                    # If NONE of the OR options are available, skip this course
                    if not any(opt in available_courses_this_semester for opt in or_options):
                        continue  # Skip - none of the OR options are offered this semester
                # Regular courses (non-OR)
                elif course_code not in available_courses_this_semester:
                    # Also check if it's a placeholder (no code) - placeholders don't need availability check
                    if course_code and course_code != '' and course_code != 'GENED':
                        continue  # Skip this course, not offered this semester
            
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
                    'corequisites': coreq_list,
                    'year': course.year,  # Y1, Y2, Y3, Y4
                    'semester': course.semester,  # S1, S2, S3 (Summer)
                    'course_obj': course  # Keep reference for dependency calculation
                })
        
        # Determine if the current semester is Summer
        is_summer = 'summer' in semester_name.lower()
        
        # Apply smart prioritization
        prioritized_courses = self._prioritize_courses(
            recommended_courses, 
            completed_courses, 
            in_progress_courses,
            all_courses,
            is_summer=is_summer,
            credit_limit=18
        )
        
        # Remove course_obj from response (used only for sorting)
        for course in prioritized_courses:
            course.pop('course_obj', None)
        
        return Response({
            'term': semester_name,  # e.g., "Spring 2026"
            'term_code': term_code,  # e.g., "2026SP"
            'recommended_courses': prioritized_courses,
            'completed_count': len(completed_courses),
            'in_progress_count': len(in_progress_courses),
            'availability_checked': available_courses_this_semester is not None,
            'available_courses_count': len(available_courses_this_semester) if available_courses_this_semester else 0
        })
    
    def _check_prerequisites(self, course, completed_courses, in_progress_courses, total_completed_credits=0):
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
                        # Check if this is a credit-hour requirement
                        group_credit_req_met = True
                        
                        # All items in this group must be satisfied
                        for item in group:
                            if isinstance(item, str):
                                # Check for credit-hour requirement pattern: "Completion of X Credit Hours"
                                credit_match = re.search(r'completion of (\d+) credit hours', item.lower())
                                if credit_match:
                                    required_credits = int(credit_match.group(1))
                                    if total_completed_credits < required_credits:
                                        group_credit_req_met = False
                                        break
                                else:
                                    # Regular course code
                                    # Allow both completed AND in_progress courses to satisfy prerequisites
                                    normalized_code = item.strip().upper().replace(' ', '')
                                    if normalized_code not in completed_courses and normalized_code not in in_progress_courses:
                                        group_credit_req_met = False
                                        break
                        
                        if group_credit_req_met:
                            group_satisfied = True
                            break
                    
                    if not group_satisfied:
                        return False
                else:
                    # Simple list: ["CSCI 112", "MATH 114"] - all required
                    for prereq_code in prereq_logic:
                        if isinstance(prereq_code, str):
                            # Check for credit-hour requirement
                            credit_match = re.search(r'completion of (\d+) credit hours', prereq_code.lower())
                            if credit_match:
                                required_credits = int(credit_match.group(1))
                                if total_completed_credits < required_credits:
                                    return False
                            else:
                                # Regular course code
                                # Allow both completed AND in_progress courses to satisfy prerequisites
                                normalized_code = prereq_code.strip().upper().replace(' ', '')
                                if normalized_code not in completed_courses and normalized_code not in in_progress_courses:
                                    return False
        
        return True
    
    def _prioritize_courses(self, recommended_courses, completed_courses, in_progress_courses, all_courses, is_summer=False, credit_limit=18):
        """
        Intelligently prioritize recommended courses based on:
        - Semester/Year from schedule (earlier semesters first)
        - Summer: prioritize internships
        - Number of downstream courses each course unlocks
        - Credit limit (default 18 credits per semester)
        """
        from datetime import datetime
        
        # Special logic for summer semester
        if is_summer:
            # Filter out placeholder courses (Free Elective, Technical Elective, GEN ED)
            # Summer should only include specific courses like internships
            internship_courses = []
            other_specific_courses = []
            
            for course in recommended_courses:
                course_code = course['code'].strip().upper().replace(' ', '')
                course_title = course['title'].lower()
                
                # Skip placeholder courses (empty code, GEN ED, electives)
                is_placeholder = (
                    not course_code or 
                    course_code == '' or 
                    course_code == 'GENED' or
                    'free elective' in course_title or
                    'technical elective' in course_title
                )
                
                if is_placeholder:
                    continue  # Skip placeholders for summer
                
                # Categorize internships vs other courses
                if 'CSCI390' in course_code or 'CSCI391' in course_code or 'internship' in course_title:
                    internship_courses.append(course)
                else:
                    other_specific_courses.append(course)
            
            # For summer, prioritize internships
            prioritized = internship_courses + other_specific_courses
            
            # If no courses are available for summer, return empty list
            if not prioritized:
                return []
            
            # Apply summer credit limit (typically 6-9 credits)
            summer_credit_limit = 9
            total_credits = 0
            summer_plan = []
            
            for course in prioritized:
                if total_credits + course['credits'] <= summer_credit_limit:
                    summer_plan.append(course)
                    total_credits += course['credits']
            
            return summer_plan
        
        # For Fall/Spring semesters: apply sophisticated prioritization
        
        # Step 1: Calculate priority score for each course
        for course in recommended_courses:
            score = 0
            
            # Factor 1: Year/Semester from schedule (earlier = higher priority)
            year_map = {'Y1': 400, 'Y2': 300, 'Y3': 200, 'Y4': 100}
            semester_map = {'S1': 30, 'S2': 20, 'S3': 10}  # S3 = Summer (lowest priority)
            
            year = course.get('year', '')
            semester = course.get('semester', '')
            
            score += year_map.get(year, 0)
            score += semester_map.get(semester, 0)
            
            # Factor 2: Course level (extract from code, e.g., CSCI 112 = 100-level = 10 points)
            course_code = course['code'].strip()
            level_match = re.search(r'(\d{3})', course_code)
            if level_match:
                level = int(level_match.group(1))
                # Lower level courses = higher priority
                if level < 200:
                    score += 50
                elif level < 300:
                    score += 40
                elif level < 400:
                    score += 30
                else:
                    score += 20
            
            # Factor 3: Count how many courses this unlocks (prerequisite chain length)
            unlocked_count = self._count_unlocked_courses(
                course['course_obj'], 
                all_courses, 
                completed_courses, 
                in_progress_courses
            )
            score += unlocked_count * 5  # Each unlocked course adds 5 points
            
            course['priority_score'] = score
        
        # Step 2: Sort by priority score (highest first)
        recommended_courses.sort(key=lambda x: x.get('priority_score', 0), reverse=True)
        
        # Step 3: Apply credit limit intelligently with corequisite handling
        total_credits = 0
        final_plan = []
        included_codes = set()  # Track courses already included
        
        for course in recommended_courses:
            course_code = course['code'].strip().upper().replace(' ', '')
            credits = course['credits']
            
            # Skip if already included
            if course_code in included_codes:
                continue
            
            # Check if this course has corequisites
            corequisites = course.get('corequisites', [])
            
            if corequisites:
                # Find corequisite courses that need to be included
                coreq_courses = []
                coreq_credits = 0
                missing_corequisites = []  # Track corequisites that are required but not available
                
                for coreq_code in corequisites:
                    # Normalize corequisite code
                    coreq_normalized = coreq_code.strip().upper().replace(' ', '')
                    
                    # Check if corequisite is already completed or in progress
                    if coreq_normalized in completed_courses or coreq_normalized in in_progress_courses:
                        # Corequisite already satisfied, no need to bundle
                        continue
                    
                    # Skip if corequisite is already included in plan
                    if coreq_normalized in included_codes:
                        continue
                    
                    # Find the corequisite course in recommended_courses
                    coreq_course = next(
                        (c for c in recommended_courses if c['code'].strip().upper().replace(' ', '') == coreq_normalized),
                        None
                    )
                    
                    if coreq_course:
                        # Corequisite is available to bundle
                        coreq_courses.append(coreq_course)
                        coreq_credits += coreq_course['credits']
                    else:
                        # Corequisite is required but not available (not completed, not in recommended list)
                        # This means we CANNOT recommend this course
                        missing_corequisites.append(coreq_code)
                
                # If there are missing corequisites, skip this course entirely
                if missing_corequisites:
                    # Cannot recommend this course without its required corequisites
                    continue
                
                # Calculate total credits needed (course + all corequisites)
                total_needed = credits + coreq_credits
                
                # Check if course + corequisites fit within credit limit
                if total_credits + total_needed <= credit_limit:
                    # Add main course
                    final_plan.append(course)
                    included_codes.add(course_code)
                    total_credits += credits
                    
                    # Add all corequisites
                    for coreq_course in coreq_courses:
                        final_plan.append(coreq_course)
                        coreq_code_norm = coreq_course['code'].strip().upper().replace(' ', '')
                        included_codes.add(coreq_code_norm)
                        total_credits += coreq_course['credits']
                # else: skip this course entirely if corequisites don't fit
            else:
                # No corequisites, simple credit check
                if total_credits + credits <= credit_limit:
                    final_plan.append(course)
                    included_codes.add(course_code)
                    total_credits += credits
                elif len(final_plan) == 0:
                    # If it's the first course and exceeds limit, still include it
                    final_plan.append(course)
                    included_codes.add(course_code)
                    total_credits += credits
        
        return final_plan
    
    def _count_unlocked_courses(self, course, all_courses, completed_courses, in_progress_courses):
        """
        Count how many courses would become available if this course is completed.
        This helps prioritize courses that unlock more future courses.
        """
        unlocked_count = 0
        course_code = course.code.strip().upper().replace(' ', '')
        
        # Simulate completing this course
        simulated_completed = completed_courses | {course_code}
        
        for other_course in all_courses:
            other_code = other_course.code.strip().upper().replace(' ', '')
            
            # Skip if already completed, in progress, or the same course
            if other_code in completed_courses or other_code in in_progress_courses or other_code == course_code:
                continue
            
            # Check if prerequisites would be met with this course completed
            # Note: For dependency calculation, pass 0 for credits since we're only checking course-to-course unlocking
            # Credit-hour requirements are checked in the main recommendation logic
            prereqs_met_now = self._check_prerequisites(other_course, completed_courses, in_progress_courses, 0)
            prereqs_met_after = self._check_prerequisites(other_course, simulated_completed, in_progress_courses, 0)
            
            # If prerequisites are not met now but would be met after, this course unlocks it
            if not prereqs_met_now and prereqs_met_after:
                unlocked_count += 1
        
        return unlocked_count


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
        if getattr(target_user, "program", None):
            major_code = target_user.program.code  # e.g. "CS"
        else:
            # Fallback: infer major from the transcript's program_name field
            # (covers advisors who uploaded a transcript for a student without
            #  a registered account / program set on their User record)
            major_code = None
            try:
                transcript_obj = Transcript.objects.get(user=target_user)
                pn = (transcript_obj.program_name or "").lower()
                if "computer engineering" in pn or pn == "ce":
                    major_code = "CE"
                elif "computer science" in pn or pn == "cs":
                    major_code = "CS"
                elif "software engineering" in pn or pn == "se":
                    major_code = "SE"
                elif "mechanical engineering" in pn or pn == "me":
                    major_code = "ME"
            except Transcript.DoesNotExist:
                pass

            if not major_code:
                return Response(
                    {"error": "No program assigned to this student.", "categories": []},
                    status=status.HTTP_200_OK,  # graceful – frontend shows empty state
                )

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

        # ── Build earned-credits lookups from transcript ──────────────────────
        # earned_lookup   : { norm_code: credits }          – code-only index
        # composite_lookup: { (norm_code, norm_title): credits } – code+title index
        earned_lookup = {}
        composite_lookup = {}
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
            nc = self._norm(code)
            title = (row.get("course_title") or row.get("title") or "").strip()
            nt = self._norm(title)
            earned_lookup[nc] = cr           # last entry wins on dup code
            if nt:
                composite_lookup[(nc, nt)] = cr

        # ── Helpers ───────────────────────────────────────────────────────────
        def parse_course_list(lst):
            """Parse a list of course entries into two sets.

            Plain entry  ``"CSCI112"``        → added to *code_only* set.
            Composite    ``"CSCI112|Title"``   → added to *composite* set as
                         ``(norm_code, norm_title)`` tuple.

            During matching, composite entries are checked first (more
            specific); plain-code entries match any title.
            """
            code_only = set()
            composite = set()
            for entry in lst:
                if not isinstance(entry, str):
                    continue
                if "|" in entry:
                    code_part, title_part = entry.split("|", 1)
                    composite.add((
                        self._norm(code_part.strip()),
                        self._norm(title_part.strip()),
                    ))
                else:
                    code_only.add(self._norm(entry))
            return code_only, composite

        def collect_earned(code_only, composite_set):
            """Return total credits earned for the given course sets.

            Composite matches are evaluated first so that a ``CODE|Title``
            entry claims that specific course before a plain-code entry
            in another category can grab it by code alone.
            ``assigned`` is updated in-place.
            """
            total = 0.0
            # 1. Composite (code + title) matches
            for (nc, nt), cr in composite_lookup.items():
                if nc not in assigned and (nc, nt) in composite_set:
                    total += cr
                    assigned.add(nc)
            # 2. Code-only matches
            for nc, cr in earned_lookup.items():
                if nc not in assigned and nc in code_only:
                    total += cr
                    assigned.add(nc)
            return total

        # Keep norm_list as a thin wrapper for places that need only a code set
        def norm_list(lst):
            return {self._norm(c) for c in lst if isinstance(c, str) and "|" not in c}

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
                code_only, composite = parse_course_list(cat.get("courses", []))
                cat_earned[i] = collect_earned(code_only, composite)

            elif cat_type == "school_req":
                code_only, composite = parse_course_list(cat.get("courses", []))
                cat_earned[i] = collect_earned(code_only, composite)

            elif cat_type == "major_core":
                core_code, core_comp = parse_course_list(cat.get("courses", []))
                tech_code, tech_comp = parse_course_list(cat.get("tech_elective_pool", []))
                tech_cap = float(cat.get("tech_elective_cap", 0))

                core_earned = collect_earned(core_code, core_comp)
                tech_earned = collect_earned(tech_code, tech_comp)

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
