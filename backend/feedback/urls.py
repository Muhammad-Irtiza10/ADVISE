"""
Feedback URL Configuration
"""

from django.urls import path
from . import views

urlpatterns = [
    path('submit/', views.submit_feedback, name='submit_feedback'),
    path('all/', views.get_all_feedback, name='get_all_feedback'),
    path('statistics/', views.get_feedback_statistics, name='get_feedback_statistics'),
    path('delete/<int:feedback_id>/', views.delete_feedback, name='delete_feedback'),
]
