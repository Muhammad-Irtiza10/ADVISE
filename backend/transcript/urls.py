"""
Transcript URL Configuration
"""

from django.urls import path
from . import views

urlpatterns = [
    path('upload/', views.upload_transcript, name='upload_transcript'),
    path('', views.get_transcript, name='get_transcript'),
    path('stats/', views.get_transcript_stats, name='transcript_stats'),
    path('json/', views.get_transcript_json, name='transcript_json'),
    path('delete/', views.delete_transcript, name='delete_transcript'),
]
