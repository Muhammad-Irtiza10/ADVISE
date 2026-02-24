from django.urls import path
from . import views

app_name = 'advising'

urlpatterns = [
    # Student Endpoints
    path('advisors/', views.get_advisors, name='advisors'),
    path('my-advisor/', views.get_my_advisor, name='my-advisor'),
    path('available-slots/', views.get_available_slots, name='available-slots'),
    path('appointments/book/', views.book_appointment, name='book-appointment'),
    path('appointments/my/', views.get_my_appointments, name='my-appointments'),
    path('appointments/<int:appointment_id>/cancel/', views.cancel_appointment, name='cancel-appointment'),
    path('appointments/<int:appointment_id>/feedback/', views.submit_feedback, name='submit-feedback'),
    
    # Advisor Endpoints
    path('advisor/requests/pending/', views.get_pending_requests, name='pending-requests'),
    path('advisor/appointments/<int:appointment_id>/approve/', views.approve_appointment, name='approve-appointment'),
    path('advisor/appointments/<int:appointment_id>/reject/', views.reject_appointment, name='reject-appointment'),
    path('advisor/appointments/', views.get_advisor_appointments, name='advisor-appointments'),
    path('advisor/appointments/<int:appointment_id>/notes/', views.add_meeting_notes, name='add-meeting-notes'),
    path('advisor/busy-slots/', views.add_busy_slot, name='add-busy-slot'),
    
    # Common Endpoints
    path('public-holidays/', views.get_public_holidays, name='public-holidays'),
    path('student-schedule/', views.add_student_schedule, name='add-student-schedule'),
    path('student-schedule/my/', views.get_my_schedule, name='my-schedule'),
]
