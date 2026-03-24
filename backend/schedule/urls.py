"Schedule URL Configuration"
from django.urls import path
from . import views
urlpatterns = [
    path('terms/', views.get_active_terms, name='get_active_terms'),
    path('courses/', views.get_courses, name='get_courses'),
    path('watchlist/add/', views.add_to_watchlist, name='add_to_watchlist'),
    path('watchlist/remove/<str:section_key>/', views.remove_from_watchlist, name='remove_from_watchlist'),
    path('watchlist/', views.get_watchlist, name='get_watchlist'),
    path('seat-history/<str:section_key>/', views.get_seat_history, name='get_seat_history'),
    path('public/watchlist/add/', views.public_add_to_watchlist, name='public_add_to_watchlist'),
    path('test-email/', views.send_test_email, name='send_test_email'),
    path('scheduler/status/', views.scheduler_status, name='scheduler_status'),
]
