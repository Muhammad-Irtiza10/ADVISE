from django.contrib.auth.models import AbstractUser
from django.db import models
import random
import string
from datetime import datetime, timedelta

class Program(models.Model):
    """Academic programs/majors available"""
    code = models.CharField(max_length=10, unique=True)  # CS, CE, SE
    name = models.CharField(max_length=100)  # Computer Science, etc.
    
    def __str__(self):
        return self.name

class User(AbstractUser):
    """Custom user model for students"""
    email = models.EmailField(unique=True)
    student_id = models.CharField(max_length=50, unique=True, null=True, blank=True)  # Optional for admins
    program = models.ForeignKey(Program, on_delete=models.SET_NULL, null=True, blank=True)
    year_of_study = models.IntegerField(
        choices=[(1, 'Year 1'), (2, 'Year 2'), (3, 'Year 3'), (4, 'Year 4')],
        null=True, 
        blank=True  # Optional for admins
    )
    
    # Email verification
    is_email_verified = models.BooleanField(default=False)
    email_verification_code = models.CharField(max_length=6, blank=True, null=True)
    email_verification_expires = models.DateTimeField(blank=True, null=True)
    
    # Use email as username
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'first_name', 'last_name']
    
    def generate_otp(self):
        """Generate a 6-digit OTP"""
        otp = ''.join(random.choices(string.digits, k=6))
        self.email_verification_code = otp
        self.email_verification_expires = datetime.now() + timedelta(minutes=10)
        self.save()
        return otp
    
    def verify_otp(self, otp):
        """Verify the OTP"""
        if self.email_verification_code == otp:
            if self.email_verification_expires and datetime.now() < self.email_verification_expires.replace(tzinfo=None):
                self.is_email_verified = True
                self.email_verification_code = None
                self.email_verification_expires = None
                self.save()
                return True
        return False
    
    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.student_id})"
