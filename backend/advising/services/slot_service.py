"""
Slot Availability Logic - Calculate available appointment time slots
"""
import datetime
from django.db.models import Q
from ..models import (
    Advisor, Appointment, AdvisorSchedule, AdvisorBusySlot,
    AdvisorLeave, PublicHoliday, StudentSchedule, StudentBusySlot
)

# Post-class/event transition time before a student can start an appointment.
STUDENT_POST_BUSY_BUFFER_MINUTES = 15

DAY_NAME_VARIANTS = {
    'Monday': ['Monday', 'Mon', 'MON'],
    'Tuesday': ['Tuesday', 'Tue', 'Tues', 'TUE', 'TUES'],
    'Wednesday': ['Wednesday', 'Wed', 'WED'],
    'Thursday': ['Thursday', 'Thu', 'Thur', 'Thurs', 'THU', 'THUR', 'THURS'],
    'Friday': ['Friday', 'Fri', 'FRI'],
}


def build_day_lookup_q(day_name):
    """Build a tolerant weekday matcher for legacy/imported schedule values."""
    variants = DAY_NAME_VARIANTS.get(day_name, [day_name])
    query = Q()
    for value in variants:
        query |= Q(day_of_week__iexact=value)
    return query


def is_public_holiday(date_obj):
    """Check if given date is a public holiday"""
    try:
        holiday = PublicHoliday.objects.get(date=date_obj)
        return holiday.label
    except PublicHoliday.DoesNotExist:
        return None


def is_advisor_on_leave(advisor, date_obj):
    """Check if advisor is on approved leave for given date"""
    leaves = AdvisorLeave.objects.filter(
        advisor=advisor,
        status='approved',
        start_date__lte=date_obj,
        end_date__gte=date_obj
    )
    return leaves.exists()


def get_substitute_advisor(advisor, date_obj):
    """Get substitute advisor if the main advisor is on leave"""
    try:
        leave = AdvisorLeave.objects.get(
            advisor=advisor,
            status='approved',
            start_date__lte=date_obj,
            end_date__gte=date_obj
        )
        return leave.substitute_advisor
    except AdvisorLeave.DoesNotExist:
        return None


def get_advisor_working_hours(advisor, date_obj=None):
    """
    Get advisor's working hours.
    Returns (start_time, end_time) tuple
    Default: 9:00 AM to 4:00 PM
    """
    if date_obj:
        # Get ISO week number
        week_number = date_obj.isocalendar()[1]
        
        try:
            schedule = AdvisorSchedule.objects.get(advisor=advisor, week_number=week_number)
            return (schedule.start_time, schedule.end_time)
        except AdvisorSchedule.DoesNotExist:
            pass
    
    # Default working hours
    return (datetime.time(9, 0), datetime.time(16, 0))


def get_advisor_busy_times(advisor, date_obj):
    """
    Get all busy times for advisor on given date.
    Returns list of (start_time, end_time) tuples
    """
    busy_slots = []
    
    # 1. Existing appointments
    appointments = Appointment.objects.filter(
        advisor=advisor,
        date=date_obj,
        status__in=['confirmed', 'pending', 'reschedule_pending', 'completed']
    )
    
    for appt in appointments:
        end_time = (
            datetime.datetime.combine(date_obj, appt.time) +
            datetime.timedelta(minutes=appt.duration)
        ).time()
        busy_slots.append((appt.time, end_time))
    
    # 2. Ad-hoc busy slots
    adhoc_slots = AdvisorBusySlot.objects.filter(
        advisor=advisor,
        date=date_obj
    )
    
    for slot in adhoc_slots:
        busy_slots.append((slot.start_time, slot.end_time))
    
    return busy_slots


def get_student_busy_times(student, date_obj):
    """
    Get student's busy times (class schedule + one-time events + existing appointments).
    Returns list of (start_time, end_time) tuples
    """
    busy_slots = []
    
    # 1. Class schedule (recurring weekly)
    day_name = date_obj.strftime("%A")
    classes = StudentSchedule.objects.filter(
        build_day_lookup_q(day_name),
        student=student,
        is_recurring=True
    )
    for cls in classes:
        buffered_end = add_minutes_to_time(cls.end_time, STUDENT_POST_BUSY_BUFFER_MINUTES)
        busy_slots.append((cls.start_time, buffered_end))
    
    # 2. One-time busy slots (e.g. club meetings, lab sessions added manually)
    one_time = StudentBusySlot.objects.filter(
        student=student,
        date=date_obj
    )
    for slot in one_time:
        buffered_end = add_minutes_to_time(slot.end_time, STUDENT_POST_BUSY_BUFFER_MINUTES)
        busy_slots.append((slot.start_time, buffered_end))

    # 3. Existing appointments
    appointments = Appointment.objects.filter(
        student=student,
        date=date_obj,
        status__in=['confirmed', 'pending', 'reschedule_pending', 'completed']
    )
    for appt in appointments:
        end_time = (
            datetime.datetime.combine(date_obj, appt.time) +
            datetime.timedelta(minutes=appt.duration)
        ).time()
        busy_slots.append((appt.time, end_time))
    
    return busy_slots


