"""
Watchlist Model for Seat Availability Notifications
"""
from django.db import models
from django.conf import settings


class SeatWatchlist(models.Model):
    """
    Track sections that students want to be notified about when seats open.
    """
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='seat_watchlist'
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


class SeatSnapshot(models.Model):
    """
    Store snapshots of seat availability to detect changes.
    """
    term = models.CharField(max_length=20)
    section_key = models.CharField(max_length=100)
    available_seats = models.IntegerField()
    is_full = models.BooleanField()
    snapshot_time = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-snapshot_time']
        indexes = [
            models.Index(fields=['term', 'section_key', 'snapshot_time']),
        ]
    
    def __str__(self):
        return f"{self.section_key} - {self.available_seats} seats ({self.snapshot_time})"
