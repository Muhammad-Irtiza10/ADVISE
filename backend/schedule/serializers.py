"""
Schedule Serializers
"""
from rest_framework import serializers
from .models import TermConfiguration, SeatWatchlist, SeatSnapshot, PublicSeatWatchlist

class PublicSeatWatchlistSerializer(serializers.ModelSerializer):
    """Serializer for public seat watchlist entries (teaser)."""

    class Meta:
        model = PublicSeatWatchlist
        fields = [
            'email', 'term', 'course_code', 'section_number', 'section_key',
            'is_notified', 'last_notified_at', 'created_at'
        ]
        read_only_fields = ['is_notified', 'last_notified_at', 'created_at']

class TermConfigurationSerializer(serializers.ModelSerializer):
    """Serializer for term configuration."""
    
    class Meta:
        model = TermConfiguration
        fields = ['term_code', 'term_name', 'schedule_url', 'is_active', 'start_date', 'end_date']
        read_only_fields = ['term_code', 'term_name', 'schedule_url']


class SeatWatchlistSerializer(serializers.ModelSerializer):
    """Serializer for seat watchlist entries."""
    
    class Meta:
        model = SeatWatchlist
        fields = [
            'id', 'term', 'course_code', 'section_number', 'section_key',
            'is_notified', 'last_notified_at', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'is_notified', 'last_notified_at', 'created_at', 'updated_at']


class SeatSnapshotSerializer(serializers.ModelSerializer):
    """Serializer for seat availability snapshots."""
    
    class Meta:
        model = SeatSnapshot
        fields = ['id', 'term', 'section_key', 'available_seats', 'is_full', 'snapshot_time']
        read_only_fields = ['id', 'snapshot_time']
