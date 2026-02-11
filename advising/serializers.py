from rest_framework import serializers
from .models import TranscriptUpload, ParsedRow, StudentCourseRecord
class ParsedRowSerializer(serializers.ModelSerializer):
    class Meta:
        model=ParsedRow
        fields=['id','course_code','course_title','grade','credits','status','term','drop','in_major','resolver','resolved_course_code']
class TranscriptUploadCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model=TranscriptUpload
        fields=['id','file']
class TranscriptUploadPreviewSerializer(serializers.ModelSerializer):
    rows=ParsedRowSerializer(many=True,read_only=True)
    class Meta:
        model=TranscriptUpload
        fields=['id','ocr_used','created_at','rows','parsed_json']
class StudentCourseRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model=StudentCourseRecord
        fields=['course_code','course_title','grade','credits','status','term_taken']
