from django.urls import path
from . import views
from . import views_manager
from . import views_manager_pdf

app_name = 'advising'

urlpatterns = [
    # ── Manager Endpoints ──────────────────────────────────────────────────
    path('manager/overview/', views_manager.manager_overview, name='manager-overview'),
    path('manager/meeting-notes/', views_manager.manager_meeting_notes, name='manager-meeting-notes'),
    path('manager/reports/summary/', views_manager.manager_reports_summary, name='manager-reports-summary'),
    path('manager/reports/semester/', views_manager.manager_reports_semester, name='manager-reports-semester'),
    path('manager/reports/student/', views_manager.manager_reports_student, name='manager-reports-student'),
    path('manager/reports/advisor/', views_manager.manager_reports_advisor, name='manager-reports-advisor'),
    # PDF report endpoints
    path('manager/reports/summary/pdf/', views_manager_pdf.manager_reports_summary_pdf, name='manager-reports-summary-pdf'),
    path('manager/reports/semester/pdf/', views_manager_pdf.manager_reports_semester_pdf, name='manager-reports-semester-pdf'),
    path('manager/reports/student/pdf/', views_manager_pdf.manager_reports_student_pdf, name='manager-reports-student-pdf'),
    path('manager/reports/advisor/pdf/', views_manager_pdf.manager_reports_advisor_pdf, name='manager-reports-advisor-pdf'),
    path('manager/public-holidays/', views_manager.manager_public_holidays, name='manager-public-holidays'),
    path('manager/public-holidays/<int:holiday_id>/', views_manager.manager_public_holiday_delete, name='manager-public-holiday-delete'),
    path('manager/appointments/', views_manager.manager_appointments_raw, name='manager-appointments-raw'),
    path('manager/advisors/', views_manager.manager_advisors_list, name='manager-advisors-list'),
    path('manager/students/', views_manager.manager_students_list, name='manager-students-list'),
    path('manager/create-advisor/', views_manager.manager_create_advisor, name='manager-create-advisor'),
    path('manager/upload-schedule/', views_manager.manager_upload_schedule, name='manager-upload-schedule'),
    path('manager/add-program/', views_manager.manager_add_program, name='manager-add-program'),
    path('manager/load-prereqs/', views_manager.manager_load_prereqs, name='manager-load-prereqs'),


    # ── Student Endpoints ──────────────────────────────────────────────────
    path('advisors/', views.get_advisors, name='advisors'),
    path('my-advisor/', views.get_my_advisor, name='my-advisor'),

    # Available slots (two URL aliases so both /available-slots/ and
    # /appointments/available-slots/ resolve to the same view)
    path('available-slots/', views.get_available_slots, name='available-slots'),
    path('appointments/available-slots/', views.get_available_slots, name='appointments-available-slots'),

    path('appointments/book/', views.book_appointment, name='book-appointment'),
    path('appointments/smart-book/', views.smart_book_appointment, name='smart-book-appointment'),
    path('appointments/my/', views.get_my_appointments, name='my-appointments'),
    path('appointments/<int:appointment_id>/cancel/', views.cancel_appointment, name='cancel-appointment'),
    path('appointments/<int:appointment_id>/feedback/', views.submit_feedback, name='submit-feedback'),

    # Extended Student Features
    path('appointments/<int:appointment_id>/reschedule/', views.reschedule_appointment, name='reschedule-appointment'),
    path('appointments/<int:appointment_id>/notes/download/', views.download_meeting_notes, name='download-meeting-notes'),

    # ── Student Schedule (weekly recurring) ────────────────────────────────
    path('student-schedule/', views.add_student_schedule, name='add-student-schedule'),
    path('student-schedule/my/', views.get_my_schedule, name='my-schedule'),
    path('student-schedule/<int:schedule_id>/', views.delete_student_schedule, name='delete-student-schedule'),
    path('student-schedule/upload/', views.upload_student_schedule, name='upload-student-schedule'),

    # ── Student Busy Slots (one-time events) ───────────────────────────────
    path('student-busy-slots/', views.student_busy_slots, name='student-busy-slots'),
    path('student-busy-slots/<int:slot_id>/', views.delete_student_busy_slot, name='delete-student-busy-slot'),

    # ── Common Endpoints ───────────────────────────────────────────────────
    path('public-holidays/', views.get_public_holidays, name='public-holidays'),

    # ── Advisor Endpoints ──────────────────────────────────────────────────
    path('advisor/requests/pending/', views.get_pending_requests, name='pending-requests'),
    path('advisor/appointments/<int:appointment_id>/approve/', views.approve_appointment, name='approve-appointment'),
    path('advisor/appointments/<int:appointment_id>/reject/', views.reject_appointment, name='reject-appointment'),
    path('advisor/appointments/', views.get_advisor_appointments, name='advisor-appointments'),
    path('advisor/appointments/<int:appointment_id>/notes/', views.add_meeting_notes, name='add-meeting-notes'),
    path('advisor/busy-slots/', views.add_busy_slot, name='add-busy-slot'),
    path('advisor/busy-slots/list/', views.get_advisor_busy_slots, name='get-advisor-busy-slots'),
    path('advisor/busy-slots/<int:slot_id>/', views.delete_advisor_busy_slot, name='delete-advisor-busy-slot'),

    # Extended Advisor Features
    path('advisor/appointments/<int:appointment_id>/cancel/', views.advisor_cancel_appointment, name='advisor-cancel-appointment'),
    path('advisor/appointments/<int:appointment_id>/mark-attendance/', views.mark_attendance, name='mark-attendance'),
    path('advisor/book-for-student/', views.book_for_student, name='book-for-student'),
    path('advisor/settings/', views.advisor_settings, name='advisor-settings'),
    
    # Manage Degree Requirements
    path('manager/degree-requirements/schedules/', views_manager.get_schedules, name='manager-get-schedules'),
    path('manager/degree-requirements/schedules/<int:schedule_id>/courses/', views_manager.get_courses_for_schedule, name='manager-get-courses'),
    path('manager/degree-requirements/schedules/<int:schedule_id>/courses/add/', views_manager.add_course_to_schedule, name='manager-add-course'),
    path('manager/degree-requirements/courses/<int:course_id>/', views_manager.manage_course, name='manager-manage-course'),

    path('advisor/leaves/', views.leave_management, name='leave-management'),

    # ── Automated Reminders ────────────────────────────────────────────────
    path('reminders/trigger/', views.trigger_reminders, name='trigger-reminders'),

    # ── RSVP Calendar Sync ─────────────────────────────────────────────────
    path('rsvp/sync/', views.sync_rsvp, name='sync-rsvp'),

    # URL alias used by some frontend components
    path('appointments/advisor/', views.get_advisor_appointments, name='advisor-appointments-alias'),
]
