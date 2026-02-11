"""
Transcript Models

Stores student transcripts and course records.
Each user can have one transcript with multiple course records.
"""

from django.db import models
from django.conf import settings


class Transcript(models.Model):
    """
    Student transcript metadata.
    
    Links to User model and stores extracted metadata from CSV upload.
    """
    
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='transcript'
    )
    
    # Student metadata (extracted from CSV)
    student_name = models.CharField(max_length=255, blank=True)
    school = models.CharField(max_length=255, blank=True)
    program_name = models.CharField(max_length=255, blank=True)
    admitted_term = models.CharField(max_length=100, blank=True)
    level_standing = models.CharField(max_length=100, blank=True)
    nationality = models.CharField(max_length=100, blank=True)
    
    # Upload metadata
    uploaded_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Original filename
    filename = models.CharField(max_length=255, blank=True)
    
    # JSON representation for other tabs to use
    course_json = models.JSONField(default=dict, blank=True, null=True)
    
    class Meta:
        ordering = ['-updated_at']
    
    def __str__(self):
        return f"Transcript for {self.user.email}"
    
    def get_stats(self):
        """
        Calculate transcript statistics.
        
        Returns dict with:
        - completed_count
        - in_progress_count
        - pending_count (if applicable)
        - total_credits_earned
        """
        courses = self.courses.all()
        
        completed = courses.filter(status='completed')
        in_progress = courses.filter(status='in_progress')
        
        # Calculate total credits from completed courses only
        total_credits = completed.aggregate(
            total=models.Sum('credits')
        )['total'] or 0
        
        return {
            'completed': completed.count(),
            'in_progress': in_progress.count(),
            'pending': 0,  # Can be calculated based on curriculum requirements
            'credits_earned': int(total_credits),
        }
    
    def generate_course_json(self):
        """
        Generate JSON representation of transcript for other tabs to use.
        
        Returns dict with metadata and course list.
        """
        courses_data = []
        for course in self.courses.all().order_by('term', 'course_code'):
            courses_data.append({
                'course_code': course.course_code,
                'course_title': course.course_title,
                'credits': float(course.credits) if course.credits else None,
                'grade': course.grade,
                'quality_points': float(course.quality_points) if course.quality_points else None,
                'status': course.status,
                'term': course.term,
                'r_flag': course.r_flag,
            })
        
        return {
            'meta': {
                'name': self.student_name,
                'student_id': self.user.student_id or '',
                'school': self.school,
                'program': self.program_name,
                'admitted': self.admitted_term,
                'level_standing': self.level_standing,
                'nationality': self.nationality,
            },
            'rows': courses_data,
            'source': 'csv',
            'stats': self.get_stats(),
        }


class CourseRecord(models.Model):
    """
    Individual course record in a transcript.
    
    Stores course code, title, credits, grade, semester, etc.
    """
    
    STATUS_CHOICES = [
        ('completed', 'Completed'),
        ('in_progress', 'In Progress'),
        ('failed', 'Failed'),
        ('withdrawn', 'Withdrawn'),
    ]
    
    transcript = models.ForeignKey(
        Transcript,
        on_delete=models.CASCADE,
        related_name='courses'
    )
    
    # Course information
    course_code = models.CharField(max_length=20)
    course_title = models.CharField(max_length=255)
    credits = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    
    # Grading
    grade = models.CharField(max_length=5, blank=True)
    quality_points = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    
    # Status and term
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='completed')
    term = models.CharField(max_length=50, blank=True)  # e.g., "Fall 2023"
    
    # Flags (e.g., repeated courses, transfer credits)
    r_flag = models.CharField(max_length=10, blank=True)
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['term', 'course_code']
        indexes = [
            models.Index(fields=['transcript', 'status']),
            models.Index(fields=['course_code']),
        ]
    
    def __str__(self):
        return f"{self.course_code} - {self.course_title} ({self.grade})"
