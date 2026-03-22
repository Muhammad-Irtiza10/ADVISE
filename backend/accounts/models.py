from django.contrib.auth.models import AbstractUser
from django.db import models
import random
import string
import re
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
    # Enrollment term entered at registration, e.g. "Fall 2025"
    admitted_term = models.CharField(max_length=20, blank=True, null=True)
    
    # Profile picture
    profile_picture = models.ImageField(upload_to='profile_pictures/', blank=True, null=True)
    
    # User type (Student, Advisor, Manager, or Django Admin)
    USER_TYPE_CHOICES = [
        ('student', 'Student'),
        ('advisor', 'Advisor'),
        ('manager', 'Manager'),
        ('admin', 'Admin'),
    ]
    user_type = models.CharField(max_length=10, choices=USER_TYPE_CHOICES, default='student')
    is_advisor = models.BooleanField(default=False)
    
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
    
    def get_academic_year(self):
        """
        Get the academic year based on transcript's admitted_term.
        Falls back to user's own admitted_term field if no transcript.
        Returns "2022-2023" style string, or None.
        """
        def _parse_term_to_year(admitted_term):
            match = re.search(r'(Fall|Spring)\s+(\d{4})', admitted_term, re.IGNORECASE)
            if not match:
                return None
            semester = match.group(1).capitalize()
            year = int(match.group(2))
            if semester == 'Fall':
                return f"{year}-{year + 1}"
            else:  # Spring
                return f"{year - 1}-{year}"

        try:
            # Primary: read from uploaded transcript
            if hasattr(self, 'transcript'):
                admitted_term = self.transcript.admitted_term
                print(f"[ACADEMIC_YEAR DEBUG] User {self.student_id}: admitted_term from transcript = '{admitted_term}'")
                if admitted_term:
                    result = _parse_term_to_year(admitted_term)
                    if result:
                        print(f"[ACADEMIC_YEAR DEBUG] User {self.student_id}: Calculated academic year = '{result}'")
                        return result

            # Fallback: use admitted_term stored on the user (set at registration)
            if self.admitted_term:
                print(f"[ACADEMIC_YEAR DEBUG] User {self.student_id}: admitted_term from user model = '{self.admitted_term}'")
                result = _parse_term_to_year(self.admitted_term)
                if result:
                    print(f"[ACADEMIC_YEAR DEBUG] User {self.student_id}: Calculated academic year from user = '{result}'")
                    return result

            print(f"[ACADEMIC_YEAR DEBUG] User {self.student_id}: no admitted_term available")
            return None

        except Exception as e:
            print(f"[ACADEMIC_YEAR ERROR] User {self.student_id}: Exception - {e}")
            import traceback
            traceback.print_exc()
            return None

    def save(self, *args, **kwargs):
        # Keep Django admin accounts separate from app roles.
        if self.is_superuser or self.is_staff:
            self.user_type = 'admin'
            self.is_advisor = False
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.student_id})"
