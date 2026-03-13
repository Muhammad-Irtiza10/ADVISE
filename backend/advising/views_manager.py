"""
Manager (Admin Dashboard) API Views
------------------------------------
All endpoints are protected by IsManagerPermission and require:
  - A valid JWT access token
  - user.user_type == 'manager'  OR  user.is_staff == True

Endpoints match the 5-tab Admin Dashboard described in listFeatures.txt:
  Tab 1  — /manager/overview/           (GET)
  Tab 2  — /manager/meeting-notes/      (GET)
  Tab 3  — /manager/reports/summary/    (GET)
           /manager/reports/semester/   (GET)
           /manager/reports/student/    (GET)
           /manager/reports/advisor/    (GET)
  Tab 4  — /manager/public-holidays/    (GET | POST)
           /manager/public-holidays/<id>/ (DELETE)
  Tab 5  — /manager/appointments/       (GET)
  Misc   — /manager/advisors/           (GET - for dropdowns)
           /manager/students/           (GET - for dropdowns)
"""

import datetime
from django.db.models import Count, Avg
from django.db.models.functions import TruncMonth, TruncYear
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, BasePermission
from rest_framework.response import Response

from .models import (
    Advisor, Appointment, AdvisorLeave, PublicHoliday
)
from accounts.models import User


# ─────────────────────────────────────────────────────────────────────────────
# Custom Permission
# ─────────────────────────────────────────────────────────────────────────────

class IsManagerPermission(BasePermission):
    """Allow access only to users with user_type='manager' or Django staff flag."""
    message = "You do not have permission to access the Manager dashboard."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.user_type == 'manager' or request.user.is_staff)
        )


# ─────────────────────────────────────────────────────────────────────────────
# Tab 1 — Dashboard Overview
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_overview(request):
    """
    Returns:
      - stats: session counts, active advisors, completion rate, top performers
      - active_leaves: advisors on leave today
      - feedback_summary: avg ratings per advisor
      - feedback_details: individual feedback rows
    """
    today = datetime.date.today()

    # ── Active leaves ──────────────────────────────────────────────────────
    active_leaves_qs = AdvisorLeave.objects.filter(
        start_date__lte=today,
        end_date__gte=today,
        status='approved'
    ).select_related('advisor__user', 'substitute_advisor__user')

    active_leaves = []
    for leave in active_leaves_qs:
        sub = leave.substitute_advisor
        active_leaves.append({
            'advisor_name': leave.advisor.user.get_full_name(),
            'start_date': str(leave.start_date),
            'end_date': str(leave.end_date),
            'substitute': sub.user.get_full_name() if sub else 'Not assigned',
            'reason': leave.reason,
        })

    # ── Session stats ──────────────────────────────────────────────────────
    all_apts = Appointment.objects.all()
    total       = all_apts.count()
    completed   = all_apts.filter(status='completed').count()
    confirmed   = all_apts.filter(status='confirmed').count()
    cancelled   = all_apts.filter(status__in=['cancelled', 'rejected']).count()
    n_advisors  = Advisor.objects.filter(is_active=True).count()
    completion_rate = round(completed / total * 100, 1) if total > 0 else 0.0

    top_qs = (
        all_apts.filter(status='completed')
        .values('advisor__user__first_name', 'advisor__user__last_name')
        .annotate(count=Count('id'))
        .order_by('-count')[:5]
    )
    top_performers = [
        {
            'name': f"{row['advisor__user__first_name']} {row['advisor__user__last_name']}",
            'count': row['count'],
        }
        for row in top_qs
    ]

    # ── Feedback ───────────────────────────────────────────────────────────
    rated_apts = all_apts.filter(feedback_rating__gt=0)

    summary_qs = (
        rated_apts
        .values('advisor__user__first_name', 'advisor__user__last_name')
        .annotate(avg_rating=Avg('feedback_rating'), total=Count('id'))
        .order_by('-avg_rating')
    )
    feedback_summary = [
        {
            'advisor_name': f"{row['advisor__user__first_name']} {row['advisor__user__last_name']}",
            'avg_rating': round(row['avg_rating'], 2),
            'total_reviews': row['total'],
        }
        for row in summary_qs
    ]

    detail_qs = (
        rated_apts
        .select_related('advisor__user', 'student')
        .order_by('-date')[:100]
    )
    feedback_details = [
        {
            'advisor_name': apt.advisor.user.get_full_name(),
            'student_name': apt.student.get_full_name(),
            'rating': apt.feedback_rating,
            'comment': apt.feedback_comment or '',
            'date': str(apt.date),
        }
        for apt in detail_qs
    ]

    return Response({
        'stats': {
            'total_sessions': total,
            'completed': completed,
            'confirmed': confirmed,
            'cancelled': cancelled,
            'active_advisors': n_advisors,
            'completion_rate': completion_rate,
            'top_performers': top_performers,
        },
        'active_leaves': active_leaves,
        'feedback_summary': feedback_summary,
        'feedback_details': feedback_details,
    })


