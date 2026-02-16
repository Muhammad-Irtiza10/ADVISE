"""
Flowchart URL Configuration
"""

from django.urls import path
from . import views
from . import views_watchlist

urlpatterns = [
    path('', views.get_flowchart_data, name='flowchart-data'),
    path('mappings/', views.save_course_mappings, name='save-course-mappings'),
    path('course/<str:course_code>/', views.get_course_details, name='course-details'),
    path('schedule/', views.get_schedule_data, name='schedule-data'),
    
    # Watchlist endpoints
    path('watchlist/', views_watchlist.get_watchlist, name='get_watchlist'),
    path('watchlist/add/', views_watchlist.add_to_watchlist, name='add_to_watchlist'),
    path('watchlist/remove/<str:section_key>/', views_watchlist.remove_from_watchlist, name='remove_from_watchlist'),
    path('watchlist/check/', views_watchlist.check_seat_openings, name='check_seat_openings'),
    path('watchlist/test-email/', views_watchlist.send_test_email, name='send_test_email'),
    path('watchlist/simulate-opening/', views_watchlist.simulate_seat_opening, name='simulate_seat_opening'),
]
