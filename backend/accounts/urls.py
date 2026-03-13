from django.urls import path
from . import views

urlpatterns = [
    path('register/', views.register_user, name='register'),
    path('verify-otp/', views.verify_otp, name='verify-otp'),
    path('login/', views.login_user, name='login'),
    path('request-password-reset/', views.request_password_reset, name='request-password-reset'),
    path('reset-password/', views.reset_password, name='reset-password'),
    path('programs/', views.get_programs, name='programs'),
    path('me/', views.get_current_user, name='current-user'),
    path('upload-profile-picture/', views.upload_profile_picture, name='upload-profile-picture'),
    path('students/search/', views.search_students, name='search-students'),
    path('my-advisor/', views.get_my_advisor, name='my-advisor'),
    path('platform-stats/', views.platform_stats, name='platform-stats'),
]
