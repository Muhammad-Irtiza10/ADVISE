"""
Schedule URL Configuration
"""
from django.urls import path
from . import views

urlpatterns = [
    # Term configuration
    path('terms/', views.get_active_terms, name='get_active_terms'),
    
    # Course data
    path('courses/', views.get_courses, name='get_courses'),
    
    # Watchlist endpoints
    path('watchlist/add/', views.add_to_watchlist, name='add_to_watchlist'),
    path('watchlist/remove/<str:section_key>/', views.remove_from_watchlist, name='remove_from_watchlist'),
    path('watchlist/', views.get_watchlist, name='get_watchlist'),
    
    # Seat history
    path('seat-history/<str:section_key>/', views.get_seat_history, name='get_seat_history'),
    
    # Test endpoints
    path('test-email/', views.send_test_email, name='send_test_email'),
]
