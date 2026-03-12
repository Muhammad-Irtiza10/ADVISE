from django.db import models
from django.conf import settings
from accounts.models import User
import datetime

# ===== ADVISOR MODEL =====
class Advisor(models.Model):
    """Advisor profiles linked to User accounts"""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='advisor_profile')
    department = models.CharField(max_length=200)
    bio = models.TextField(blank=True, null=True)
    office_location = models.CharField(max_length=100, default="K-136, Building K")
    is_active = models.BooleanField(default=True)
    
    # Major assignment - which majors this advisor handles
    assigned_majors = models.JSONField(default=list, blank=True)  # ["Computer Engineering", "Computer Science"]
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"{self.user.get_full_name()} - {self.department}"
    
    class Meta:
        db_table = 'advising_advisor'


# ===== APPOINTMENT MODEL =====
class Appointment(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('confirmed', 'Confirmed'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('rejected', 'Rejected'),
        ('reschedule_pending', 'Reschedule Pending'),
        ('absent', 'Absent'),
        ('pending_attendance', 'Pending Attendance'),
    ]
    
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='appointments_as_student')
    advisor = models.ForeignKey(Advisor, on_delete=models.CASCADE, related_name='appointments')
    
    date = models.DateField()
    time = models.TimeField()
    duration = models.IntegerField(default=15)  # Minutes
    
    status = models.CharField(max_length=25, choices=STATUS_CHOICES, default='pending')
    location = models.CharField(max_length=200, default="K-136, Building K")  # Or Teams link
    
    # Reason and notes
    reason = models.TextField(help_text="Purpose of appointment")
    rejection_reason = models.TextField(blank=True, null=True)
    advisor_meeting_notes = models.TextField(blank=True, null=True)
    meeting_notes_file = models.FileField(upload_to='meeting_notes/', blank=True, null=True)
    
    # Additional attendees
    colleague_emails = models.JSONField(default=list, blank=True)  # For group sessions
    
    # Feedback (submitted by student after completion)
    feedback_rating = models.IntegerField(default=0, help_text="1-5 stars")
    feedback_comment = models.TextField(blank=True, null=True)
    
    # System tracking
    reminder_sent = models.BooleanField(default=False)
    booked_by = models.CharField(max_length=100, default="Student Portal")  # Or "Advisor Portal", "Copilot Agent"
    cancelled_by = models.CharField(max_length=20, blank=True, null=True, choices=[('student', 'Student'), ('advisor', 'Advisor')])  # Who cancelled
    calendar_uid = models.CharField(max_length=200, blank=True, null=True, unique=True)  # ICS UID
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"{self.student.get_full_name()} with {self.advisor.user.get_full_name()} on {self.date} at {self.time}"
    
    class Meta:
        db_table = 'advising_appointment'
        ordering = ['-date', '-time']
        indexes = [
            models.Index(fields=['student', 'status']),
            models.Index(fields=['advisor', 'date']),
        ]


# ===== ADVISOR SCHEDULE MODEL (Weekly working hours) =====
class AdvisorSchedule(models.Model):
    advisor = models.ForeignKey(Advisor, on_delete=models.CASCADE, related_name='schedules')
    week_number = models.IntegerField(help_text="Academic week number")
    
    start_time = models.TimeField(default=datetime.time(9, 0))
    end_time = models.TimeField(default=datetime.time(16, 0))
    
    is_locked = models.BooleanField(default=False, help_text="Cannot modify during current week")
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"{self.advisor.user.get_full_name()} - Week {self.week_number}"
    
    class Meta:
        db_table = 'advising_advisor_schedule'
        unique_together = ['advisor', 'week_number']


# ===== ADVISOR BUSY SLOT MODEL (One-time blocks) =====
class AdvisorBusySlot(models.Model):
    advisor = models.ForeignKey(Advisor, on_delete=models.CASCADE, related_name='busy_slots')
    
    date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    
    event_type = models.CharField(max_length=100, help_text="e.g., Research Meeting, Conference, Dentist")
    notes = models.TextField(blank=True, null=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.advisor.user.get_full_name()} - {self.event_type} on {self.date}"
    
    class Meta:
        db_table = 'advising_advisor_busy_slot'
        ordering = ['date', 'start_time']


# ===== ADVISOR LEAVE MODEL =====
class AdvisorLeave(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]
    
    advisor = models.ForeignKey(Advisor, on_delete=models.CASCADE, related_name='leaves')
    
    start_date = models.DateField()
    end_date = models.DateField()
    reason = models.TextField()
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    proof_document = models.FileField(upload_to='leave_documents/', blank=True, null=True)
    
    substitute_advisor = models.ForeignKey(
        Advisor, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True, 
        related_name='substitute_leaves',
        help_text="Advisor covering during leave"
    )
    
    admin_notes = models.TextField(blank=True, null=True)
    total_days = models.IntegerField(default=0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def save(self, *args, **kwargs):
        # Auto-calculate total days
        if self.start_date and self.end_date:
            delta = self.end_date - self.start_date
            self.total_days = delta.days + 1
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.advisor.user.get_full_name()} - {self.start_date} to {self.end_date}"
    
    class Meta:
        db_table = 'advising_advisor_leave'
        ordering = ['-start_date']


# ===== PUBLIC HOLIDAY MODEL =====
class PublicHoliday(models.Model):
    date = models.DateField(unique=True)
    label = models.CharField(max_length=100, help_text="e.g., Eid Al Fitr, National Day")
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.label} - {self.date}"
    
    class Meta:
        db_table = 'advising_public_holiday'
        ordering = ['date']


# ===== STUDENT SCHEDULE MODEL (Class schedule to avoid conflicts) =====
class StudentSchedule(models.Model):
    DAY_CHOICES = [
        ('Monday', 'Monday'),
        ('Tuesday', 'Tuesday'),
        ('Wednesday', 'Wednesday'),
        ('Thursday', 'Thursday'),
        ('Friday', 'Friday'),
    ]
    
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='class_schedules')
    
    day_of_week = models.CharField(max_length=10, choices=DAY_CHOICES)
    start_time = models.TimeField()
    end_time = models.TimeField()
    
    SCHEDULE_TYPE_CHOICES = [
        ('class', 'Class Schedule'),
        ('other', 'Other Weekly Commitment'),
    ]

    course_name = models.CharField(max_length=200, blank=True, null=True)
    is_recurring = models.BooleanField(default=True, help_text="Recurring weekly commitment")
    schedule_type = models.CharField(
        max_length=10,
        choices=SCHEDULE_TYPE_CHOICES,
        default='class',
        help_text="Type of weekly commitment: class or other (e.g., tutoring)"
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.student.get_full_name()} - {self.day_of_week} {self.start_time}-{self.end_time}"
    
    class Meta:
        db_table = 'advising_student_schedule'
        ordering = ['day_of_week', 'start_time']


# ===== STUDENT BUSY SLOT MODEL (One-time non-recurring events) =====
class StudentBusySlot(models.Model):
    """One-time events that block student availability for a specific date"""
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='student_busy_slots'
    )
    date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    event_name = models.CharField(max_length=200, help_text="e.g., Club Meeting, Lab Session")
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.student.get_full_name()} - {self.event_name} on {self.date}"

    class Meta:
        db_table = 'advising_student_busy_slot'
        ordering = ['date', 'start_time']
