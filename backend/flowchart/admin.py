from django.contrib import admin
from .models import Schedule, Course, CoursePrerequisite, CourseCorequisite


@admin.register(Schedule)
class ScheduleAdmin(admin.ModelAdmin):
    list_display = ['academic_year', 'major', 'created_at']
    list_filter = ['major', 'academic_year']
    search_fields = ['academic_year']
    ordering = ['-academic_year', 'major']


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ['code', 'title', 'credits', 'year', 'semester']
    list_filter = ['year', 'semester']
    search_fields = ['code', 'title']


@admin.register(CoursePrerequisite)
class CoursePrerequisiteAdmin(admin.ModelAdmin):
    list_display = ['course', 'prerequisite_logic']
    search_fields = ['course__code']


@admin.register(CourseCorequisite)
class CourseCorequisiteAdmin(admin.ModelAdmin):
    list_display = ['course', 'corequisite_course']
    search_fields = ['course__code', 'corequisite_course__code']
