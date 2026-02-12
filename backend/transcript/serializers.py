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
    Returns deduplicated courses.
    """
    
    courses = serializers.SerializerMethodField()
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
    
    def get_courses(self, obj):
        """
        Get deduplicated courses from course_json.
        This ensures consistency between all views.
        """
        if not obj.course_json:
            obj.course_json = obj.generate_course_json()
            obj.save()
        
        courses_data = obj.course_json.get('rows', [])
        
        # Convert to match CourseRecord structure for frontend compatibility
        return [
            {
                'id': idx,  # Generate temporary ID
                'course_code': course['course_code'],
                'course_title': course['course_title'],
                'credits': course['credits'],
                'grade': course['grade'],
                'quality_points': course['quality_points'],
                'status': course['status'],
                'term': course['term'],
                'r_flag': course['r_flag'],
            }
            for idx, course in enumerate(courses_data)
        ]
    
    def get_stats(self, obj):
        """
        Get transcript statistics from deduplicated course_json.
        This ensures stats reflect deduplicated courses, not raw database records.
        """
        if obj.course_json and isinstance(obj.course_json, dict) and 'stats' in obj.course_json:
            # Use pre-calculated stats from course_json (already deduplicated)
            return obj.course_json['stats']
        else:
            # Fallback: recalculate (shouldn't happen in normal flow)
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
