"""
Schedule and Seat Availability Models
"""
from django.db import models
from django.conf import settings
from django.utils import timezone


class TermConfiguration(models.Model):
    """
    Store term configurations with URLs for fetching schedules.
    Allows admins to add new terms without code changes.
    """
    term_code = models.CharField(
        max_length=20,
        unique=True,
        help_text="Term code (e.g., 2026SP, 2027FA)"
    )
    term_name = models.CharField(
        max_length=100,
        help_text="Display name (e.g., Spring 2026, Fall 2027)"
    )
    schedule_url = models.URLField(
        max_length=500,
        help_text="URL to fetch schedule data from AURAK"
    )
    is_active = models.BooleanField(
        default=True,
        help_text="Whether this term is currently active for registration"
    )
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-term_code']
        verbose_name = 'Term Configuration'
        verbose_name_plural = 'Term Configurations'
    
    def __str__(self):
        return f"{self.term_name} ({self.term_code})"


class SeatWatchlist(models.Model):
    """
    Track sections that students want to be notified about when seats open.
    """
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='schedule_watchlist'
    )
    
    # Section details
    term = models.CharField(max_length=20)  # e.g., "2026SP"
    course_code = models.CharField(max_length=20)
    section_number = models.CharField(max_length=10)
    section_key = models.CharField(max_length=100)  # Unique identifier
    
    # Notification status
    is_notified = models.BooleanField(default=False)
    last_notified_at = models.DateTimeField(null=True, blank=True)
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        unique_together = ('user', 'section_key')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['term', 'section_key']),
            models.Index(fields=['user', 'is_notified']),
        ]
    
    def __str__(self):
        return f"{self.user.email} watching {self.course_code} - {self.section_number} ({self.term})"


class PublicSeatWatchlist(models.Model):
    """
    Public tracking for unauthenticated users (teaser mode) to get notified about seats.
    """
    email = models.EmailField(help_text="Email to notify")
    
    # Section details
    term = models.CharField(max_length=20)  # e.g., "2026SP"
    course_code = models.CharField(max_length=20)
    section_number = models.CharField(max_length=10)
    section_key = models.CharField(max_length=100)  # Unique identifier

    # Notification status
    is_notified = models.BooleanField(default=False)
    last_notified_at = models.DateTimeField(null=True, blank=True)

    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('email', 'section_key')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['term', 'section_key']),
            models.Index(fields=['email', 'is_notified']),
        ]

    def __str__(self):
        return f"{self.email} watching {self.course_code} - {self.section_number} ({self.term})"

class SeatSnapshot(models.Model):
    """
    Store snapshots of seat availability to detect changes.
    """
    term = models.CharField(max_length=20)
    section_key = models.CharField(max_length=100)
    available_seats = models.IntegerField()
    is_full = models.BooleanField()
    snapshot_time = models.DateTimeField(default=timezone.now)
    
    class Meta:
        ordering = ['-snapshot_time']
        indexes = [
            models.Index(fields=['term', 'section_key', 'snapshot_time']),
        ]
    
    def __str__(self):
        return f"{self.section_key} - {self.available_seats} seats ({self.snapshot_time})"
