"""
Transcript Models

Stores student transcripts and course records.
Each user can have one transcript with multiple course records.
"""

from django.db import models
from django.conf import settings
from collections import defaultdict
import re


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
    
    # Semester GPA/CGPA data: {term: {"gpa": 3.5, "cgpa": 3.2, "credits_attempted": 15, "credits_earned": 12}}
    semester_gpas = models.JSONField(default=dict, blank=True, null=True)
    
    # Course mappings: maps placeholder course IDs to transcript course codes
    # Example: {"Free Elective 1": "CSCI 350", "GEN Ed": "ARAB 101"}
    course_mappings = models.JSONField(default=dict, blank=True, null=True)
    
    class Meta:
        ordering = ['-updated_at']
    
    def __str__(self):
        return f"Transcript for {self.user.email}"
    
    def get_stats(self, deduplicated_courses=None):
        """
        Calculate transcript statistics from deduplicated course list.
        
        Args:
            deduplicated_courses: Optional list of deduplicated CourseRecord objects.
                                 If None, uses all courses from database (may include duplicates).
        
        Returns dict with:
        - completed_count
        - in_progress_count
        - pending_count (if applicable)
        - total_credits_earned
        """
        if deduplicated_courses is not None:
            # Use provided deduplicated list
            completed_count = sum(1 for c in deduplicated_courses if c.status == 'completed')
            in_progress_count = sum(1 for c in deduplicated_courses if c.status == 'in_progress')
            
            # Calculate credits from completed courses only (in-progress courses don't count)
            total_credits = sum(
                float(c.credits) if c.credits else 0 
                for c in deduplicated_courses 
                if c.status == 'completed'
            )
            
            return {
                'completed': completed_count,
                'in_progress': in_progress_count,
                'pending': 0,
                'credits_earned': int(total_credits),
            }
        else:
            # Fallback: use database query (may include duplicates)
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
                'pending': 0,
                'credits_earned': int(total_credits),
            }
    
    def generate_course_json(self):
        """
        Generate JSON representation of transcript for other tabs to use.
        
        Returns dict with metadata and course list.
        Deduplicates courses: prioritizes In Progress (latest), then highest grade.
        """
        all_courses = list(self.courses.all().order_by('term', 'course_code'))
        
        # Group courses by code
        courses_by_code = defaultdict(list)
        for course in all_courses:
            courses_by_code[course.course_code].append(course)
        
        # Deduplicate according to rules
        deduplicated_courses = []
        
        for course_code, course_group in courses_by_code.items():
            if len(course_group) == 1:
                # No duplicates
                deduplicated_courses.append(course_group[0])
            else:
                # Multiple entries - apply selection logic
                # Check if any is in_progress
                in_progress = [c for c in course_group if c.status == 'in_progress']
                
                if in_progress:
                    # Select the latest in_progress entry
                    def parse_year_semester(term_str):
                        # Extract year from term (e.g., "Fall 2024" -> 2024)
                        year_match = re.search(r'(\d{4})', term_str or '')
                        year = int(year_match.group(1)) if year_match else 0
                        
                        # Map semester to number
                        term_lower = (term_str or '').lower()
                        if 'fall' in term_lower:
                            sem = 1
                        elif 'spring' in term_lower:
                            sem = 2
                        elif 'summer' in term_lower:
                            sem = 3
                        else:
                            sem = 0
                        
                        return (year, sem)
                    
                    latest = max(in_progress, key=lambda c: parse_year_semester(c.term))
                    deduplicated_courses.append(latest)
                else:
                    # No in_progress - select highest grade
                    grade_map = {
                        'A': 11, 'A-': 10,
                        'B+': 9, 'B': 8, 'B-': 7,
                        'C+': 6, 'C': 5, 'C-': 4,
                        'D+': 3, 'D': 2, 'D-': 1,
                        'F': 0,
                        'NP': 0,  # No Pass = failed (legacy P/F grading)
                        'S': 8, 'P': 8  # Satisfactory / Pass
                    }
                    
                    best = max(course_group, key=lambda c: grade_map.get((c.grade or '').upper().strip(), -1))
                    deduplicated_courses.append(best)
        
        # Convert to JSON
        courses_data = []
        for course in sorted(deduplicated_courses, key=lambda c: (c.term, c.course_code)):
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
            'stats': self.get_stats(deduplicated_courses=deduplicated_courses),
            'semester_gpas': self.semester_gpas or {},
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
