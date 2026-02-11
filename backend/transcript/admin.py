"""
Transcript Admin Configuration
"""

from django.contrib import admin
from .models import Transcript, CourseRecord


class CourseRecordInline(admin.TabularInline):
    """
    Inline display of course records within transcript.
    """
    model = CourseRecord
    extra = 0
    fields = ['course_code', 'course_title', 'credits', 'grade', 'status', 'term']
    readonly_fields = ['course_code', 'course_title', 'credits', 'grade', 'term']


@admin.register(Transcript)
class TranscriptAdmin(admin.ModelAdmin):
    """
    Admin panel for transcripts.
    """
    list_display = [
        'user',
        'student_name',
        'program_name',
        'uploaded_at',
        'course_count',
    ]
    list_filter = ['uploaded_at', 'program_name']
    search_fields = ['user__email', 'student_name', 'user__student_id']
    readonly_fields = ['uploaded_at', 'updated_at']
    inlines = [CourseRecordInline]
    
    def course_count(self, obj):
        return obj.courses.count()
    course_count.short_description = 'Courses'


@admin.register(CourseRecord)
class CourseRecordAdmin(admin.ModelAdmin):
    """
    Admin panel for course records.
    """
    list_display = [
        'course_code',
        'course_title',
        'credits',
        'grade',
        'status',
        'term',
        'transcript',
    ]
    list_filter = ['status', 'term']
    search_fields = ['course_code', 'course_title', 'transcript__user__email']
