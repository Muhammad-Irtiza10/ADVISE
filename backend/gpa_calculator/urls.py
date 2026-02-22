"""
GPA Calculator URL Configuration
"""

from django.urls import path
from . import views

urlpatterns = [
    path('data/', views.get_gpa_data, name='get_gpa_data'),
    path('predict/', views.predict_gpa, name='predict_gpa'),
]
