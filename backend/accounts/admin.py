from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, Program

@admin.register(Program)
class ProgramAdmin(admin.ModelAdmin):
    list_display = ['code', 'name']
    search_fields = ['code', 'name']

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ['email', 'student_id', 'first_name', 'last_name', 'program', 'year_of_study', 'is_email_verified']
    list_filter = ['is_email_verified', 'program', 'year_of_study']
    search_fields = ['email', 'student_id', 'first_name', 'last_name']
    
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Student Information', {
            'fields': ('student_id', 'program', 'year_of_study', 'is_email_verified')
        }),
    )
    
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ('Student Information', {
            'fields': ('email', 'student_id', 'program', 'year_of_study')
        }),
    )
