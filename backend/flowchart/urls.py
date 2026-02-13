"""
Flowchart URL Configuration
"""

from django.urls import path
from . import views

urlpatterns = [
    path('', views.get_flowchart_data, name='flowchart-data'),
    path('course/<str:course_code>/', views.get_course_details, name='course-details'),
    path('schedule/', views.get_schedule_data, name='schedule-data'),
]
