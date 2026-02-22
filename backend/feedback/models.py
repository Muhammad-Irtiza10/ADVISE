"""
Feedback Models

Stores user feedback for the ADVISE system.
"""

from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator


class Feedback(models.Model):
    """
    User feedback entries for different aspects of ADVISE.
    """
    
    CATEGORY_CHOICES = [
        ('Chatbot', 'Chatbot'),
        ('Advising', 'Advising'),
        ('Tutoring', 'Tutoring'),
        ('General', 'General'),
    ]
    
    email = models.EmailField(
        max_length=255,
        help_text="Student email address"
    )
    category = models.CharField(
        max_length=20,
        choices=CATEGORY_CHOICES,
        default='General',
        help_text="Feedback category"
    )
    rating = models.IntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="Rating from 1 to 5 stars"
    )
    feedback = models.TextField(
        help_text="Detailed feedback comments"
    )
    timestamp = models.DateTimeField(
        auto_now_add=True,
        help_text="When the feedback was submitted"
    )
    email_sent = models.BooleanField(
        default=False,
        help_text="Whether confirmation email was sent"
    )
    
    class Meta:
        ordering = ['-timestamp']
        verbose_name = 'Feedback'
        verbose_name_plural = 'Feedback Entries'
    
    def __str__(self):
        return f"{self.email} - {self.category} ({self.rating}⭐) - {self.timestamp.strftime('%Y-%m-%d %H:%M')}"
