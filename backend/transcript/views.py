"""
Transcript API Views

Endpoints:
- POST /api/transcript/upload/ - Upload CSV transcript
- GET /api/transcript/ - Get user's transcript with all courses
- GET /api/transcript/stats/ - Get transcript statistics
- DELETE /api/transcript/ - Delete transcript
"""

import io
import secrets
import pandas as pd
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.db import transaction

from .models import Transcript, CourseRecord
from flowchart.models import Course
from .serializers import (
    TranscriptSerializer,
    TranscriptUploadSerializer,
)
from utils.parse_csv_transcript import load_transcript_csv_with_meta


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upload_transcript(request):
    """
    Upload and parse CSV transcript.
    
    For Advisors: Extracts student_id from transcript and associates it with that student.
    For Students: Associates with logged-in user.
    
    Deletes existing transcript and creates new one with cleaned data.
    Applies academic rules from Streamlit logic:
    - Remove E* courses (not counted toward major)
    - Remove ** (retaken attempts)
    - Mark IP grades as in_progress
    - Keep only completed & graded courses
    - Keep latest valid attempt per course
    """
    
    serializer = TranscriptUploadSerializer(data=request.data)
    if not serializer.is_valid():
        print("Serializer validation failed:", serializer.errors)
        return Response(
            {'error': 'Invalid file upload', 'details': serializer.errors},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    csv_file = serializer.validated_data['file']
    user_type = getattr(request.user, 'user_type', 'student')
    
    try:
        # Parse CSV
        print(f"Parsing CSV file: {csv_file.name}")
        
        # PRE-PROCESS: Handle Dropped and Registered Online BEFORE parsing
        csv_data = csv_file.read()
        raw_csv = pd.read_csv(io.BytesIO(csv_data), header=None, dtype=str)
        
        # Find and mark rows to drop
        rows_to_drop = []
        for i in range(len(raw_csv)):
            # Check all columns for "Dropped" or "Registered Online"
            row_text = " ".join(str(v) for v in raw_csv.iloc[i].values if pd.notna(v)).strip()
            
            if row_text.upper() == "DROPPED":
                # Mark this annotation row and the previous course row for deletion
                rows_to_drop.append(i)
                if i > 0:
                    rows_to_drop.append(i - 1)
            elif row_text.upper() in ["REGISTERED ONLINE", "REGISTERED"]:
                # Only mark the annotation row for deletion (keep the course)
                rows_to_drop.append(i)
        
        # Remove the marked rows
        if rows_to_drop:
            raw_csv = raw_csv.drop(rows_to_drop).reset_index(drop=True)
        
        # Convert back to CSV bytes
        csv_buffer = io.BytesIO()
        raw_csv.to_csv(csv_buffer, index=False, header=False)
        csv_buffer.seek(0)
        
        # Now parse with the cleaned CSV
        raw_df, meta = load_transcript_csv_with_meta(csv_buffer)
        print(f"Parsed {len(raw_df)} rows, metadata: {meta}")
        print(f"[DEBUG] semester_gpas in meta: {meta.get('semester_gpas', 'NOT FOUND')}")
        
        # Apply cleaning rules (from Streamlit)
        clean_df = _clean_transcript_df(raw_df)
        print(f"After cleaning: {len(clean_df)} rows")
        
        if clean_df.empty:
            return Response(
                {'error': 'No valid courses found after applying academic rules.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Determine target user for transcript
        target_user = request.user
        student_id_from_transcript = meta.get('student_id', '')
        
        if user_type == 'advisor':
            # Advisor is uploading for a student
            if not student_id_from_transcript:
                return Response(
                    {'error': 'Student ID not found in transcript. Please ensure the transcript contains the student ID.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Find or create student user
            from accounts.models import User
            try:
                target_user = User.objects.get(student_id=student_id_from_transcript)
                print(f"Found existing student: {target_user.email}")
            except User.DoesNotExist:
                # Create a placeholder student user
                # Email format: studentid@students.aurak.ac.ae
                placeholder_email =f"{student_id_from_transcript}@students.aurak.ac.ae"
                target_user = User.objects.create_user(
                    username=placeholder_email,
                    email=placeholder_email,
                    student_id=student_id_from_transcript,
                    first_name=meta.get('name', '').split()[0] if meta.get('name') else student_id_from_transcript,
                    last_name=' '.join(meta.get('name', '').split()[1:]) if meta.get('name') and len(meta.get('name', '').split()) > 1 else '',
                    password=secrets.token_urlsafe(20),
                    is_active=False,  # Placeholder account, not activated
                )
                print(f"Created placeholder student: {placeholder_email}")
        
        # Create/update transcript in database
        with transaction.atomic():
            # Delete existing transcript if exists
            Transcript.objects.filter(user=target_user).delete()
            
            # Create new transcript
            transcript = Transcript.objects.create(
                user=target_user,
                student_name=meta.get('name', ''),
                school=meta.get('school', ''),
                program_name=meta.get('program', ''),
                admitted_term=meta.get('admitted', ''),
                level_standing=meta.get('level_standing', ''),
                nationality=meta.get('nationality', ''),
                filename=csv_file.name,
                semester_gpas=meta.get('semester_gpas', {}),
            )
            print(f"\n{'='*60}")
            print(f"[UPLOAD DEBUG] Transcript saved successfully")
            print(f"[UPLOAD DEBUG] Transcript ID: {transcript.id}")
            print(f"[UPLOAD DEBUG] User: {transcript.user.student_id}")
            print(f"[UPLOAD DEBUG] semester_gpas from meta: {meta.get('semester_gpas', {})}")
            print(f"[UPLOAD DEBUG] semester_gpas saved to DB: {transcript.semester_gpas}")
            print(f"[UPLOAD DEBUG] semester_gpas type: {type(transcript.semester_gpas)}")
            if transcript.semester_gpas:
                for key, val in transcript.semester_gpas.items():
                    print(f"[UPLOAD DEBUG]   '{key}': {val}")
            else:
                print(f"[UPLOAD DEBUG] WARNING: semester_gpas is EMPTY!")
            print(f"{'='*60}\n")
            
            # Create course records
            course_records = []
            for _, row in clean_df.iterrows():
                # Convert pandas NaN to None for Django DecimalField
                credits = row.get('credits')
                credits = None if pd.isna(credits) else credits
                
                quality_points = row.get('quality_points')
                quality_points = None if pd.isna(quality_points) else quality_points
                
                course_records.append(
                    CourseRecord(
                        transcript=transcript,
                        course_code=row.get('course_code', ''),
                        course_title=row.get('course_title', ''),
                        credits=credits,
                        grade=row.get('grade', ''),
                        quality_points=quality_points,
                        status=row.get('status', 'completed'),
                        term=row.get('term', ''),
                        r_flag=row.get('r_flag', ''),
                    )
                )
            
            CourseRecord.objects.bulk_create(course_records)
            
            # Automatically generate and save JSON for other tabs
            transcript.course_json = transcript.generate_course_json()
            transcript.save()
        
        # Return created transcript
        response_serializer = TranscriptSerializer(transcript)
        response_data = {
            'message': 'Transcript uploaded successfully',
            'data': response_serializer.data,
            'student_id': target_user.student_id,
            'student_name': meta.get('name', ''),
            'rules_applied': [
                'Removed E* courses (not counted toward major)',
                'Removed ** retaken attempts',
                'Removed Dropped courses',
                'Removed NP (No Pass) grades',
                'Removed W (Withdrawn) grades',
                'Registered Online courses marked as in_progress',
                'IP grades marked as in_progress',
                'S (Satisfactory) grades marked as completed',
                'Only completed & graded courses retained',
                'Latest valid attempt per course kept',
            ],
        }
        
        return Response(response_data, status=status.HTTP_201_CREATED)
    
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print("Upload error:", error_details)
        return Response(
            {'error': f'Failed to parse transcript: {str(e)}', 'details': str(type(e).__name__)},
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_transcript(request):
    """
    Get user's transcript with all course records.
    For advisors: use student_id query param to get specific student's transcript.
    For students: get their own transcript.
    """
    
    user_type = getattr(request.user, 'user_type', 'student')
    student_id = request.query_params.get('student_id')
    
    try:
        if user_type == 'advisor' and student_id:
            # Advisor requesting student's transcript
            from accounts.models import User
            student_user = User.objects.get(student_id=student_id)
            transcript = Transcript.objects.prefetch_related('courses').get(user=student_user)
        else:
            # Student requesting their own transcript
            transcript = Transcript.objects.prefetch_related('courses').get(user=request.user)
        
        serializer = TranscriptSerializer(transcript)
        return Response(serializer.data)
    
    except Transcript.DoesNotExist:
        return Response(
            {'error': 'No transcript found. Please upload your transcript first.'},
            status=status.HTTP_404_NOT_FOUND
        )
    except User.DoesNotExist:
        return Response(
            {'error': f'Student with ID {student_id} not found.'},
            status=status.HTTP_404_NOT_FOUND
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_transcript_stats(request):
    """
    Get transcript statistics only (for dashboard cards).
    Uses deduplicated stats from course_json.
    For advisors: use student_id query param.
    """
    
    user_type = getattr(request.user, 'user_type', 'student')
    student_id = request.query_params.get('student_id')
    
    try:
        if user_type == 'advisor' and student_id:
            from accounts.models import User
            student_user = User.objects.get(student_id=student_id)
            transcript = Transcript.objects.get(user=student_user)
        else:
            transcript = Transcript.objects.get(user=request.user)
        
        # Use stats from course_json (already deduplicated)
        if transcript.course_json and isinstance(transcript.course_json, dict) and 'stats' in transcript.course_json:
            stats = transcript.course_json['stats']
        else:
            # Fallback: calculate fresh (shouldn't happen in normal flow)
            stats = transcript.get_stats()
        
        return Response(stats)
    
    except Transcript.DoesNotExist:
        return Response(
            {
                'completed': 0,
                'in_progress': 0,
                'pending': 0,
                'credits_earned': 0,
            }
        )
    except User.DoesNotExist:
        return Response(
            {
                'completed': 0,
                'in_progress': 0,
                'pending': 0,
                'credits_earned': 0,
            }
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_transcript_json(request):
    """
    Get transcript as JSON representation for other tabs to use.
    For advisors: use student_id query param.
    
    Returns the course_json field which contains structured data
    for Course Flow, Graduation Timeline, and other features.
    """
    
    user_type = getattr(request.user, 'user_type', 'student')
    student_id = request.query_params.get('student_id')
    
    try:
        if user_type == 'advisor' and student_id:
            from accounts.models import User
            student_user = User.objects.get(student_id=student_id)
            transcript = Transcript.objects.get(user=student_user)
        else:
            transcript = Transcript.objects.get(user=request.user)
        
        # Regenerate JSON if not exists or if requested
        if not transcript.course_json or request.query_params.get('refresh') == 'true':
            transcript.course_json = transcript.generate_course_json()
            transcript.save()
        
        return Response(transcript.course_json)
    
    except Transcript.DoesNotExist:
        return Response(
            {'error': 'No transcript found. Please upload your transcript first.'},
            status=status.HTTP_404_NOT_FOUND
        )
    except User.DoesNotExist:
        return Response(
            {'error': f'Student with ID {student_id} not found.'},
            status=status.HTTP_404_NOT_FOUND
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_gpa_calculator_data(request):
    """
    Get GPA calculator data from transcript.
    For advisors: use student_id query param.
    
    Returns:
    - current_cgpa: Calculated from completed courses with letter grades
    - earned_credits: Total credits from completed courses
    - in_progress_courses: List of in-progress courses with details
    """
    
    user_type = getattr(request.user, 'user_type', 'student')
    student_id = request.query_params.get('student_id')
    
    try:
        if user_type == 'advisor' and student_id:
            from accounts.models import User
            student_user = User.objects.get(student_id=student_id)
            transcript = Transcript.objects.get(user=student_user)
        else:
            transcript = Transcript.objects.get(user=request.user)
        
        # Get or regenerate course JSON
        if not transcript.course_json:
            transcript.course_json = transcript.generate_course_json()
            transcript.save()
        
        course_json = transcript.course_json
        rows = course_json.get('rows', [])
        
        # Grade point mapping (same as frontend)
        GRADE_POINTS = {
            'A': 4.0, 'A-': 3.7,
            'B+': 3.3, 'B': 3.0, 'B-': 2.7,
            'C+': 2.3, 'C': 2.0, 'C-': 1.7,
            'D+': 1.3, 'D': 1.0,
            'F': 0.0
        }
        
        # Helper to compare terms (e.g., SPRING 2026 > FALL 2024)
        def term_sort_key(term):
            if not term or not isinstance(term, str):
                return (0, 0)
            term = term.upper()
            parts = term.split()
            if len(parts) != 2:
                return (0, 0)
            sem, year_str = parts
            try:
                year = int(year_str)
            except ValueError:
                return (0, 0)
            sem_order = {"WINTER": 0, "SPRING": 1, "SUMMER": 2, "FALL": 3}
            return (year, sem_order.get(sem, 0))
        
        # Group by course code, keep only latest entry by term
        course_latest = {}
        for row in rows:
            code = row.get('course_code')
            term = row.get('term')
            if code is None:
                continue
            if code not in course_latest:
                course_latest[code] = row
            else:
                prev = course_latest[code]
                prev_term = prev.get('term')
                if term_sort_key(term) > term_sort_key(prev_term):
                    course_latest[code] = row
        
        # Calculate GPA and extract in-progress courses
        total_quality_points = 0.0
        total_credits = 0.0
        gpa_credits = 0.0
        in_progress_courses = []
        
        for row in course_latest.values():
            status_val = str(row.get('status', '')).lower()
            code = row.get('course_code')
            credits = row.get('credits')
            grade = row.get('grade')
            
            # Handle in-progress courses
            if status_val == 'in_progress':
                # Fetch credits from Course table only (transcript doesn't have credits for in-progress)
                clean_credits = 3.0  # Default fallback
                
                try:
                    course_obj = Course.objects.filter(code=code).first()
                    if course_obj:
                        clean_credits = course_obj.credits
                except Exception:
                    pass  # Use default 3.0 if lookup fails
                
                in_progress_courses.append({
                    'course_code': code,
                    'course_title': str(row.get('course_title', '')),
                    'credits': clean_credits
                })
                continue
            
            # Skip if not completed or invalid credits
            if status_val != 'completed' or credits is None:
                continue
            
            try:
                credits_val = float(credits)
            except (ValueError, TypeError):
                continue

            # Count all completed credits as earned credits
            # (including transfer/satisfactory/non-GPA grades).
            total_credits += credits_val
            
            # Handle S/U grades (pass/fail - don't count in GPA but add to credits)
            if grade in ['S', 'U']:
                continue
            
            # Only count letter grades in GPA
            if grade not in GRADE_POINTS:
                continue
            
            # Calculate quality points
            qp = row.get('quality_points')
            if qp is None:
                qp = credits_val * GRADE_POINTS[grade]
            else:
                try:
                    qp = float(qp)
                except (ValueError, TypeError):
                    qp = credits_val * GRADE_POINTS[grade]
            
            total_quality_points += qp
            gpa_credits += credits_val
        
        # Calculate CGPA
        current_cgpa = round(total_quality_points / gpa_credits, 4) if gpa_credits > 0 else 0.0
        
        return Response({
            'current_cgpa': current_cgpa,
            'earned_credits': total_credits,
            'in_progress_courses': in_progress_courses
        })
    
    except (Transcript.DoesNotExist, User.DoesNotExist):
        return Response({
            'current_cgpa': 0.0,
            'earned_credits': 0.0,
            'in_progress_courses': []
        })


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_transcript(request):
    """
    Delete user's transcript and all course records.
    
    For Advisors: Can delete student's transcript using ?student_id= parameter.
      - Also deletes any ghost transcript on the advisor's own account (legacy cleanup).
      - If the student is a placeholder (is_active=False, created during upload),
        also deletes the User so their email/student_id is freed for future registration.
    For Students: Deletes own transcript.
    """
    from accounts.models import User as AccountUser

    # Check if advisor is trying to delete student's transcript
    student_id_param = request.query_params.get('student_id')
    is_advisor_delete = (
        student_id_param
        and hasattr(request.user, 'user_type')
        and request.user.user_type == 'advisor'
    )

    if is_advisor_delete:
        try:
            target_user = AccountUser.objects.get(student_id=student_id_param)
        except AccountUser.DoesNotExist:
            return Response(
                {'error': f'Student with ID {student_id_param} not found'},
                status=status.HTTP_404_NOT_FOUND
            )
    else:
        # Student deleting own transcript or no student_id provided
        target_user = request.user

    try:
        transcript = Transcript.objects.get(user=target_user)
        is_placeholder = not target_user.is_active
        transcript.delete()

        # --- Advisor-specific cleanup ---
        if is_advisor_delete:
            # 1. Remove any ghost/legacy transcript on the advisor's own account
            #    (created by old get_or_create code before the fix).
            Transcript.objects.filter(user=request.user).delete()

            # 2. If the student was a placeholder (uploaded, never registered),
            #    delete the User so their email/student_id is free for self-registration.
            if is_placeholder:
                target_user.delete()

        return Response(
            {'message': 'Transcript deleted successfully'},
            status=status.HTTP_200_OK
        )

    except Transcript.DoesNotExist:
        # Even if transcript is missing, still clean up advisor ghost + placeholder user
        if is_advisor_delete:
            Transcript.objects.filter(user=request.user).delete()
            try:
                orphan = AccountUser.objects.get(student_id=student_id_param)
                if not orphan.is_active:
                    orphan.delete()
            except AccountUser.DoesNotExist:
                pass
        return Response(
            {'error': 'No transcript found'},
            status=status.HTTP_404_NOT_FOUND
        )


# -------------------------------------------------
# Helper: Cleaning Logic (from Streamlit)
# -------------------------------------------------

def _clean_transcript_df(df: pd.DataFrame) -> pd.DataFrame:
    """
    Apply academic rules to clean transcript data.
    
    Same logic as Streamlit clean_transcript_df function (v2 - updated).
    """
    df = df.copy()
    df.reset_index(drop=True, inplace=True)
    
    # Normalize text for detection
    df['_row_text'] = df.apply(
        lambda r: ' '.join(str(v) for v in r.values).upper(),
        axis=1
    )
    
    # ❌ Remove E* (not counted toward major)
    df = df[~df['_row_text'].str.contains('E\\*', na=False, regex=True)]
    
    # ❌ Remove ** (retaken attempts)
    df = df[~df['_row_text'].str.contains('\\*\\*', na=False, regex=True)]
    
    # -------------------------------------------------
    # ✅ Normalize grade column and remove invalid grades
    # -------------------------------------------------
    if 'grade' in df.columns:
        # Normalize grades to uppercase and clean
        df['grade'] = df['grade'].astype(str).str.strip().str.upper()
        
        # Replace NAN and NONE strings with empty string
        df.loc[df['grade'] == 'NAN', 'grade'] = ''
        df.loc[df['grade'] == 'NONE', 'grade'] = ''
        
        # ❌ Remove W (Withdrawn) grades - withdrawn courses don't count toward anything
        df = df[df['grade'] != 'W'].copy()  # .copy() prevents pandas CoW SettingWithCopyWarning
        
        # ⚠️ NP (No Pass) = treat as 'failed' instead of removing
        # NP is a legacy P/F grade meaning the student attempted but did not pass.
        # Removing it entirely would erase the attempt; keeping it as 'failed'
        # lets the system know the course was taken but not completed.
        np_mask = df['grade'].str.strip().str.upper() == 'NP'
        df.loc[np_mask, 'status'] = 'failed'
        
        # Reset index after filtering
        df = df.reset_index(drop=True)
    
    # -------------------------------------------------
    # ✅ Mark IP grade courses as in_progress
    # -------------------------------------------------
    if 'grade' in df.columns:
        mask = df['grade'].str.upper() == 'IP'
        df.loc[mask, 'status'] = 'in_progress'
        
        # Also mark S (Satisfactory) grades as completed
        mask_s = df['grade'].str.upper() == 'S'
        df.loc[mask_s, 'status'] = 'completed'
    
    # -------------------------------------------------
    # ✅ Keep only valid courses
    # -------------------------------------------------
    if 'grade' in df.columns and 'status' in df.columns:
        # Valid courses are:
        # 1. Completed courses with valid grades (A, B, C, D, F, S, P, etc.)
        # 2. In-progress courses with IP grade or empty grade (Registered Online)
        # BUT never NP or W grades
        
        mask_valid = (
            # Has a valid grade and completed status (not W)
            ((df['status'] == 'completed') & 
             (df['grade'].str.strip() != '') & 
             (~df['grade'].isin(['W']))) |
            # OR is in_progress with IP or empty grade (not W)
            ((df['status'] == 'in_progress') & 
             (~df['grade'].isin(['W']))) |
            # OR is failed (NP = No Pass legacy grade - attempted but not completed)
            (df['status'] == 'failed')
        )
        df = df[mask_valid]
    
    # -------------------------------------------------
    # ✅ Keep latest valid attempt per course
    # -------------------------------------------------
    if 'semester' in df.columns and 'course_code' in df.columns:
        df = (
            df.sort_values('semester')
              .groupby('course_code', as_index=False)
              .tail(1)
        )
    
    # -------------------------------------------------
    # ✅ ABSOLUTE FINAL CLEANUP: Remove only W grades (bulletproof)
    # NP grades are kept as 'failed' - do NOT remove them here
    # -------------------------------------------------
    if 'grade' in df.columns:
        # Normalize and clean thoroughly
        df['grade'] = df['grade'].astype(str).str.strip().str.upper()
        
        # Remove W (Withdrawn) only - NP is intentionally kept as 'failed'
        df = df[df['grade'] != 'W']
        df = df[~df['grade'].str.match('^W$', na=False)]
        
        df.reset_index(drop=True, inplace=True)
    
    df.drop(columns=['_row_text'], inplace=True)
    df.reset_index(drop=True, inplace=True)
    
    return df