# ─────────────────────────────────────────────────────────────────────────────
# Tab 2 — Meeting Notes Repository
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_meeting_notes(request):
    """
    Query params:
      advisor  — Advisor.id  (optional)
      student  — User.id     (optional)
      month    — "YYYY-MM"   (optional)
      year     — "YYYY"      (optional)
      sort     — "newest" | "oldest" (default: newest)
    Returns filtered completed appointments with notes, plus dropdown options.
    """
    advisor_filter = request.GET.get('advisor', '')
    student_filter = request.GET.get('student', '')
    month_filter   = request.GET.get('month', '')
    year_filter    = request.GET.get('year', '')
    sort_order     = request.GET.get('sort', 'newest')

    qs = Appointment.objects.filter(
        status='completed'
    ).select_related('advisor__user', 'student')

    if advisor_filter:
        qs = qs.filter(advisor__id=advisor_filter)
    if student_filter:
        qs = qs.filter(student__id=student_filter)
    if month_filter:
        try:
            year, month = month_filter.split('-')
            qs = qs.filter(date__year=int(year), date__month=int(month))
        except (ValueError, AttributeError):
            pass
    if year_filter:
        try:
            qs = qs.filter(date__year=int(year_filter))
        except (ValueError, TypeError):
            pass

    if sort_order == 'oldest':
        qs = qs.order_by('date', 'time')
    else:
        qs = qs.order_by('-date', '-time')

    notes_data = []
    for apt in qs:
        file_url = None
        if apt.meeting_notes_file:
            try:
                file_url = request.build_absolute_uri(apt.meeting_notes_file.url)
            except Exception:
                pass
        notes_data.append({
            'id': apt.id,
            'date': str(apt.date),
            'time': str(apt.time)[:5],
            'advisor_name': apt.advisor.user.get_full_name(),
            'advisor_id': apt.advisor.id,
            'student_name': apt.student.get_full_name(),
            'student_id': apt.student.id,
            'student_university_id': getattr(apt.student, 'student_id', '') or '',
            'reason': apt.reason,
            'advisor_notes': apt.advisor_meeting_notes or '',
            'has_file': bool(apt.meeting_notes_file),
            'file_url': file_url,
        })

    # Build dropdown options
    all_advisors = Advisor.objects.filter(is_active=True).select_related('user')
    advisors_list = [{'id': a.id, 'name': a.user.get_full_name()} for a in all_advisors]

    student_ids = (
        Appointment.objects.filter(status='completed')
        .values_list('student_id', flat=True)
        .distinct()
    )
    students_qs = User.objects.filter(id__in=student_ids).order_by('first_name')
    students_list = [{'id': s.id, 'name': s.get_full_name()} for s in students_qs]

    months_qs = (
        Appointment.objects.filter(status='completed')
        .annotate(month=TruncMonth('date'))
        .values('month')
        .distinct()
        .order_by('month')
    )
    months_list = [
        m['month'].strftime('%Y-%m')
        for m in months_qs
        if m['month']
    ]

    years_qs = (
        Appointment.objects.filter(status='completed')
        .annotate(year=TruncYear('date'))
        .values('year')
        .distinct()
        .order_by('year')
    )
    years_list = [
        str(y['year'].year)
        for y in years_qs
        if y['year']
    ]

    return Response({
        'notes': notes_data,
        'total': len(notes_data),
        'advisors': advisors_list,
        'students': students_list,
        'months': months_list,
        'years': years_list,
    })


# ─────────────────────────────────────────────────────────────────────────────
# Tab 3A — Reports: Overall Summary
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_reports_summary(request):
    """
    Query param:  period = "YYYY-MM"  (empty = all time)
    Returns aggregated session stats + top 5 performers.
    """
    period = request.GET.get('period', '').strip()

    qs = Appointment.objects.all()
    if period:
        try:
            year, month = period.split('-')
            qs = qs.filter(date__year=int(year), date__month=int(month))
        except (ValueError, AttributeError):
            period = ''

    total       = qs.count()
    completed   = qs.filter(status='completed').count()
    confirmed   = qs.filter(status='confirmed').count()
    cancelled   = qs.filter(status__in=['cancelled', 'rejected']).count()
    n_advisors  = Advisor.objects.filter(is_active=True).count()
    completion_rate = round(completed / total * 100, 1) if total > 0 else 0.0

    top_qs = (
        qs.filter(status='completed')
        .values('advisor__user__first_name', 'advisor__user__last_name')
        .annotate(count=Count('id'))
        .order_by('-count')[:5]
    )

    return Response({
        'period': period or 'All Time',
        'total_sessions': total,
        'completed': completed,
        'confirmed': confirmed,
        'cancelled': cancelled,
        'active_advisors': n_advisors,
        'completion_rate': completion_rate,
        'top_performers': [
            {
                'name': f"{row['advisor__user__first_name']} {row['advisor__user__last_name']}",
                'count': row['count'],
            }
            for row in top_qs
        ],
    })


