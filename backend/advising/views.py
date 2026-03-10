from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.shortcuts import get_object_or_404
from django.utils import timezone
import datetime
from drf_spectacular.utils import extend_schema, OpenApiParameter
from drf_spectacular.types import OpenApiTypes

from .models import (
    Advisor, Appointment, AdvisorSchedule, AdvisorBusySlot,
    AdvisorLeave, PublicHoliday, StudentSchedule, StudentBusySlot
)
from .serializers import (
    AdvisorSerializer, AppointmentSerializer, AppointmentCreateSerializer,
    AdvisorScheduleSerializer, AdvisorBusySlotSerializer, AdvisorLeaveSerializer,
    PublicHolidaySerializer, StudentScheduleSerializer, AdvisorBasicSerializer,
    StudentBusySlotSerializer
)
from .services.slot_service import (
    generate_available_slots, validate_appointment_slot,
    get_substitute_advisor, is_advisor_on_leave, is_public_holiday
)
from .services.email_service import (
    send_appointment_confirmation,
    send_appointment_notification_to_advisor,
    send_appointment_request_received,
    send_appointment_rejection,
    send_appointment_cancellation,
    send_reschedule_notification,
    send_all_pending_reminders,
    sync_rsvp_from_inbox,
    send_advisor_booked_appointment,
)

# ========================================
# HELPER FUNCTIONS
# ========================================

def get_advisor_for_user(user):
    """Get Advisor object for a user"""
    try:
        return Advisor.objects.get(user=user)
    except Advisor.DoesNotExist:
        return None


def get_assigned_advisor_for_student(student):
    """
    Get the assigned advisor for a student based on their program/major.
    For now, returns first active advisor. In production, implement proper mapping.
    """
    # TODO: Implement proper major-to-advisor mapping
    # For now, if student has program, try to match
    
    if student.program:
        # Try to find advisor with matching major in assigned_majors
        advisors = Advisor.objects.filter(is_active=True)
        for advisor in advisors:
            if student.program.name in advisor.assigned_majors:
                return advisor
    
    # Fallback: Return first active advisor
    return Advisor.objects.filter(is_active=True).first()


# ========================================
# STUDENT APIS
# ========================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_advisors(request):
    """Get list of all active advisors for student to choose from"""
    advisors = Advisor.objects.filter(is_active=True).order_by('user__first_name')
    serializer = AdvisorBasicSerializer(advisors, many=True)
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_my_advisor(request):
    """
    Get the assigned advisor for the logged-in student.
    Automatically detects leave and returns substitute info transparently.
    """
    student = request.user
    advisor = get_assigned_advisor_for_student(student)

    if not advisor:
        return Response(
            {'message': 'No advisor assigned'},
            status=status.HTTP_404_NOT_FOUND
        )

    serializer = AdvisorBasicSerializer(advisor)
    result = dict(serializer.data)

    today = datetime.date.today()
    if is_advisor_on_leave(advisor, today):
        substitute = get_substitute_advisor(advisor, today)
        result['is_on_leave'] = True
        result['original_advisor_id'] = advisor.id
        result['original_advisor_name'] = advisor.user.get_full_name()
        if substitute:
            sub_data = AdvisorBasicSerializer(substitute).data
            result['substitute_advisor'] = dict(sub_data)
            # Active booking target becomes the substitute
            result['id'] = substitute.id
            result['name'] = substitute.user.get_full_name()
            result['email'] = substitute.user.email
            result['department'] = substitute.department
            result['office_location'] = substitute.office_location
        else:
            result['substitute_advisor'] = None
    else:
        result['is_on_leave'] = False
        result['substitute_advisor'] = None

    return Response(result)


