"""
Extended views for advising app - Missing features from Streamlit app
Add these to the main views.py file
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Q
import datetime

from .models import (
    Advisor, Appointment, AdvisorSchedule, AdvisorBusySlot,
    AdvisorLeave, PublicHoliday, StudentSchedule
)
from .serializers import (
    AppointmentSerializer, AdvisorScheduleSerializer,
    AdvisorLeaveSerializer, StudentScheduleSerializer
)
from .services.email_service import (
    send_appointment_confirmation, send_appointment_cancellation,
    send_appointment_notification_to_advisor
)


# ========================================
# STUDENT APIS - MISSING FEATURES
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
    appt_datetime = datetime.datetime.combine(appointment.date, appointment.time)
    if timezone.now() >= appt_datetime - datetime.timedelta(minutes=15):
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
    
    # Send notification
    send_appointment_notification_to_advisor(new_appointment)
    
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
    Upload schedule file (Excel/CSV) and bulk create schedules
    POST /api/advising/student-schedule/upload/
    Body: multipart/form-data with 'file' field
    Expected columns: Day, Start Time, End Time, Course Name (optional)
    """
    import pandas as pd
    
    if 'file' not in request.FILES:
        return Response(
            {'error': 'No file uploaded'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    file = request.FILES['file']
    
    try:
        # Read file with pandas
        if file.name.endswith('.xlsx') or file.name.endswith('.xls'):
            df = pd.read_excel(file)
        elif file.name.endswith('.csv'):
            df = pd.read_csv(file)
        else:
            return Response(
                {'error': 'Unsupported file format. Please upload Excel or CSV'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate required columns
        required_cols = ['Day', 'Start Time', 'End Time']
        if not all(col in df.columns for col in required_cols):
            return Response(
                {'error': f'Missing required columns: {required_cols}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Delete existing schedules for this student
        StudentSchedule.objects.filter(student=request.user).delete()
        
        # Create new schedules
        created_count = 0
        for _, row in df.iterrows():
            try:
                # Parse time strings
                start_time = datetime.datetime.strptime(str(row['Start Time']), '%H:%M').time()
                end_time = datetime.datetime.strptime(str(row['End Time']), '%H:%M').time()
                
                StudentSchedule.objects.create(
                    student=request.user,
                    day_of_week=str(row['Day']).strip(),
                    start_time=start_time,
                    end_time=end_time,
                    course_name=row.get('Course Name', ''),
                    is_recurring=True
                )
                created_count += 1
            except Exception as e:
                continue  # Skip invalid rows
        
        return Response({
            'message': f'Successfully uploaded {created_count} schedule entries',
            'count': created_count
        }, status=status.HTTP_201_CREATED)
    
    except Exception as e:
        return Response(
            {'error': f'Error processing file: {str(e)}'},
            status=status.HTTP_400_BAD_REQUEST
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


# ========================================
# ADVISOR APIS - MISSING FEATURES
# ========================================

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
    send_appointment_cancellation(appointment, reason)
    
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
    
    # Create appointment (already confirmed since advisor is booking)
    appointment = Appointment.objects.create(
        student=student,
        advisor=advisor,
        date=request.data.get('date'),
        time=request.data.get('time'),
        duration=request.data.get('duration', 30),
        location=request.data.get('location', 'K-136, Building K'),
        reason=request.data.get('reason'),
        status='confirmed',  # Auto-confirm when advisor books
        colleague_emails=request.data.get('additional_students', []),
        booked_by='Advisor Portal'
    )
    
    # Send confirmation to student
    send_appointment_confirmation(appointment)
    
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
        
        # Check total leave days (max 14 days per year)
        total_leaves = AdvisorLeave.objects.filter(
            advisor=advisor,
            status='approved',
            start_date__year=datetime.date.today().year
        ).aggregate(total=models.Sum('total_days'))['total'] or 0
        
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


def get_advisor_for_user(user):
    """Helper function to get Advisor object for a user"""
    try:
        return Advisor.objects.get(user=user, is_active=True)
    except Advisor.DoesNotExist:
        return None
