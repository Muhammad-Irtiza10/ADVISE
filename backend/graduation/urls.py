"""
Graduation Timeline URL Configuration
"""

from django.urls import path
from . import views

urlpatterns = [
    path('semester-timeline/', views.SemesterTimelineView.as_view(), name='semester-timeline'),
    path('smart-study-plan/', views.SmartStudyPlanView.as_view(), name='smart-study-plan'),
    path('degree-progress/', views.DegreeProgressView.as_view(), name='degree-progress'),
]