@extend_schema(
    description="Get available appointment slots for the student's assigned advisor. Returns a list of available time slots for the given date.",
    parameters=[
        OpenApiParameter('date', OpenApiTypes.DATE, OpenApiParameter.QUERY, required=True, description='Date to check availability for (YYYY-MM-DD format, e.g. 2026-03-09)'),
        OpenApiParameter('advisor_id', OpenApiTypes.INT, OpenApiParameter.QUERY, required=False, description='Advisor ID (optional — defaults to the student\'s assigned advisor)'),
        OpenApiParameter('duration', OpenApiTypes.INT, OpenApiParameter.QUERY, required=False, description='Appointment duration in minutes (default: 15)'),
    ]
)
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_available_slots(request):
    """Get available appointment slots for the student's assigned advisor."""
    advisor_id = request.query_params.get('advisor_id')
    date_str = request.query_params.get('date')
    duration = int(request.query_params.get('duration', 15))

    if not date_str:
        return Response(
            {'message': 'date is required (format: YYYY-MM-DD)'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # If no advisor_id provided, automatically use the student's assigned advisor
    if not advisor_id:
        assigned_advisor = get_assigned_advisor_for_student(request.user)
        if not assigned_advisor:
            return Response(
                {'message': 'No advisor assigned and no advisor_id provided'},
                status=status.HTTP_400_BAD_REQUEST
            )
        advisor_id = assigned_advisor.id

    try:
        advisor = Advisor.objects.get(id=advisor_id)
        date_obj = datetime.datetime.strptime(date_str, '%Y-%m-%d').date()
    except (Advisor.DoesNotExist, ValueError) as e:
        return Response(
            {'message': 'Invalid advisor or date'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Check if advisor on leave, get substitute
    substitute = None
    if is_advisor_on_leave(advisor, date_obj):
        substitute = get_substitute_advisor(advisor, date_obj)
        if substitute:
            advisor = substitute
        else:
            return Response({
                'slots': [],
                'message': 'Advisor is on leave and no substitute assigned'
            })
    
    # When the advisor is fetching slots on behalf of a student, they pass
    # student_email so the student's class schedule / busy slots are respected.
    student = request.user
    student_email_param = request.query_params.get('student_email')
    if student_email_param:
        from accounts.models import User as AccountUser
        try:
            student = AccountUser.objects.get(email=student_email_param)
        except AccountUser.DoesNotExist:
            pass  # Fall back to the requesting user (advisor); schedule won't be checked

    slots = generate_available_slots(
        advisor, date_obj, duration, student=student, buffer_hours=0
    )

    return Response({
        'slots': slots,
        'advisor_id': advisor.id,
        'advisor_name': advisor.user.get_full_name(),
        'is_substitute': substitute is not None
    })


@extend_schema(
    description="Book a new appointment. advisor_id is optional — defaults to the student's assigned advisor.\nBody: {\n    \"date\": \"2026-03-09\",\n    \"time\": \"10:00\",\n    \"duration\": 30,\n    \"location\": \"K-136, Building K\",\n    \"reason\": \"Academic advising\",\n    \"advisor_id\": 1  (optional)\n}"
)
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def book_appointment(request):
    """Book a new appointment"""
    data = request.data.copy()
    data['student_id'] = request.user.id
    data['booked_by'] = 'Student Portal'

    # Auto-fill advisor_id from the student's assigned advisor if not provided
    if not data.get('advisor_id'):
        assigned_advisor = get_assigned_advisor_for_student(request.user)
        if not assigned_advisor:
            return Response(
                {'message': 'No advisor assigned. Please provide advisor_id.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        data['advisor_id'] = assigned_advisor.id

    serializer = AppointmentCreateSerializer(data=data)
    
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    # Validate slot availability
    advisor = Advisor.objects.get(id=data['advisor_id'])
    date_obj = datetime.datetime.strptime(data['date'], '%Y-%m-%d').date()
    time_obj = datetime.datetime.strptime(data['time'], '%H:%M').time()
    duration = int(data.get('duration', 15))
    
    is_valid, error_msg = validate_appointment_slot(
        advisor, date_obj, time_obj, duration, student=request.user
    )
    
    if not is_valid:
        return Response(
            {'message': error_msg},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Create appointment
    appointment = serializer.save()

    # Persist the calendar UID immediately so CANCEL ICS always references the same event
    from advising.services.calendar_service import generate_appointment_uid
    if not appointment.calendar_uid:
        appointment.calendar_uid = generate_appointment_uid(appointment)
        appointment.save(update_fields=["calendar_uid"])

    # Notify advisor of new request + acknowledge student
    try:
        send_appointment_notification_to_advisor(appointment)
        send_appointment_request_received(appointment)
    except Exception as e:
        print(f"[BOOK] Email notification failed: {e}")

    return Response(
        {
            'message': 'Appointment request submitted successfully',
            'appointment': AppointmentSerializer(appointment).data
        },
        status=status.HTTP_201_CREATED
    )


@extend_schema(
    description=(
        "Book an appointment with the student's assigned advisor in ONE step. "
        "Automatically finds the first available slot on the given date. "
        "Only 'date' is required — all other fields are optional. "
        "If 'time' is provided and available it will be used; otherwise the first available slot is chosen automatically.\n"
        "Body: {\n"
        "    \"date\": \"2026-03-09\",       (required, YYYY-MM-DD)\n"
        "    \"time\": \"10:00\",            (optional, HH:MM — preferred time)\n"
        "    \"duration\": 30,              (optional, minutes, default 30)\n"
        "    \"location\": \"Office K-136\", (optional)\n"
        "    \"reason\": \"Academic advising\" (optional)\n"
        "}"
    )
)
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def smart_book_appointment(request):
    """
    Book appointment in one step — auto-finds advisor and picks best available slot.
    Only 'date' is required.
    """
    date_str = request.data.get('date')
    if not date_str:
        return Response({'message': 'date is required (format: YYYY-MM-DD, e.g. 2026-03-09)'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        date_obj = datetime.datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return Response({'message': 'Invalid date format. Use YYYY-MM-DD (e.g. 2026-03-09)'}, status=status.HTTP_400_BAD_REQUEST)

    duration = int(request.data.get('duration', 30))
    preferred_time = request.data.get('time')
    location = request.data.get('location', 'To be confirmed')
    reason = request.data.get('reason', 'Academic advising')

    # Resolve advisor
    advisor = get_assigned_advisor_for_student(request.user)
    if not advisor:
        return Response({'message': 'No advisor assigned to your account.'}, status=status.HTTP_400_BAD_REQUEST)

    # Handle leave / substitute
    if is_advisor_on_leave(advisor, date_obj):
        substitute = get_substitute_advisor(advisor, date_obj)
        if substitute:
            advisor = substitute
        else:
            return Response({'message': 'Your advisor is on leave on that date and no substitute is available. Please try another date.'}, status=status.HTTP_400_BAD_REQUEST)

    # Get available slots
    slots = generate_available_slots(advisor, date_obj, duration, student=request.user, buffer_hours=0)
    if not slots:
        return Response({'message': f'No available slots on {date_str}. Please try another date.'}, status=status.HTTP_400_BAD_REQUEST)

    # Slots may be plain strings (e.g. "11:45") or dicts with a 'time' key
    def slot_time(s):
        return s['time'] if isinstance(s, dict) else s

    # Pick preferred time or first available
    chosen_slot = None
    if preferred_time:
        for slot in slots:
            t = slot_time(slot)
            if t == preferred_time or t.startswith(preferred_time[:5]):
                chosen_slot = slot
                break
    if not chosen_slot:
        chosen_slot = slots[0]

    time_str = slot_time(chosen_slot)

    # Build and validate
    data = {
        'student_id': request.user.id,
        'advisor_id': advisor.id,
        'date': date_str,
        'time': time_str,
        'duration': duration,
        'location': location,
        'reason': reason,
        'booked_by': 'AI Agent',
    }

    serializer = AppointmentCreateSerializer(data=data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    time_obj = datetime.datetime.strptime(time_str, '%H:%M').time()
    is_valid, error_msg = validate_appointment_slot(advisor, date_obj, time_obj, duration, student=request.user)
    if not is_valid:
        return Response({'message': error_msg}, status=status.HTTP_400_BAD_REQUEST)

    appointment = serializer.save()

    from advising.services.calendar_service import generate_appointment_uid
    if not appointment.calendar_uid:
        appointment.calendar_uid = generate_appointment_uid(appointment)
        appointment.save(update_fields=["calendar_uid"])

    try:
        send_appointment_notification_to_advisor(appointment)
        send_appointment_request_received(appointment)
    except Exception as e:
        print(f"[SMART_BOOK] Email notification failed: {e}")

    return Response(
        {
            'message': f'Appointment booked for {date_str} at {time_str} with {advisor.user.get_full_name()}. An email confirmation will be sent.',
            'appointment': AppointmentSerializer(appointment).data
        },
        status=status.HTTP_201_CREATED
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_my_appointments(request):
    """Get all appointments for logged-in student"""
    appointments = Appointment.objects.filter(student=request.user).order_by('-date', '-time')
    serializer = AppointmentSerializer(appointments, many=True)
    return Response(serializer.data)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def cancel_appointment(request, appointment_id):
    """Cancel a pending/confirmed appointment — requires reason; blocked within 15 minutes"""
    appointment = get_object_or_404(Appointment, id=appointment_id, student=request.user)

    if appointment.status not in ['pending', 'confirmed', 'reschedule_pending']:
        return Response(
            {'error': 'Cannot cancel this appointment'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Require a reason
    reason = request.data.get('reason', '').strip()
    if not reason:
        return Response(
            {'error': 'A cancellation reason is required'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # 15-minute buffer check
    appt_naive = datetime.datetime.combine(appointment.date, appointment.time)
    appt_aware = timezone.make_aware(appt_naive)
    if timezone.now() >= appt_aware - datetime.timedelta(minutes=15):
        return Response(
            {'error': 'Cannot cancel within 15 minutes of the appointment time'},
            status=status.HTTP_400_BAD_REQUEST
        )

    appointment.status = 'cancelled'
    appointment.rejection_reason = reason
    appointment.save()

    try:
        send_appointment_cancellation(appointment, reason)
    except Exception as e:
        print(f"[CANCEL] Email notification failed: {e}")

    return Response({'message': 'Appointment cancelled successfully'})


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def cancel_appointment_by_datetime(request):
    """
    Cancel an appointment by date and time instead of ID.
    Body: { "date": "2026-03-11", "time": "11:45", "reason": "..." }
    Looks up the appointment automatically — no ID needed.
    """
    date_str = request.data.get('date', '').strip()
    time_str = request.data.get('time', '').strip()
    reason = request.data.get('reason', '').strip()

    if not date_str or not time_str:
        return Response(
            {'error': 'Both date (YYYY-MM-DD) and time (HH:MM) are required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    if not reason:
        return Response(
            {'error': 'A cancellation reason is required'},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        appt_date = datetime.date.fromisoformat(date_str)
    except ValueError:
        return Response({'error': 'Invalid date format. Use YYYY-MM-DD'}, status=status.HTTP_400_BAD_REQUEST)

    # Normalise time string — accept "11:45 AM", "11:45", "11:45:00"
    import re as _re
    time_str_clean = time_str.strip()
    # Try parsing with AM/PM first, then 24-hour
    appt_time = None
    for fmt in ('%I:%M %p', '%I:%M%p', '%H:%M', '%H:%M:%S'):
        try:
            appt_time = datetime.datetime.strptime(time_str_clean.upper(), fmt).time()
            break
        except ValueError:
            continue
    if appt_time is None:
        return Response({'error': f'Invalid time format: {time_str}. Use HH:MM or HH:MM AM/PM'}, status=status.HTTP_400_BAD_REQUEST)

    # Find matching appointment
    appointment = Appointment.objects.filter(
        student=request.user,
        date=appt_date,
        time=appt_time,
        status__in=['pending', 'confirmed', 'reschedule_pending']
    ).first()

    if not appointment:
        # Try to find any appointment on that date to give a helpful message
        same_day = Appointment.objects.filter(
            student=request.user,
            date=appt_date,
        ).values_list('time', 'status')
        if same_day:
            times = ', '.join(f"{t.strftime('%I:%M %p')} ({s})" for t, s in same_day)
            return Response(
                {'error': f'No cancellable appointment found at {time_str} on {date_str}. Appointments on that date: {times}'},
                status=status.HTTP_404_NOT_FOUND
            )
        return Response(
            {'error': f'No cancellable appointment found on {date_str} at {time_str}'},
            status=status.HTTP_404_NOT_FOUND
        )

    # 15-minute buffer check
    appt_naive = datetime.datetime.combine(appointment.date, appointment.time)
    appt_aware = timezone.make_aware(appt_naive)
    if timezone.now() >= appt_aware - datetime.timedelta(minutes=15):
        return Response(
            {'error': 'Cannot cancel within 15 minutes of the appointment time'},
            status=status.HTTP_400_BAD_REQUEST
        )

    appointment.status = 'cancelled'
    appointment.rejection_reason = reason
    appointment.save()

    try:
        send_appointment_cancellation(appointment, reason)
    except Exception as e:
        print(f"[CANCEL BY DATETIME] Email notification failed: {e}")

    return Response({'message': f'Appointment on {date_str} at {time_str} cancelled successfully'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def submit_feedback(request, appointment_id):
    """Submit feedback for a completed appointment (locked once submitted)"""
    appointment = get_object_or_404(Appointment, id=appointment_id, student=request.user)

    if appointment.status != 'completed':
        return Response(
            {'message': 'Can only submit feedback for completed appointments'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Lock: prevent re-submission
    if appointment.feedback_rating and appointment.feedback_rating > 0:
        return Response(
            {'message': 'Feedback has already been submitted for this appointment'},
            status=status.HTTP_400_BAD_REQUEST
        )

    rating = request.data.get('rating')
    comment = request.data.get('comment', '')

    if not rating or not (1 <= int(rating) <= 5):
        return Response(
            {'message': 'Rating must be between 1 and 5'},
            status=status.HTTP_400_BAD_REQUEST
        )

    appointment.feedback_rating = int(rating)
    appointment.feedback_comment = comment
    appointment.save()

    return Response({'message': 'Feedback submitted successfully'})


# ========================================
# ADVISOR APIS
# ========================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_pending_requests(request):
    """Get pending appointment requests for logged-in advisor"""
    advisor = get_advisor_for_user(request.user)
    
    if not advisor:
        return Response(
            {'message': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    appointments = Appointment.objects.filter(
        advisor=advisor,
        status='pending'
    ).order_by('date', 'time')
    
    serializer = AppointmentSerializer(appointments, many=True)
    return Response(serializer.data)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def approve_appointment(request, appointment_id):
    """Approve a pending appointment request"""
    advisor = get_advisor_for_user(request.user)
    
    if not advisor:
        return Response(
            {'message': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    appointment = get_object_or_404(Appointment, id=appointment_id, advisor=advisor)
    
    if appointment.status not in ('pending', 'reschedule_pending'):
        return Response(
            {'message': 'Can only approve pending or reschedule-pending appointments'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    appointment.status = 'confirmed'
    appointment.save()
    
    # Send confirmation to student
    try:
        send_appointment_confirmation(appointment)
    except Exception as e:
        print(f"[APPROVE] Email notification failed: {e}")
    
    return Response({'message': 'Appointment approved successfully'})


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def reject_appointment(request, appointment_id):
    """Reject a pending appointment request"""
    advisor = get_advisor_for_user(request.user)
    
    if not advisor:
        return Response(
            {'message': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    appointment = get_object_or_404(Appointment, id=appointment_id, advisor=advisor)
    
    if appointment.status not in ('pending', 'reschedule_pending'):
        return Response(
            {'message': 'Can only reject pending or reschedule-pending appointments'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    reason = request.data.get('reason', 'Advisor unavailable')
    
    appointment.status = 'rejected'
    appointment.rejection_reason = reason
    appointment.save()

    # Send dedicated rejection email (not a cancellation)
    try:
        send_appointment_rejection(appointment)
    except Exception as e:
        print(f"[REJECT] Email notification failed: {e}")

    return Response({'message': 'Appointment rejected'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_advisor_appointments(request):
    """Get all appointments for logged-in advisor"""
    advisor = get_advisor_for_user(request.user)
    
    if not advisor:
        return Response(
            {'message': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    appointments = Appointment.objects.filter(advisor=advisor).order_by('-date', '-time')
    serializer = AppointmentSerializer(appointments, many=True)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_meeting_notes(request, appointment_id):
    """Add meeting notes to a completed appointment"""
    advisor = get_advisor_for_user(request.user)
    
    if not advisor:
        return Response(
            {'message': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    appointment = get_object_or_404(Appointment, id=appointment_id, advisor=advisor)
    
    notes = request.data.get('notes', '')
    appointment.advisor_meeting_notes = notes
    
    # Handle file upload if provided
    if 'notes_file' in request.FILES:
        appointment.meeting_notes_file = request.FILES['notes_file']
    
    # Mark as completed if not already
    if appointment.status == 'confirmed':
        appointment.status = 'completed'
    
    appointment.save()
    
    return Response({'message': 'Meeting notes saved successfully'})


# ========================================
# SCHEDULE & SETTINGS APIS (Admin/Advisor)
# ========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_busy_slot(request):
    """Add a one-time busy slot for advisor"""
    advisor = get_advisor_for_user(request.user)
    
    if not advisor:
        return Response(
            {'message': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    data = request.data.copy()
    data['advisor'] = advisor.id
    
    serializer = AdvisorBusySlotSerializer(data=data)
    
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_public_holidays(request):
    """Get all public holidays"""
    holidays = PublicHoliday.objects.all().order_by('date')
    serializer = PublicHolidaySerializer(holidays, many=True)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_student_schedule(request):
    """Add class schedule for student"""
    data = request.data.copy()
    data['student'] = request.user.id
    
    serializer = StudentScheduleSerializer(data=data)
    
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_my_schedule(request):
    """Get logged-in student's class schedule"""
    schedule = StudentSchedule.objects.filter(student=request.user)
    serializer = StudentScheduleSerializer(schedule, many=True)
    return Response(serializer.data)


# ========================================
# EXTENDED APIS - MISSING FEATURES FROM STREAMLIT APP
# ========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def reschedule_appointment(request, appointment_id):
    """
    Reschedule an existing appointment
    POST /api/advising/appointments/<id>/reschedule/
    Body: {
        "date": "2026-03-01",
        "time": "10:00",
        "duration": 30,
        "location": "K-136, Building K",
        "reschedule_reason": "Conflict with class"
    }
    """
    appointment = get_object_or_404(Appointment, id=appointment_id, student=request.user)
    
    if appointment.status not in ['pending', 'confirmed']:
        return Response(
            {'error': 'Cannot reschedule this appointment'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Check if appointment is within 15 minutes
    appt_naive = datetime.datetime.combine(appointment.date, appointment.time)
    appt_aware = timezone.make_aware(appt_naive)
    if timezone.now() >= appt_aware - datetime.timedelta(minutes=15):
        return Response(
            {'error': 'Cannot reschedule within 15 minutes of appointment time'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Cancel old appointment
    appointment.status = 'cancelled'
    appointment.rejection_reason = f"Rescheduled to {request.data.get('date')} {request.data.get('time')}"
    appointment.save()
    
    # Create new appointment with reschedule_pending status
    new_appointment = Appointment.objects.create(
        student=request.user,
        advisor=appointment.advisor,
        date=request.data.get('date'),
        time=request.data.get('time'),
        duration=request.data.get('duration', appointment.duration),
        location=request.data.get('location', appointment.location),
        reason=f"{appointment.reason} (Reschedule Reason: {request.data.get('reschedule_reason', 'N/A')})",
        status='reschedule_pending',
        colleague_emails=appointment.colleague_emails,
        booked_by=appointment.booked_by
    )

    # Reload from DB so all field values are proper Python types (date/time arrive
    # as raw strings from request.data; Django only converts them on DB read).
    # Also pre-generate calendar_uid so CANCEL/UPDATE ICS always shares the same UID.
    from advising.services.calendar_service import generate_appointment_uid
    new_appointment = Appointment.objects.select_related('student', 'advisor__user').get(pk=new_appointment.pk)
    if not new_appointment.calendar_uid:
        new_appointment.calendar_uid = generate_appointment_uid(new_appointment)
        new_appointment.save(update_fields=['calendar_uid'])
    
    # Send reschedule notifications:
    #  1. ICS CANCEL for the old (now-cancelled) appointment → removes it from both calendars
    #  2. ICS REQUEST for the new slot → adds tentative event to both advisor & student calendars
    try:
        send_appointment_cancellation(appointment, reason="Rescheduled by student")
    except Exception as e:
        print(f"[RESCHEDULE] Cancel notification failed: {e}")
    try:
        send_reschedule_notification(appointment, new_appointment)
    except Exception as e:
        print(f"[RESCHEDULE] Reschedule notification failed: {e}")

    serializer = AppointmentSerializer(new_appointment)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_student_schedule(request, schedule_id):
    """
    Delete a student's schedule entry
    DELETE /api/advising/student-schedule/<id>/
    """
    schedule = get_object_or_404(StudentSchedule, id=schedule_id, student=request.user)
    schedule.delete()
    return Response({'message': 'Schedule deleted successfully'}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upload_student_schedule(request):
    """
    Upload schedule file (Excel/CSV) and bulk create schedules.

    Supports TWO formats:

    Format A – Simple (any columns named Day, Start Time, End Time):
        Day       | Start Time | End Time | Course Name (optional)
        Monday    | 09:00      | 10:30    | CENG 431

    Format B – AURAK university export (auto-detected):
        Row 1: merged title  e.g. "My Class Schedule"
        Row 2: CRN | Code | Section | Course Title | Credits | Schedule Type | Time & Location | ... | Instructor
        Row 3+: data rows where Time & Location cells look like
                "MON At 9:00AM - 10:15AM On H-204"
        Multiple time columns are scanned (e.g. WED slot in a second unnamed column).
    """
    import pandas as pd
    import re

    if 'file' not in request.FILES:
        return Response({'error': 'No file uploaded'}, status=status.HTTP_400_BAD_REQUEST)

    file = request.FILES['file']

    # ── helpers ────────────────────────────────────────────────────────────
    DAY_MAP = {
        'MON': 'Monday', 'TUE': 'Tuesday', 'WED': 'Wednesday',
        'THU': 'Thursday', 'FRI': 'Friday',
        'MONDAY': 'Monday', 'TUESDAY': 'Tuesday', 'WEDNESDAY': 'Wednesday',
        'THURSDAY': 'Thursday', 'FRIDAY': 'Friday',
    }
    # Matches  "MON At 9:00AM - 10:15AM On H-204"  or  "WED At 10:30AM - 11:45AM On G-208"
    TIME_LOC_RE = re.compile(
        r'(\w+)\s+At\s+(\d{1,2}:\d{2}\s*[AP]M)\s*-\s*(\d{1,2}:\d{2}\s*[AP]M)',
        re.IGNORECASE
    )

    def parse_time_location(cell):
        """Return list of (day_name, start_time, end_time) from a cell string."""
        results = []
        if not cell or str(cell).strip() in ('', 'nan', 'NaN'):
            return results
        for m in TIME_LOC_RE.finditer(str(cell)):
            day = DAY_MAP.get(m.group(1).upper())
            if not day:
                continue
            try:
                start = datetime.datetime.strptime(m.group(2).strip().upper(), '%I:%M%p').time()
                end   = datetime.datetime.strptime(m.group(3).strip().upper(), '%I:%M%p').time()
                results.append((day, start, end))
            except ValueError:
                pass
        return results

    def normalize_cols(df):
        """Rename columns to canonical names regardless of casing/underscores/spaces."""
        col_map = {c.strip().lower(): c for c in df.columns}
        rename  = {}
        for norm, target in {
            'day': 'Day', 'start time': 'Start Time', 'end time': 'End Time',
            'course name': 'Course Name', 'start_time': 'Start Time',
            'end_time': 'End Time', 'course_name': 'Course Name',
        }.items():
            if norm in col_map and col_map[norm] != target and target not in df.columns:
                rename[col_map[norm]] = target
        return df.rename(columns=rename) if rename else df

    # ── read file ──────────────────────────────────────────────────────────
    try:
        def read_df(hdr):
            if file.name.endswith(('.xlsx', '.xls')):
                file.seek(0)
                return pd.read_excel(file, header=hdr)
            elif file.name.endswith('.csv'):
                file.seek(0)
                import io
                content = file.read().decode('utf-8', errors='replace')
                lines = content.splitlines()
                if hdr == 1:
                    lines = lines[1:]
                return pd.read_csv(io.StringIO('\n'.join(lines)))
            return None

        df0 = read_df(0)
        if df0 is None:
            return Response({'error': 'Unsupported file format. Use .xlsx, .xls or .csv'},
                            status=status.HTTP_400_BAD_REQUEST)

        df0 = normalize_cols(df0)
        use_simple = all(c in df0.columns for c in ['Day', 'Start Time', 'End Time'])

        if not use_simple:
            # Try skipping the title row (row 0) and using row 1 as headers
            df1 = read_df(1)
            df1 = normalize_cols(df1)
            use_simple = all(c in df1.columns for c in ['Day', 'Start Time', 'End Time'])
            df = df1
        else:
            df = df0

    except Exception as e:
        return Response({'error': f'Could not read file: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)

    # ── delete old schedule ────────────────────────────────────────────────
    StudentSchedule.objects.filter(student=request.user).delete()
    created_count = 0

    # ══ FORMAT A — simple Day / Start Time / End Time columns ══════════════
    if use_simple:
        for _, row in df.iterrows():
            try:
                raw_start = str(row['Start Time']).strip()
                raw_end   = str(row['End Time']).strip()
                fmt_s = '%H:%M:%S' if raw_start.count(':') == 2 else '%H:%M'
                fmt_e = '%H:%M:%S' if raw_end.count(':')   == 2 else '%H:%M'
                start_time = datetime.datetime.strptime(raw_start, fmt_s).time()
                end_time   = datetime.datetime.strptime(raw_end,   fmt_e).time()
                day = str(row['Day']).strip()
                if day not in ('Monday','Tuesday','Wednesday','Thursday','Friday'):
                    day = DAY_MAP.get(day.upper()[:3], day)
                cname = str(row.get('Course Name', '') or '').strip()
                StudentSchedule.objects.create(
                    student=request.user,
                    day_of_week=day,
                    start_time=start_time,
                    end_time=end_time,
                    course_name=cname,
                    is_recurring=True
                )
                created_count += 1
            except Exception:
                continue

    # ══ FORMAT B — AURAK university export with Time & Location cells ══════
    else:
        # Find column that is named "Time & Location" (case-insensitive) OR
        # any column whose cells predominantly match the time pattern.
        time_cols = [c for c in df.columns
                     if 'time' in str(c).lower() and 'location' in str(c).lower()]
        # Also scan unnamed/extra columns for cells that match the pattern
        for col in df.columns:
            if col in time_cols:
                continue
            sample = df[col].dropna().astype(str).head(10)
            if sample.apply(lambda v: bool(TIME_LOC_RE.search(v))).any():
                time_cols.append(col)

        if not time_cols:
            return Response(
                {'error': (
                    'Could not detect schedule columns. '
                    'Expected either "Day / Start Time / End Time" columns or '
                    '"Time & Location" cells like "MON At 9:00AM - 10:15AM On H-204". '
                    f'Found columns: {list(df.columns)}'
                )},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Determine course name column
        course_col = next(
            (c for c in df.columns if str(c).strip().lower() in ('course title', 'course name', 'course')),
            None
        )

        for _, row in df.iterrows():
            course_name = str(row[course_col]).strip() if course_col and str(row[course_col]) not in ('nan','') else ''
            for col in time_cols:
                for (day, start_time, end_time) in parse_time_location(row[col]):
                    try:
                        StudentSchedule.objects.create(
                            student=request.user,
                            day_of_week=day,
                            start_time=start_time,
                            end_time=end_time,
                            course_name=course_name,
                            is_recurring=True
                        )
                        created_count += 1
                    except Exception:
                        continue

    if created_count == 0:
        return Response(
            {'error': 'No valid schedule rows found. Check that times follow HH:MM or "MON At 9:00AM - 10:15AM" format.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    return Response(
        {'message': f'Successfully uploaded {created_count} schedule entries', 'count': created_count},
        status=status.HTTP_201_CREATED
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def download_meeting_notes(request, appointment_id):
    """
    Download meeting notes file for a completed appointment
    GET /api/advising/appointments/<id>/notes/download/
    """
    appointment = get_object_or_404(Appointment, id=appointment_id, student=request.user)
    
    if appointment.status != 'completed':
        return Response(
            {'error': 'Meeting notes only available for completed appointments'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    if not appointment.meeting_notes_file:
        return Response(
            {'error': 'No meeting notes file attached'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # Return file URL for frontend to download
    return Response({
        'file_url': appointment.meeting_notes_file.url,
        'file_name': appointment.meeting_notes_file.name.split('/')[-1]
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def advisor_cancel_appointment(request, appointment_id):
    """
    Advisor cancels an appointment
    POST /api/advising/advisor/appointments/<id>/cancel/
    Body: {
        "reason": "Emergency meeting"
    }
    """
    advisor = get_advisor_for_user(request.user)
    if not advisor:
        return Response(
            {'error': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    appointment = get_object_or_404(Appointment, id=appointment_id, advisor=advisor)
    
    if appointment.status not in ['confirmed', 'pending', 'reschedule_pending']:
        return Response(
            {'error': 'Cannot cancel this appointment'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    reason = request.data.get('reason', 'Cancelled by advisor')
    appointment.status = 'cancelled'
    appointment.rejection_reason = f"Advisor Cancelled: {reason}"
    appointment.save()
    
    # Send cancellation notification
    try:
        send_appointment_cancellation(appointment, reason)
    except Exception as e:
        print(f"[ADVISOR_CANCEL] Email notification failed: {e}")
    
    return Response({'message': 'Appointment cancelled successfully'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_attendance(request, appointment_id):
    """
    Mark student attendance (Completed or Absent)
    POST /api/advising/advisor/appointments/<id>/mark-attendance/
    Body: {
        "status": "completed" or "absent",
        "notes": "Student reviewed course plan",
        "notes_file": <file> (optional)
    }
    """
    advisor = get_advisor_for_user(request.user)
    if not advisor:
        return Response(
            {'error': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    appointment = get_object_or_404(Appointment, id=appointment_id, advisor=advisor)
    
    if appointment.status not in ['confirmed', 'pending_attendance']:
        return Response(
            {'error': 'Can only mark attendance for confirmed appointments'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    new_status = request.data.get('status', '').lower()
    if new_status not in ['completed', 'absent']:
        return Response(
            {'error': 'Status must be "completed" or "absent"'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    appointment.status = new_status
    appointment.advisor_meeting_notes = request.data.get('notes', '')
    
    # Handle file upload
    if 'notes_file' in request.FILES:
        appointment.meeting_notes_file = request.FILES['notes_file']
    
    appointment.save()
    
    return Response({
        'message': f'Appointment marked as {new_status}',
        'appointment': AppointmentSerializer(appointment).data
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def book_for_student(request):
    """
    Advisor books appointment on behalf of student(s)
    POST /api/advising/advisor/book-for-student/
    Body: {
        "student_name": "John Doe",
        "student_id": "2023001234",
        "student_email": "john@aurak.ac.ae",
        "date": "2026-03-01",
        "time": "10:00",
        "duration": 30,
        "location": "K-136, Building K",
        "reason": "Academic planning",
        "additional_students": ["jane@aurak.ac.ae", "bob@aurak.ac.ae"]
    }
    """
    advisor = get_advisor_for_user(request.user)
    if not advisor:
        return Response(
            {'error': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    # Find or create student user
    from accounts.models import User
    student_email = request.data.get('student_email')
    
    try:
        student = User.objects.get(email=student_email)
    except User.DoesNotExist:
        return Response(
            {'error': f'Student with email {student_email} not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # Parse date and time strings to proper objects
    date_str = request.data.get('date')
    time_str = request.data.get('time')
    
    try:
        appointment_date = datetime.datetime.strptime(date_str, '%Y-%m-%d').date()
        appointment_time = datetime.datetime.strptime(time_str, '%H:%M').time()
    except (ValueError, TypeError) as e:
        return Response(
            {'error': f'Invalid date or time format: {str(e)}'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Create appointment (already confirmed since advisor is booking)
    appointment = Appointment.objects.create(
        student=student,
        advisor=advisor,
        date=appointment_date,
        time=appointment_time,
        duration=request.data.get('duration', 30),
        location=request.data.get('location', 'K-136, Building K'),
        reason=request.data.get('reason'),
        status='confirmed',  # Auto-confirm when advisor books
        colleague_emails=request.data.get('additional_students', []),
        booked_by='Advisor Portal'
    )

    # Persist calendar UID immediately
    from advising.services.calendar_service import generate_appointment_uid
    if not appointment.calendar_uid:
        appointment.calendar_uid = generate_appointment_uid(appointment)
        appointment.save(update_fields=["calendar_uid"])

    # Reload from DB so all fields are proper Python types (avoids naive/aware datetime issues)
    appointment = Appointment.objects.select_related('student', 'advisor__user').get(pk=appointment.pk)

    # Send confirmed ICS invite to both student and advisor
    try:
        send_advisor_booked_appointment(appointment)
    except Exception as e:
        print(f"[BOOK_FOR_STUDENT] Email notification failed: {e}")

    serializer = AppointmentSerializer(appointment)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def advisor_settings(request):
    """
    Get or set advisor working hours configuration
    GET /api/advising/advisor/settings/
    POST /api/advising/advisor/settings/
    Body: {
        "start_time": "09:00",
        "end_time": "16:00"
    }
    """
    advisor = get_advisor_for_user(request.user)
    if not advisor:
        return Response(
            {'error': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    # Get current academic week
    week_number = datetime.date.today().isocalendar()[1]
    
    if request.method == 'GET':
        # Get current settings
        try:
            schedule = AdvisorSchedule.objects.get(advisor=advisor, week_number=week_number)
            serializer = AdvisorScheduleSerializer(schedule)
            return Response(serializer.data)
        except AdvisorSchedule.DoesNotExist:
            # Return defaults
            return Response({
                'advisor': advisor.id,
                'week_number': week_number,
                'start_time': '09:00',
                'end_time': '16:00',
                'is_locked': False
            })
    
    elif request.method == 'POST':
        # Check if already locked
        try:
            schedule = AdvisorSchedule.objects.get(advisor=advisor, week_number=week_number)
            if schedule.is_locked:
                return Response(
                    {'error': 'Working hours are locked for this week'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        except AdvisorSchedule.DoesNotExist:
            schedule = None
        
        # Update or create
        start_time = request.data.get('start_time')
        end_time = request.data.get('end_time')
        
        if schedule:
            schedule.start_time = start_time
            schedule.end_time = end_time
            schedule.is_locked = request.data.get('lock', False)
            schedule.save()
        else:
            schedule = AdvisorSchedule.objects.create(
                advisor=advisor,
                week_number=week_number,
                start_time=start_time,
                end_time=end_time,
                is_locked=request.data.get('lock', False)
            )
        
        serializer = AdvisorScheduleSerializer(schedule)
        return Response(serializer.data)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def leave_management(request):
    """
    Manage advisor leave applications
    GET /api/advising/advisor/leaves/ - Get all leaves
    POST /api/advising/advisor/leaves/ - Apply for leave
    Body: {
        "start_date": "2026-03-01",
        "end_date": "2026-03-05",
        "reason": "Medical leave",
        "substitute_advisor_id": 2,
        "proof_document": <file> (optional)
    }
    """
    advisor = get_advisor_for_user(request.user)
    if not advisor:
        return Response(
            {'error': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    if request.method == 'GET':
        # Get all leaves for this advisor
        leaves = AdvisorLeave.objects.filter(advisor=advisor).order_by('-start_date')
        serializer = AdvisorLeaveSerializer(leaves, many=True)
        return Response(serializer.data)
    
    elif request.method == 'POST':
        # Apply for leave
        start_date = datetime.datetime.strptime(request.data.get('start_date'), '%Y-%m-%d').date()
        end_date = datetime.datetime.strptime(request.data.get('end_date'), '%Y-%m-%d').date()
        
        # Check total leave days (max 14 days per year — includes pending + approved)
        from django.db import models as db_models
        total_leaves = AdvisorLeave.objects.filter(
            advisor=advisor,
            status__in=('approved', 'pending'),
            start_date__year=datetime.date.today().year
        ).aggregate(total=db_models.Sum('total_days'))['total'] or 0
        
        new_leave_days = (end_date - start_date).days + 1
        
        if total_leaves + new_leave_days > 14:
            return Response(
                {'error': f'Leave limit exceeded. Used: {total_leaves} days, Requesting: {new_leave_days} days, Limit: 14 days'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get substitute advisor
        substitute_id = request.data.get('substitute_advisor_id')
        substitute = None
        if substitute_id:
            substitute = get_object_or_404(Advisor, id=substitute_id)
        
        # Create leave application
        leave = AdvisorLeave.objects.create(
            advisor=advisor,
            start_date=start_date,
            end_date=end_date,
            reason=request.data.get('reason', ''),
            status='approved',  # Auto-approve (as in Streamlit app)
            substitute_advisor=substitute
        )
        
        # Handle proof document
        if 'proof_document' in request.FILES:
            leave.proof_document = request.FILES['proof_document']
            leave.save()
        
        serializer = AdvisorLeaveSerializer(leave)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_advisor_busy_slots(request):
    """
    Get all busy slots for logged-in advisor
    GET /api/advising/advisor/busy-slots/
    """
    advisor = get_advisor_for_user(request.user)
    if not advisor:
        return Response(
            {'error': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    # Get future busy slots
    busy_slots = AdvisorBusySlot.objects.filter(
        advisor=advisor,
        date__gte=datetime.date.today()
    ).order_by('date', 'start_time')
    
    serializer = AdvisorBusySlotSerializer(busy_slots, many=True)
    return Response(serializer.data)

@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_advisor_busy_slot(request, slot_id):
    """
    Delete a specific advisor busy slot
    DELETE /api/advising/advisor/busy-slots/<slot_id>/
    """
    advisor = get_advisor_for_user(request.user)
    if not advisor:
        return Response(
            {'error': 'Not authorized as advisor'},
            status=status.HTTP_403_FORBIDDEN
        )
    slot = get_object_or_404(AdvisorBusySlot, id=slot_id, advisor=advisor)
    slot.delete()
    return Response({'message': 'Busy slot deleted successfully'}, status=status.HTTP_200_OK)


# ========================================
# STUDENT BUSY SLOT APIS (One-time events)
# ========================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def student_busy_slots(request):
    """
    GET  /api/advising/student-busy-slots/ — list student's one-time events
    POST /api/advising/student-busy-slots/ — add a new one-time event
    Body: { date, start_time, end_time, event_name, notes (optional) }
    """
    if request.method == 'GET':
        slots = StudentBusySlot.objects.filter(
            student=request.user
        ).order_by('date', 'start_time')
        serializer = StudentBusySlotSerializer(slots, many=True)
        return Response(serializer.data)

    # POST
    serializer = StudentBusySlotSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save(student=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_student_busy_slot(request, slot_id):
    """
    DELETE /api/advising/student-busy-slots/<slot_id>/
    """
    slot = get_object_or_404(StudentBusySlot, id=slot_id, student=request.user)
    slot.delete()
    return Response({'message': 'Event deleted successfully'}, status=status.HTTP_200_OK)


# ========================================
# AUTOMATED REMINDERS
# ========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def trigger_reminders(request):
    """
    POST /api/advising/reminders/trigger/
    Sends 24-hour reminder emails for all confirmed appointments
    within the next 24 hours that haven't been reminded yet.
    Called automatically when the frontend loads (advisor or student).
    """
    sent = send_all_pending_reminders()
    return Response({'message': f'{sent} reminder(s) sent.', 'count': sent})


# ========================================
# RSVP CALENDAR SYNC
# ========================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def sync_rsvp(request):
    """
    POST /api/advising/rsvp/sync/
    Polls the advising inbox for calendar Accept/Decline replies.
    • Accepted  → log only
    • Declined  → cancel appointment + send ICS CANCEL to both parties
    """
    stats = sync_rsvp_from_inbox()
    return Response({
        'message': 'RSVP sync complete',
        'processed': stats['processed'],
        'accepted':  stats['accepted'],
        'declined':  stats['declined'],
        'errors':    stats['errors'],
    })