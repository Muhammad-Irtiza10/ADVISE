"""
GPA Calculator Serializers
"""

from rest_framework import serializers


class GPACourseSerializer(serializers.Serializer):
    """Serializer for courses included in GPA calculations."""
    course_code = serializers.CharField()
    course_title = serializers.CharField()
    credits = serializers.IntegerField()
    grade = serializers.CharField(required=False, allow_null=True)
    grade_points = serializers.FloatField(required=False, allow_null=True)
    quality_points = serializers.FloatField(required=False, allow_null=True)


class GPADataSerializer(serializers.Serializer):
    """Serializer for GPA calculation data."""
    current_cgpa = serializers.FloatField()
    earned_credits = serializers.IntegerField()
    total_credits_required = serializers.IntegerField()
    in_progress_courses = GPACourseSerializer(many=True)
    completed_courses = GPACourseSerializer(many=True)
    semester_gpas = serializers.ListField(child=serializers.DictField())