def time_to_minutes(time_obj):
    """Convert time object to minutes since midnight"""
    return time_obj.hour * 60 + time_obj.minute


def minutes_to_time(minutes):
    """Convert minutes since midnight to time object"""
    hours = minutes // 60
    mins = minutes % 60
    return datetime.time(hours, mins)


def add_minutes_to_time(time_obj, minutes_to_add):
    """Add minutes to a time and clamp within the same day."""
    total_minutes = min(time_to_minutes(time_obj) + minutes_to_add, (24 * 60) - 1)
    return minutes_to_time(total_minutes)


def time_slots_overlap(slot1, slot2):
    """Check if two time slots overlap"""
    start1, end1 = slot1
    start2, end2 = slot2
    
    start1_min = time_to_minutes(start1)
    end1_min = time_to_minutes(end1)
    start2_min = time_to_minutes(start2)
    end2_min = time_to_minutes(end2)
    
    return not (end1_min <= start2_min or end2_min <= start1_min)


def generate_available_slots(advisor, date_obj, duration_minutes=15, student=None, buffer_hours=0):
    """
    Generate available time slots for booking.
    
    Args:
        advisor: Advisor object
        date_obj: Date to check
        duration_minutes: Appointment duration (default 15)
        student: Optional User object for student conflict checking
        buffer_hours: Minimum hours in advance (default 0, can set to 3)
    
    Returns:
        list: Available time slots as strings (e.g., ["09:00", "09:15", ...])
    """
    # Check if weekend
    if date_obj.weekday() >= 5:  # Saturday=5, Sunday=6
        return []
    
    # Check if public holiday
    if is_public_holiday(date_obj):
        return []
    
    # Check if advisor on leave
    if is_advisor_on_leave(advisor, date_obj):
        return []
    
    # Get working hours
    start_time, end_time = get_advisor_working_hours(advisor, date_obj)
    
    # Apply buffer (e.g., 3 hours in advance)
    now = datetime.datetime.now()
    if date_obj == now.date():
        buffer_time = (now + datetime.timedelta(hours=buffer_hours)).time()
        if time_to_minutes(buffer_time) > time_to_minutes(start_time):
            start_time = buffer_time
    
    # Get busy times
    advisor_busy = get_advisor_busy_times(advisor, date_obj)
    student_busy = get_student_busy_times(student, date_obj) if student else []
    
    # Generate all possible slots
    available_slots = []
    start_minutes = time_to_minutes(start_time)
    end_minutes = time_to_minutes(end_time)
    
    current_minutes = start_minutes
    
    while current_minutes + duration_minutes <= end_minutes:
        slot_start = minutes_to_time(current_minutes)
        slot_end = minutes_to_time(current_minutes + duration_minutes)
        
        slot_tuple = (slot_start, slot_end)
        
        # Check if slot conflicts with any busy time
        is_available = True
        
        for busy_slot in advisor_busy + student_busy:
            if time_slots_overlap(slot_tuple, busy_slot):
                is_available = False
                break
        
        if is_available:
            available_slots.append(slot_start.strftime("%H:%M"))
        
        current_minutes += 15  # Move to next 15-minute interval
    
    return available_slots


def get_total_leave_days_taken(advisor):
    """Calculate total approved leave days for an advisor"""
    leaves = AdvisorLeave.objects.filter(
        advisor=advisor,
        status='approved'
    )
    
    total_days = sum(leave.total_days for leave in leaves)
    return total_days


def validate_appointment_slot(advisor, date_obj, time_obj, duration_minutes, student=None):
    """
    Validate if a specific time slot is available.
    
    Returns:
        (bool, str): (is_valid, error_message)
    """
    # Check weekend
    if date_obj.weekday() >= 5:
        return (False, "Cannot book on weekends")
    
    # Check public holiday
    holiday = is_public_holiday(date_obj)
    if holiday:
        return (False, f"Cannot book on public holiday: {holiday}")
    
    # Check if advisor on leave
    if is_advisor_on_leave(advisor, date_obj):
        return (False, "Advisor is on leave")
    
    # Check if slot is available
    available_slots = generate_available_slots(advisor, date_obj, duration_minutes, student)
    time_str = time_obj.strftime("%H:%M")
    
    if time_str not in available_slots:
        return (False, "This time slot is not available")
    
    return (True, "")
