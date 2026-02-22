"""
Feedback Serializers

Serializers for feedback data.
"""

from rest_framework import serializers
from .models import Feedback


class FeedbackSerializer(serializers.ModelSerializer):
    """
    Serializer for Feedback model.
    """
    
    class Meta:
        model = Feedback
        fields = ['id', 'email', 'category', 'rating', 'feedback', 'timestamp', 'email_sent']
        read_only_fields = ['id', 'timestamp', 'email_sent']
    
    def validate_email(self, value):
        """Ensure email is provided and valid."""
        if not value or not value.strip():
            raise serializers.ValidationError("Email is required.")
        return value.strip()
    
    def validate_feedback(self, value):
        """Ensure feedback text is provided."""
        if not value or not value.strip():
            raise serializers.ValidationError("Feedback is required.")
        return value.strip()
    
    def validate_rating(self, value):
        """Ensure rating is between 1 and 5."""
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value


class FeedbackStatisticsSerializer(serializers.Serializer):
    """
    Serializer for feedback statistics.
    """
    total = serializers.IntegerField()
    average_rating = serializers.FloatField()
    positive = serializers.IntegerField()
    neutral = serializers.IntegerField()
    negative = serializers.IntegerField()
    by_category = serializers.DictField()
