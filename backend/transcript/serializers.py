"""
Transcript Serializers

DRF serializers for Transcript and CourseRecord models.
"""

from rest_framework import serializers
from .models import Transcript, CourseRecord


class CourseRecordSerializer(serializers.ModelSerializer):
    """
    Serializer for individual course records.
    """
    
    class Meta:
        model = CourseRecord
        fields = [
            'id',
            'course_code',
            'course_title',
            'credits',
            'grade',
            'quality_points',
            'status',
            'term',
            'r_flag',
        ]
        read_only_fields = ['id']


class TranscriptSerializer(serializers.ModelSerializer):
    """
    Serializer for transcript with nested course records.
    """
    
    courses = CourseRecordSerializer(many=True, read_only=True)
    stats = serializers.SerializerMethodField()
    
    class Meta:
        model = Transcript
        fields = [
            'id',
            'student_name',
            'school',
            'program_name',
            'admitted_term',
            'level_standing',
            'nationality',
            'filename',
            'uploaded_at',
            'updated_at',
            'courses',
            'stats',
            'course_json',
        ]
        read_only_fields = ['id', 'uploaded_at', 'updated_at', 'course_json']
    
    def get_stats(self, obj):
        """
        Get transcript statistics.
        """
        return obj.get_stats()


class TranscriptUploadSerializer(serializers.Serializer):
    """
    Serializer for CSV file upload.
    """
    
    file = serializers.FileField()
    
    def validate_file(self, value):
        """
        Validate uploaded file is CSV.
        """
        if not value.name.endswith('.csv'):
            raise serializers.ValidationError("Only CSV files are supported.")
        
        # Check file size (max 10MB)
        if value.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("File size must be under 10MB.")
        
        return value
