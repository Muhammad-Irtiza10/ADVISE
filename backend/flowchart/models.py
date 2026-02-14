"""
Flowchart Models

Stores course information and prerequisite/corequisite relationships.
"""

from django.db import models


class Schedule(models.Model):
    """
    Academic schedule files for different majors and years.
    Each schedule is linked to a specific major and academic year.
    """
    
    MAJOR_CHOICES = [
        ('CS', 'Computer Science'),
        ('CE', 'Computer Engineering'),
    ]
    
    academic_year = models.CharField(
        max_length=10,
        help_text="Format: 2021-2022 (Fall 2021 to Spring 2022)"
    )
    major = models.CharField(max_length=2, choices=MAJOR_CHOICES)
    docx_file = models.FileField(
        upload_to='schedules/',
        help_text="Upload the schedule DOCX file"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        unique_together = [['academic_year', 'major']]
        ordering = ['-academic_year', 'major']
    
    def __str__(self):
        return f"{self.get_major_display()} - {self.academic_year}"


class Course(models.Model):
    """
    Course information with title and credits.
    """
    
    code = models.CharField(max_length=20, blank=True, db_index=True)  # Removed unique=True to allow duplicate codes (GEN ED, etc.)
    title = models.CharField(max_length=255)
    credits = models.IntegerField(default=3)
    description = models.TextField(blank=True)
    
    # Year and semester (from schedule)
    year = models.CharField(max_length=10, blank=True, help_text="Y1, Y2, Y3, Y4")
    semester = models.CharField(max_length=10, blank=True, help_text="S1, S2, S3")
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['code']
        # Unique together: same course code + title + year + semester = same course
        unique_together = [['code', 'title', 'year', 'semester']]
    
    def __str__(self):
        return f"{self.code} - {self.title}"


class CoursePrerequisite(models.Model):
    """
    Prerequisite relationships between courses.
    
    Supports complex logic with OR groups (stored as JSON).
    Example:
    - Simple: ["CSCI 112", "CSCI 114"]  → requires BOTH
    - OR: [["MATH 225", "CSCI 112"], ["MATH 225", "CSCI 114"]]  → requires (MATH 225 AND CSCI 112) OR (MATH 225 AND CSCI 114)
    """
    
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='prerequisites'
    )
    
    # Store prerequisite logic as JSON
    # Can be:
    # - Simple list: ["CSCI 112", "MATH 114"] (all required)
    # - Nested list for OR: [["CSCI 112"], ["CSCI 114"]] (either required)
    prerequisite_logic = models.JSONField(
        default=list,
        help_text="List of prerequisites or nested lists for OR logic"
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        verbose_name = "Course Prerequisite"
        verbose_name_plural = "Course Prerequisites"
    
    def __str__(self):
        return f"{self.course.code} prerequisites"


class CourseCorequisite(models.Model):
    """
    Corequisite relationships between courses.
    
    Note: Can be one-directional (A is coreq of B, but B is not coreq of A)
    """
    
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='corequisites_from'
    )
    
    corequisite_course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='corequisites_to'
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        verbose_name = "Course Corequisite"
        verbose_name_plural = "Course Corequisites"
        unique_together = [['course', 'corequisite_course']]
    
    def __str__(self):
        return f"{self.course.code} ↔ {self.corequisite_course.code}"
