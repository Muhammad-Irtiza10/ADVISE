from django.contrib import admin
from .models import (
    Advisor, Appointment, AdvisorSchedule, AdvisorBusySlot,
    AdvisorLeave, PublicHoliday, StudentSchedule
)


@admin.register(Advisor)
class AdvisorAdmin(admin.ModelAdmin):
    list_display = ['user', 'department', 'is_active', 'created_at']
    list_filter = ['is_active', 'department']
    search_fields = ['user__email', 'user__first_name', 'user__last_name', 'department']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ['student', 'advisor', 'date', 'time', 'duration', 'status', 'booked_by']
    list_filter = ['status', 'date', 'advisor']
    search_fields = ['student__email', 'student__first_name', 'advisor__user__email']
    readonly_fields = ['created_at', 'updated_at', 'calendar_uid']
    date_hierarchy = 'date'


@admin.register(AdvisorSchedule)
class AdvisorScheduleAdmin(admin.ModelAdmin):
    list_display = ['advisor', 'week_number', 'start_time', 'end_time', 'is_locked']
    list_filter = ['is_locked', 'advisor']
    search_fields = ['advisor__user__email']


@admin.register(AdvisorBusySlot)
class AdvisorBusySlotAdmin(admin.ModelAdmin):
    list_display = ['advisor', 'date', 'start_time', 'end_time', 'event_type']
    list_filter = ['date', 'advisor']
    search_fields = ['advisor__user__email', 'event_type']
    date_hierarchy = 'date'


@admin.register(AdvisorLeave)
class AdvisorLeaveAdmin(admin.ModelAdmin):
    list_display = ['advisor', 'start_date', 'end_date', 'total_days', 'status', 'substitute_advisor']
    list_filter = ['status', 'start_date']
    search_fields = ['advisor__user__email', 'reason']
    readonly_fields = ['created_at', 'updated_at', 'total_days']
    date_hierarchy = 'start_date'


@admin.register(PublicHoliday)
class PublicHolidayAdmin(admin.ModelAdmin):
    list_display = ['date', 'label']
    list_filter = ['date']
    search_fields = ['label']
    date_hierarchy = 'date'


@admin.register(StudentSchedule)
class StudentScheduleAdmin(admin.ModelAdmin):
    list_display = ['student', 'day_of_week', 'start_time', 'end_time', 'course_name', 'is_recurring']
    list_filter = ['day_of_week', 'is_recurring']
    search_fields = ['student__email', 'course_name']
