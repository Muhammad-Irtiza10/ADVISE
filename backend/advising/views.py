from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.shortcuts import get_object_or_404
import datetime

from .models import (
    Advisor, Appointment, AdvisorSchedule, AdvisorBusySlot,
    AdvisorLeave, PublicHoliday, StudentSchedule
)
from .serializers import (
    AdvisorSerializer, AppointmentSerializer, AppointmentCreateSerializer,
    AdvisorScheduleSerializer, AdvisorBusySlotSerializer, AdvisorLeaveSerializer,
    PublicHolidaySerializer, StudentScheduleSerializer, AdvisorBasicSerializer
)
from .services.slot_service import (
    generate_available_slots, validate_appointment_slot,
    get_substitute_advisor, is_advisor_on_leave, is_public_holiday
)
from .services.email_service import (
    send_appointment_confirmation, send_appointment_notification_to_advisor,
    send_appointment_cancellation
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
    """Get the assigned advisor for the logged-in student"""
    student = request.user
    advisor = get_assigned_advisor_for_student(student)
    
    if not advisor:
        return Response(
            {'message': 'No advisor assigned'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    serializer = AdvisorBasicSerializer(advisor)
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_available_slots(request):
    """Get available appointment slots"""
    advisor_id = request.query_params.get('advisor_id')
    date_str = request.query_params.get('date')
    duration = int(request.query_params.get('duration', 15))
    
    if not advisor_id or not date_str:
        return Response(
            {'message': 'advisor_id and date are required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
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
    
    slots = generate_available_slots(
        advisor, date_obj, duration, student=request.user, buffer_hours=3
    )
    
    return Response({
        'slots': slots,
        'advisor_id': advisor.id,
        'advisor_name': advisor.user.get_full_name(),
        'is_substitute': substitute is not None
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def book_appointment(request):
    """Book a new appointment"""
    data = request.data.copy()
    data['student_id'] = request.user.id
    data['booked_by'] = 'Student Portal'
    
    serializer = AppointmentCreateSerializer(data=data)
    
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    # Validate slot availability
    advisor = Advisor.objects.get(id=data['advisor_id'])
    date_obj = datetime.datetime.strptime(data['date'], '%Y-%m-%d').date()
    time_obj = datetime.datetime.strptime(data['time'], '%H:%M').time()
    duration = data.get('duration', 15)
    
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
    
    # Send notification to advisor
    send_appointment_notification_to_advisor(appointment)
    
    return Response(
        {
            'message': 'Appointment request submitted successfully',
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
    """Cancel a pending/confirmed appointment"""
    appointment = get_object_or_404(Appointment, id=appointment_id, student=request.user)
    
    if appointment.status not in ['pending', 'confirmed', 'reschedule_pending']:
        return Response(
            {'message': 'Cannot cancel this appointment'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    appointment.status = 'cancelled'
    appointment.rejection_reason = request.data.get('reason', 'Cancelled by student')
    appointment.save()
    
    # Send cancellation email
    send_appointment_cancellation(appointment, appointment.rejection_reason)
    
    return Response({'message': 'Appointment cancelled successfully'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def submit_feedback(request, appointment_id):
    """Submit feedback for a completed appointment"""
    appointment = get_object_or_404(Appointment, id=appointment_id, student=request.user)
    
    if appointment.status != 'completed':
        return Response(
            {'message': 'Can only submit feedback for completed appointments'},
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
    
    if appointment.status != 'pending':
        return Response(
            {'message': 'Can only approve pending appointments'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    appointment.status = 'confirmed'
    appointment.save()
    
    # Send confirmation to student
    send_appointment_confirmation(appointment)
    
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
    
    if appointment.status != 'pending':
        return Response(
            {'message': 'Can only reject pending appointments'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    reason = request.data.get('reason', 'Advisor unavailable')
    
    appointment.status = 'rejected'
    appointment.rejection_reason = reason
    appointment.save()
    
    # Send rejection notification
    send_appointment_cancellation(appointment, reason)
    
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
