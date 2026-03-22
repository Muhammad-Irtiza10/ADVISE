# -*- coding: utf-8 -*-
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.utils.html import format_html
from .models import User, Program


@admin.register(Program)
class ProgramAdmin(admin.ModelAdmin):
    list_display = ['code', 'name']
    search_fields = ['code', 'name']


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    # ── List view ──────────────────────────────────────────────────────────
    list_display  = ['email', 'first_name', 'last_name', 'user_type_badge',
                     'student_id', 'program', 'is_email_verified', 'is_active']
    list_filter   = ['user_type', 'is_email_verified', 'is_active', 'program']
    search_fields = ['email', 'student_id', 'first_name', 'last_name']
    ordering      = ['email']

    def user_type_badge(self, obj):
        colours = {
            'student': '#2563eb',   # blue
            'advisor': '#16a34a',   # green
            'manager': '#dc2626',   # red
            'admin': '#7c3aed',     # violet
        }
        colour = colours.get(obj.user_type, '#6b7280')
        return format_html(
            '<span style="background:{};color:#fff;padding:2px 8px;'
            'border-radius:10px;font-size:11px;font-weight:600">{}</span>',
            colour,
            obj.get_user_type_display(),
        )
    user_type_badge.short_description = 'Type'

    # ── Edit (change) view ─────────────────────────────────────────────────
    fieldsets = (
        # 1 - Always visible - type selector at the very top
        ('User Type', {
            'fields': ('user_type',),
        }),
        # 2 - Login credentials
        ('Login Credentials', {
            'fields': ('email', 'username', 'password'),
        }),
        # 3 - Personal Info
        ('Personal Information', {
            'fields': ('first_name', 'last_name', 'profile_picture'),
        }),
        # 4 - Student-only fields
        ('Student Fields', {
            'classes': ('student-fields',),
            'fields': ('student_id', 'program', 'year_of_study', 'admitted_term'),
        }),
        # 5 - Advisor-only fields (thin wrapper - real profile is in advising app)
        ('Advisor Fields', {
            'classes': ('advisor-fields',),
            'description': 'These are the base account fields. '
                           'Full advisor profile (department, schedules, leaves) '
                           'is managed in the Advising → Advisors section.',
            'fields': ('is_advisor',),
        }),
        # 6 - Manager-only note
        ('Manager Access', {
            'classes': ('manager-fields',),
            'description': 'Managers have access to the Manager Dashboard at /manager. '
                           'Make sure to tick "Email verified" and "Active" below.',
            'fields': (),
        }),
        # 7 - Verification + status
        ('Account Status', {
            'fields': ('is_email_verified', 'is_active', 'is_staff', 'is_superuser'),
        }),
        # 8 - Groups / Permissions (collapsed by default)
        ('Permissions', {
            'classes': ('collapse',),
            'fields': ('groups', 'user_permissions'),
        }),
        # 9 - Timestamps
        ('Important Dates', {
            'classes': ('collapse',),
            'fields': ('last_login', 'date_joined'),
        }),
    )

    # ── Add (create) view ──────────────────────────────────────────────────
    add_fieldsets = (
        # 1 - Type selector - shown first so sections below respond immediately
        ('Step 1 - User Type', {
            'description': 'Select the user type first. '
                           'The relevant fields below will appear automatically.',
            'fields': ('user_type',),
        }),
        # 2 - Credentials
        ('Step 2 - Login Credentials', {
            'fields': ('email', 'username', 'password1', 'password2',
                       'first_name', 'last_name'),
        }),
        # 3a - Student
        ('Step 3 - Student Fields', {
            'classes': ('student-fields',),
            'fields': ('student_id', 'program', 'year_of_study', 'admitted_term'),
        }),
        # 3b - Advisor
        ('Step 3 - Advisor Fields', {
            'classes': ('advisor-fields',),
            'description': 'After saving, go to Advising → Advisors to fill in '
                           'department, bio, and schedule.',
            'fields': (),
        }),
        # 3c - Manager
        ('Step 3 - Manager Access', {
            'classes': ('manager-fields',),
            'description': 'This user will have access to the Manager Dashboard. '
                           '"Email verified" and "Active" will be set automatically.',
            'fields': (),
        }),
        # 4 - Always visible - let admin set verification & active manually if needed
        ('Step 4 - Account Status', {
            'fields': ('is_email_verified', 'is_active'),
        }),
    )

    # ── Auto-set fields on save ────────────────────────────────────────────
    def save_model(self, request, obj, form, change):
        # Django admins: enforce staff/superuser privileges and verified active account.
        if obj.user_type == 'admin':
            obj.is_staff = True
            obj.is_superuser = True
            obj.is_email_verified = True
            obj.is_active = True

        # Managers: auto-verify email and keep active
        if obj.user_type == 'manager':
            obj.is_email_verified = True
            obj.is_active = True

        # Advisors: set the helper flag
        if obj.user_type == 'advisor':
            obj.is_advisor = True
        elif obj.user_type != 'advisor':
            obj.is_advisor = False

        super().save_model(request, obj, form, change)

        # If new advisor — create an Advisor profile automatically
        if obj.user_type == 'advisor' and not change:
            from advising.models import Advisor
            Advisor.objects.get_or_create(
                user=obj,
                defaults={
                    'department': 'General',
                    'office_location': 'K-136, Building K',
                    'is_active': True,
                }
            )

    class Media:
        # Loaded on every User add/change page in Django admin
        js = ('accounts/admin/dynamic_user_type.js',)