# ─────────────────────────────────────────────────────────────────────────────
# Tab 3B — Reports: Semester Comparison
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_reports_semester(request):
    """
    Returns a side-by-side comparison of all active advisors:
    total sessions, completed, avg rating, completion rate.
    """
    advisors = Advisor.objects.filter(is_active=True).select_related('user')
    data = []
    for advisor in advisors:
        apts = Appointment.objects.filter(advisor=advisor)
        total     = apts.count()
        completed = apts.filter(status='completed').count()
        avg_r     = apts.filter(feedback_rating__gt=0).aggregate(avg=Avg('feedback_rating'))['avg'] or 0
        comp_rate = round(completed / total * 100, 1) if total > 0 else 0.0
        data.append({
            'advisor_name': advisor.user.get_full_name(),
            'total_sessions': total,
            'completed': completed,
            'avg_rating': round(avg_r, 2),
            'completion_rate': comp_rate,
        })

    data.sort(key=lambda x: x['total_sessions'], reverse=True)
    return Response({'advisors': data})


# ─────────────────────────────────────────────────────────────────────────────
# Tab 3C — Reports: Student Report
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_reports_student(request):
    """
    Query param: student_id (User.id).
    Without it, returns the list of all students.
    """
    student_id = request.GET.get('student_id', '').strip()

    if not student_id:
        # Return student list for the dropdown
        students_qs = (
            Appointment.objects
            .values(
                'student__id',
                'student__first_name',
                'student__last_name',
                'student__email',
                'student__student_id',
            )
            .annotate(bookings=Count('id'))
            .order_by('student__first_name')
        )
        return Response({
            'students': [
                {
                    'id': row['student__id'],
                    'name': f"{row['student__first_name']} {row['student__last_name']}",
                    'email': row['student__email'],
                    'student_id': row['student__student_id'] or '',
                    'bookings': row['bookings'],
                }
                for row in students_qs
            ]
        })

    try:
        student = User.objects.get(id=student_id)
    except User.DoesNotExist:
        return Response({'error': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

    apts = Appointment.objects.filter(student=student)
    total     = apts.count()
    completed = apts.filter(status='completed').count()
    attendance_rate = round(completed / total * 100, 1) if total > 0 else 0.0
    student_cancels = apts.filter(status='cancelled', booked_by='Student Portal').count()
    advisor_cancels = apts.filter(status='cancelled', booked_by='Advisor Portal').count()

    top_advisors_qs = (
        apts.values('advisor__user__first_name', 'advisor__user__last_name')
        .annotate(count=Count('id'))
        .order_by('-count')[:5]
    )

    reviews_qs = (
        apts.filter(feedback_rating__gt=0)
        .select_related('advisor__user')
        .order_by('-date')[:15]
    )

    return Response({
        'student': {
            'name': student.get_full_name(),
            'id': student.student_id or str(student.id),
            'email': student.email,
            'program': student.program.name if student.program else 'N/A',
        },
        'stats': {
            'total_bookings': total,
            'completed': completed,
            'attendance_rate': attendance_rate,
            'student_cancellations': student_cancels,
            'advisor_cancellations': advisor_cancels,
        },
        'top_advisors': [
            {
                'name': f"{row['advisor__user__first_name']} {row['advisor__user__last_name']}",
                'count': row['count'],
            }
            for row in top_advisors_qs
        ],
        'reviews': [
            {
                'advisor': apt.advisor.user.get_full_name(),
                'rating': apt.feedback_rating,
                'comment': apt.feedback_comment or '',
                'date': str(apt.date),
            }
            for apt in reviews_qs
        ],
    })


# ─────────────────────────────────────────────────────────────────────────────
# Tab 3D — Reports: Advisor Performance Report
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_reports_advisor(request):
    """
    Query param: advisor_id (Advisor.id).
    Without it, returns the list of all active advisors.
    """
    advisor_id = request.GET.get('advisor_id', '').strip()

    if not advisor_id:
        advisors = Advisor.objects.filter(is_active=True).select_related('user')
        return Response({
            'advisors': [
                {
                    'id': a.id,
                    'name': a.user.get_full_name(),
                    'email': a.user.email,
                    'department': a.department,
                }
                for a in advisors
            ]
        })

    try:
        advisor = Advisor.objects.get(id=advisor_id)
    except Advisor.DoesNotExist:
        return Response({'error': 'Advisor not found.'}, status=status.HTTP_404_NOT_FOUND)

    apts = Appointment.objects.filter(advisor=advisor)
    total          = apts.count()
    completed      = apts.filter(status='completed').count()
    unique_students = apts.values('student').distinct().count()
    avg_r          = apts.filter(feedback_rating__gt=0).aggregate(avg=Avg('feedback_rating'))['avg'] or 0
    completion_rate = round(completed / total * 100, 1) if total > 0 else 0.0

    reviews_qs = (
        apts.filter(feedback_rating__gt=0)
        .select_related('student')
        .order_by('-date')[:15]
    )

    return Response({
        'advisor': {
            'name': advisor.user.get_full_name(),
            'email': advisor.user.email,
            'department': advisor.department,
        },
        'stats': {
            'total_sessions': total,
            'unique_students': unique_students,
            'avg_rating': round(avg_r, 2),
            'completion_rate': completion_rate,
        },
        'reviews': [
            {
                'student': apt.student.get_full_name(),
                'rating': apt.feedback_rating,
                'comment': apt.feedback_comment or '',
                'date': str(apt.date),
            }
            for apt in reviews_qs
        ],
    })


# ─────────────────────────────────────────────────────────────────────────────
# Tab 4 — Public Holidays
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_public_holidays(request):
    """
    GET  — Returns all public holidays sorted by date.
    POST — Creates a new holiday. Body: { date: "YYYY-MM-DD", label: "..." }
    """
    if request.method == 'GET':
        holidays = PublicHoliday.objects.all().order_by('date')
        return Response([
            {'id': h.id, 'date': str(h.date), 'label': h.label}
            for h in holidays
        ])

    # POST
    date_str = (request.data.get('date') or '').strip()
    label    = (request.data.get('label') or '').strip()

    if not date_str or not label:
        return Response(
            {'error': 'Both date and label are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        h_date = datetime.datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return Response(
            {'error': 'Invalid date format. Use YYYY-MM-DD.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if PublicHoliday.objects.filter(date=h_date).exists():
        return Response(
            {'error': 'A holiday already exists on this date.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    holiday = PublicHoliday.objects.create(date=h_date, label=label)
    return Response(
        {'id': holiday.id, 'date': str(holiday.date), 'label': holiday.label},
        status=status.HTTP_201_CREATED,
    )


@api_view(['DELETE'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_public_holiday_delete(request, holiday_id):
    """DELETE /manager/public-holidays/<id>/"""
    try:
        holiday = PublicHoliday.objects.get(id=holiday_id)
    except PublicHoliday.DoesNotExist:
        return Response(
            {'error': 'Holiday not found.'},
            status=status.HTTP_404_NOT_FOUND,
        )
    holiday.delete()
    return Response({'message': 'Holiday deleted successfully.'}, status=status.HTTP_200_OK)


# ─────────────────────────────────────────────────────────────────────────────
# Tab 5 — Raw Data
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_appointments_raw(request):
    """Returns the full appointments dataset (read-only)."""
    apts = Appointment.objects.all().select_related('advisor__user', 'student').order_by('-date', '-time')

    data = []
    for apt in apts:
        data.append({
            'id': apt.id,
            'student_name': apt.student.get_full_name(),
            'student_email': apt.student.email,
            'student_id': getattr(apt.student, 'student_id', '') or '',
            'advisor_name': apt.advisor.user.get_full_name(),
            'date': str(apt.date),
            'time': str(apt.time)[:5],
            'duration': apt.duration,
            'status': apt.status,
            'reason': apt.reason,
            'location': apt.location,
            'feedback_rating': apt.feedback_rating,
            'feedback_comment': apt.feedback_comment or '',
            'booked_by': apt.booked_by,
            'created_at': str(apt.created_at.date()),
        })

    return Response({'appointments': data, 'total': len(data)})


# ─────────────────────────────────────────────────────────────────────────────
# Utility — Advisor & Student lists for dropdowns
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_advisors_list(request):
    """All active advisors — used for dropdown filters."""
    advisors = Advisor.objects.filter(is_active=True).select_related('user')
    return Response([
        {
            'id': a.id,
            'name': a.user.get_full_name(),
            'email': a.user.email,
            'department': a.department,
        }
        for a in advisors
    ])


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_students_list(request):
    """All students who have had appointments — used for dropdown filters."""
    student_ids = Appointment.objects.values_list('student_id', flat=True).distinct()
    students = User.objects.filter(id__in=student_ids).order_by('first_name')
    return Response([
        {
            'id': s.id,
            'name': s.get_full_name(),
            'email': s.email,
            'student_id': s.student_id or '',
        }
        for s in students
    ])


# ─────────────────────────────────────────────────────────────────────────────
# Manage Tab — Endpoint 1: Create Advisor
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_create_advisor(request):
    """
    Manager creates an advisor account directly.
    No OTP email needed — account is immediately active.

    Body (JSON):
        first_name          str  required
        last_name           str  required
        email               str  required  (must end @aurak.ac.ae or any valid email)
        password            str  required
        department          str  required
        office_location     str  optional  (default: K-136, Building K)
        bio                 str  optional
        assigned_majors     list optional  (default: [])
    """
    data = request.data

    # ── Validation ────────────────────────────────────────────────────────
    required = ['first_name', 'last_name', 'email', 'password', 'department']
    for field in required:
        if not data.get(field, '').strip():
            return Response(
                {'error': f'Field "{field}" is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

    email = data['email'].strip().lower()

    if User.objects.filter(email=email).exists():
        return Response(
            {'error': f'An account with email "{email}" already exists.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # ── Create the User account ───────────────────────────────────────────
    try:
        user = User.objects.create_user(
            username=email,
            email=email,
            password=data['password'],
            first_name=data['first_name'].strip(),
            last_name=data['last_name'].strip(),
            user_type='advisor',
            is_advisor=True,
            is_email_verified=True,   # Manager-created accounts are pre-verified
            is_active=True,
        )
    except Exception as exc:
        return Response(
            {'error': f'Could not create user account: {str(exc)}'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # ── Create the Advisor profile ────────────────────────────────────────
    assigned_majors = data.get('assigned_majors', [])
    if isinstance(assigned_majors, str):
        # Accept comma-separated string as well
        assigned_majors = [m.strip() for m in assigned_majors.split(',') if m.strip()]

    Advisor.objects.create(
        user=user,
        department=data['department'].strip(),
        office_location=data.get('office_location', 'K-136, Building K').strip() or 'K-136, Building K',
        bio=data.get('bio', '').strip(),
        assigned_majors=assigned_majors,
        is_active=True,
    )

    return Response(
        {
            'message': f'Advisor account created successfully for {user.get_full_name()}.',
            'user': {
                'id': user.id,
                'email': user.email,
                'name': user.get_full_name(),
            },
        },
        status=status.HTTP_201_CREATED
    )


# ─────────────────────────────────────────────────────────────────────────────
# Manage Tab — Endpoint 2: Upload Schedule File
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_upload_schedule(request):
    """
    Manager uploads a schedule DOCX file.
    Replicates exactly the same logic as ScheduleAdmin.save_model().

    Form data (multipart):
        academic_year   str   required  e.g. "2024-2025"
        major           str   required  "CS" or "CE"
        docx_file       file  required  .docx file
    """
    academic_year = request.data.get('academic_year', '').strip()
    major = request.data.get('major', '').strip()
    docx_file = request.FILES.get('docx_file')

    # ── Validation ────────────────────────────────────────────────────────
    if not academic_year:
        return Response({'error': 'academic_year is required (e.g. 2024-2025).'}, status=status.HTTP_400_BAD_REQUEST)

    from flowchart.models import Schedule as ScheduleModel, Course

    valid_majors = [choice[0] for choice in ScheduleModel.MAJOR_CHOICES]
    if major not in valid_majors:
        return Response(
            {'error': f'major must be one of: {", ".join(valid_majors)}.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not docx_file:
        return Response({'error': 'docx_file is required.'}, status=status.HTTP_400_BAD_REQUEST)

    if not docx_file.name.lower().endswith('.docx'):
        return Response({'error': 'File must be a .docx file.'}, status=status.HTTP_400_BAD_REQUEST)

    # ── Create or update Schedule entry ───────────────────────────────────
    try:
        schedule_obj, created = ScheduleModel.objects.update_or_create(
            academic_year=academic_year,
            major=major,
            defaults={'docx_file': docx_file},
        )
    except Exception as exc:
        return Response(
            {'error': f'Could not save schedule entry: {str(exc)}'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # ── Parse the DOCX (same logic as ScheduleAdmin.save_model) ───────────
    try:
        from flowchart.management.commands.parse_schedule import read_docx_tables

        with open(schedule_obj.docx_file.path, 'rb') as f:
            file_bytes = f.read()

        courses = read_docx_tables(file_bytes)

        if not courses:
            return Response(
                {
                    'message': 'Schedule file saved but no courses were found inside.',
                    'schedule_id': schedule_obj.id,
                    'created': created,
                    'courses_created': 0,
                    'courses_existing': 0,
                },
                status=status.HTTP_200_OK
            )

        # Delete all existing courses for this schedule before re-parsing
        Course.objects.filter(schedule=schedule_obj).delete()

        created_count = 0
        existing_count = 0

        for course_data in courses:
            code = course_data.get('code') or ''
            title = course_data['title']
            year = course_data['year']
            semester = course_data['semester']
            credits = int(course_data.get('credits', 3))

            _, was_created = Course.objects.get_or_create(
                schedule=schedule_obj,
                code=code,
                title=title,
                year=year,
                semester=semester,
                defaults={'credits': credits},
            )
            if was_created:
                created_count += 1
            else:
                existing_count += 1

        # ── Auto-load prerequisites/corequisites ─────────────────────────
        prereq_msg = ''
        try:
            from flowchart.prereq_loader import load_prereqs_coreqs_from_docx
            prereq_stats = load_prereqs_coreqs_from_docx()
            if prereq_stats.get('success'):
                prereq_msg = (
                    f' Prerequisites/corequisites auto-loaded: '
                    f'{prereq_stats["prereqs_created"]} prereq records, '
                    f'{prereq_stats["coreqs_created"]} coreq records.'
                )
            else:
                prereq_msg = f' (Prereq auto-load skipped: {prereq_stats.get("error", "COURSE DESCRIPTIONS.docx not found")})'
        except Exception as prereq_exc:
            prereq_msg = f' (Prereq auto-load failed: {str(prereq_exc)})'

        return Response(
            {
                'message': (
                    f'Schedule uploaded and parsed successfully. '
                    f'{created_count} new courses added, {existing_count} already existed.'
                    f'{prereq_msg}'
                ),
                'schedule_id': schedule_obj.id,
                'created': created,
                'courses_created': created_count,
                'courses_existing': existing_count,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK
        )

    except Exception as exc:
        # Schedule was saved; parsing failed — still a partial success
        return Response(
            {
                'message': f'Schedule file saved but parsing failed: {str(exc)}',
                'schedule_id': schedule_obj.id,
                'created': created,
            },
            status=status.HTTP_200_OK
        )


# Manage Tab — Endpoint 3: Add / Update Program
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_add_program(request):
    """
    GET  — Return all existing programs.
    POST — Create or update a Program record.

    JSON body:
        code  str  required  e.g. "CS", "CE", "SE"   (max 10 chars, stored uppercase)
        name  str  required  e.g. "Computer Science"  (max 100 chars)
    """
    from accounts.models import Program

    if request.method == 'GET':
        programs = list(Program.objects.values('code', 'name').order_by('code'))
        return Response({'programs': programs}, status=status.HTTP_200_OK)

    # ── POST — create / update ────────────────────────────────────────────
    code = (request.data.get('code') or '').strip().upper()
    name = (request.data.get('name') or '').strip()

    if not code:
        return Response(
            {'error': 'code is required (e.g. CS, CE, SE).'},
            status=status.HTTP_400_BAD_REQUEST
        )
    if len(code) > 10:
        return Response(
            {'error': 'code must be 10 characters or fewer.'},
            status=status.HTTP_400_BAD_REQUEST
        )
    if not name:
        return Response(
            {'error': 'name is required (e.g. Computer Science).'},
            status=status.HTTP_400_BAD_REQUEST
        )

    program, created = Program.objects.update_or_create(
        code=code,
        defaults={'name': name},
    )

    return Response(
        {
            'message': f'Program {"created" if created else "updated"}: {name} ({code})',
            'code': program.code,
            'name': program.name,
            'created': created,
        },
        status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
    )


# Manage Tab — Endpoint 4: Manually Load Prerequisites & Corequisites
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_load_prereqs(request):
    """
    Trigger the prereq/coreq loader manually.
    Equivalent to running load_all_prereqs_coreqs.py from the terminal.

    Accepts an optional multipart file upload:
        docx_file   file  optional  COURSE DESCRIPTIONS.docx

    When docx_file is provided the uploaded bytes are used directly —
    no file needs to exist on the server's filesystem.
    When omitted the server falls back to the on-disk path
    (_streamlit_prototypes/data/COURSE DESCRIPTIONS.docx).
    """
    docx_file = request.FILES.get('docx_file')
    file_bytes = docx_file.read() if docx_file else None

    if docx_file and not docx_file.name.lower().endswith('.docx'):
        return Response(
            {'error': 'File must be a .docx file.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        from flowchart.prereq_loader import load_prereqs_coreqs_from_docx
        stats = load_prereqs_coreqs_from_docx(file_bytes=file_bytes)
    except Exception as exc:
        return Response(
            {'error': f'Prereq loader raised an unexpected error: {str(exc)}'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

    if not stats.get('success'):
        return Response(
            {'error': stats.get('error', 'Unknown error')},
            status=status.HTTP_400_BAD_REQUEST
        )

    return Response(
        {
            'message': (
                f'Prerequisites & corequisites loaded successfully. '
                f'{stats["prereqs_created"]} prerequisite records, '
                f'{stats["coreqs_created"]} corequisite records created.'
                + (f' ({stats["placeholder_courses_created"]} placeholder course(s) added.)' if stats['placeholder_courses_created'] else '')
                + (f' ({stats["coreqs_skipped"]} corequisite(s) skipped — course not in DB.)' if stats['coreqs_skipped'] else '')
            ),
            'prereqs_created': stats['prereqs_created'],
            'coreqs_created': stats['coreqs_created'],
            'placeholder_courses_created': stats['placeholder_courses_created'],
            'coreqs_skipped': stats['coreqs_skipped'],
        },
        status=status.HTTP_200_OK
    )


# Manage Tab — Endpoint 5: Edit Degree Requirements
# ─────────────────────────────────────────────────────────────────────────────
from flowchart.models import Schedule, Course
from graduation.models import DegreeRequirements


def _serialize_degree_course(course):
    return {
        'id': course.id,
        'code': course.code,
        'title': course.title,
        'credits': course.credits,
        'year': course.year,
        'semester': course.semester,
    }


def _replace_code_in_list(items, old_code, new_code):
    """Replace code occurrences in string entries, including composite forms like CODE|TITLE."""
    changed = False
    normalized_old = (old_code or '').strip().upper()
    normalized_new = (new_code or '').strip().upper()

    if not normalized_old:
        return items, changed

    updated = []
    for item in items or []:
        if not isinstance(item, str):
            updated.append(item)
            continue

        if '|' in item:
            code_part, rest = item.split('|', 1)
            if code_part.strip().upper() == normalized_old:
                item = f"{normalized_new}|{rest}"
                changed = True
        elif item.strip().upper() == normalized_old:
            item = normalized_new
            changed = True

        updated.append(item)

    return updated, changed


def _remove_code_from_list(items, target_code):
    """Remove code occurrences from string entries, including composite forms like CODE|TITLE."""
    changed = False
    normalized_target = (target_code or '').strip().upper()

    if not normalized_target:
        return items, changed

    kept = []
    for item in items or []:
        if not isinstance(item, str):
            kept.append(item)
            continue

        remove = False
        if '|' in item:
            code_part, _ = item.split('|', 1)
            remove = code_part.strip().upper() == normalized_target
        else:
            remove = item.strip().upper() == normalized_target

        if remove:
            changed = True
            continue

        kept.append(item)

    return kept, changed


def _sync_degree_requirements_course(major_code, action, old_code=None, new_code=None):
    """
    Keep graduation.DegreeRequirements categories aligned with manager CRUD actions.
    - add: append new code to major_core.courses (default behavior)
    - update: replace old code with new code in all category course lists
    - delete: remove old code from all category course lists
    """
    if not major_code:
        return

    try:
        req = DegreeRequirements.objects.get(major=major_code)
    except DegreeRequirements.DoesNotExist:
        return

    categories = req.categories or []
    changed_any = False

    if action == 'add':
        normalized_new = (new_code or '').strip().upper()
        if not normalized_new:
            return

        target_cat = None
        for cat in categories:
            if (cat or {}).get('type') == 'major_core':
                target_cat = cat
                break

        if target_cat is not None:
            courses = target_cat.get('courses', []) or []
            normalized_existing = {
                (c.split('|', 1)[0] if isinstance(c, str) else '').strip().upper()
                for c in courses
            }
            if normalized_new not in normalized_existing:
                courses.append(normalized_new)
                target_cat['courses'] = courses
                changed_any = True

    elif action == 'update':
        normalized_old = (old_code or '').strip().upper()
        normalized_new = (new_code or '').strip().upper()
        if not normalized_old or not normalized_new or normalized_old == normalized_new:
            return

        for cat in categories:
            if not isinstance(cat, dict):
                continue
            if isinstance(cat.get('courses'), list):
                updated_list, changed = _replace_code_in_list(cat['courses'], normalized_old, normalized_new)
                if changed:
                    cat['courses'] = updated_list
                    changed_any = True
            if isinstance(cat.get('tech_elective_pool'), list):
                updated_pool, changed = _replace_code_in_list(cat['tech_elective_pool'], normalized_old, normalized_new)
                if changed:
                    cat['tech_elective_pool'] = updated_pool
                    changed_any = True

    elif action == 'delete':
        normalized_old = (old_code or '').strip().upper()
        if not normalized_old:
            return

        for cat in categories:
            if not isinstance(cat, dict):
                continue
            if isinstance(cat.get('courses'), list):
                updated_list, changed = _remove_code_from_list(cat['courses'], normalized_old)
                if changed:
                    cat['courses'] = updated_list
                    changed_any = True
            if isinstance(cat.get('tech_elective_pool'), list):
                updated_pool, changed = _remove_code_from_list(cat['tech_elective_pool'], normalized_old)
                if changed:
                    cat['tech_elective_pool'] = updated_pool
                    changed_any = True

    if changed_any:
        req.categories = categories
        req.save(update_fields=['categories', 'updated_at'])


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def get_schedules(request):
    """
    Return one schedule per major (latest academic year) for manager editing.
    """
    latest_by_major = {}
    schedules = Schedule.objects.all().order_by('major', '-academic_year')

    for schedule in schedules:
        if schedule.major not in latest_by_major:
            latest_by_major[schedule.major] = {
                'id': schedule.id,
                'major': schedule.major,
                'major_display': schedule.get_major_display(),
                'academic_year': schedule.academic_year,
            }

    return Response(list(latest_by_major.values()), status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def get_courses_for_schedule(request, schedule_id):
    try:
        schedule = Schedule.objects.get(id=schedule_id)
    except Schedule.DoesNotExist:
        return Response({'error': 'Schedule not found.'}, status=status.HTTP_404_NOT_FOUND)

    courses = Course.objects.filter(schedule=schedule).order_by('code', 'title')
    return Response([_serialize_degree_course(course) for course in courses], status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def add_course_to_schedule(request, schedule_id):
    try:
        schedule = Schedule.objects.get(id=schedule_id)
    except Schedule.DoesNotExist:
        return Response({'error': 'Schedule not found.'}, status=status.HTTP_404_NOT_FOUND)

    code = (request.data.get('code') or '').strip().upper()
    title = (request.data.get('title') or '').strip()
    year = (request.data.get('year') or '').strip()
    semester = (request.data.get('semester') or '').strip()

    try:
        credits = int(request.data.get('credits', 3))
    except (TypeError, ValueError):
        return Response({'error': 'Credits must be a whole number.'}, status=status.HTTP_400_BAD_REQUEST)

    if not code or not title:
        return Response({'error': 'Course code and title are required.'}, status=status.HTTP_400_BAD_REQUEST)

    if credits < 0:
        return Response({'error': 'Credits cannot be negative.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        course = Course.objects.create(
            schedule=schedule,
            code=code,
            title=title,
            credits=credits,
            year=year,
            semester=semester,
        )
    except Exception as exc:
        return Response({'error': f'Unable to add course: {str(exc)}'}, status=status.HTTP_400_BAD_REQUEST)

    _sync_degree_requirements_course(schedule.major, action='add', new_code=code)

    return Response(_serialize_degree_course(course), status=status.HTTP_201_CREATED)


@api_view(['PUT', 'DELETE'])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manage_course(request, course_id):
    try:
        course = Course.objects.get(id=course_id)
    except Course.DoesNotExist:
        return Response({'error': 'Course not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'DELETE':
        major_code = course.schedule.major if course.schedule else None
        old_code = course.code
        course.delete()
        _sync_degree_requirements_course(major_code, action='delete', old_code=old_code)
        return Response({'message': 'Course deleted successfully.'}, status=status.HTTP_200_OK)

    old_code = course.code
    code = (request.data.get('code', course.code) or '').strip().upper()
    title = (request.data.get('title', course.title) or '').strip()
    year = (request.data.get('year', course.year) or '').strip()
    semester = (request.data.get('semester', course.semester) or '').strip()

    try:
        credits = int(request.data.get('credits', course.credits))
    except (TypeError, ValueError):
        return Response({'error': 'Credits must be a whole number.'}, status=status.HTTP_400_BAD_REQUEST)

    if not code or not title:
        return Response({'error': 'Course code and title are required.'}, status=status.HTTP_400_BAD_REQUEST)

    if credits < 0:
        return Response({'error': 'Credits cannot be negative.'}, status=status.HTTP_400_BAD_REQUEST)

    course.code = code
    course.title = title
    course.credits = credits
    course.year = year
    course.semester = semester

    try:
        course.save()
    except Exception as exc:
        return Response({'error': f'Unable to update course: {str(exc)}'}, status=status.HTTP_400_BAD_REQUEST)

    major_code = course.schedule.major if course.schedule else None
    _sync_degree_requirements_course(major_code, action='update', old_code=old_code, new_code=code)

    return Response(_serialize_degree_course(course), status=status.HTTP_200_OK)
