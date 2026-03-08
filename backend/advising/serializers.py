from rest_framework import serializers
from .models import (
    Advisor, Appointment, AdvisorSchedule, AdvisorBusySlot,
    AdvisorLeave, PublicHoliday, StudentSchedule, StudentBusySlot
)
from accounts.serializers import UserSerializer
from accounts.models import User


class AdvisorSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    user_id = serializers.IntegerField(write_only=True, required=False)
    
    class Meta:
        model = Advisor
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at']


class AdvisorBasicSerializer(serializers.ModelSerializer):
    """Lightweight serializer for advisor info"""
    name = serializers.CharField(source='user.get_full_name', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    
    class Meta:
        model = Advisor
        fields = ['id', 'name', 'email', 'department', 'office_location', 'is_active']


class AppointmentSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.get_full_name', read_only=True)
    student_email = serializers.EmailField(source='student.email', read_only=True)
    student_id_number = serializers.CharField(source='student.student_id', read_only=True)
    
    advisor_name = serializers.CharField(source='advisor.user.get_full_name', read_only=True)
    advisor_email = serializers.EmailField(source='advisor.user.email', read_only=True)
    advisor_department = serializers.CharField(source='advisor.department', read_only=True)
    
    class Meta:
        model = Appointment
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at', 'calendar_uid', 'reminder_sent']


class AppointmentCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating appointments"""
    student_id = serializers.IntegerField(write_only=True)
    advisor_id = serializers.IntegerField(write_only=True, required=False)
    
    class Meta:
        model = Appointment
        fields = [
            'student_id', 'advisor_id', 'date', 'time', 'duration',
            'location', 'reason', 'colleague_emails', 'booked_by'
        ]
    
    def create(self, validated_data):
        student_id = validated_data.pop('student_id')
        advisor_id = validated_data.pop('advisor_id')
        
        try:
            student = User.objects.get(id=student_id)
            advisor= Advisor.objects.get(id=advisor_id)
        except (User.DoesNotExist, Advisor.DoesNotExist):
            raise serializers.ValidationError("Invalid student or advisor ID")
        
        appointment = Appointment.objects.create(
            student=student,
            advisor=advisor,
            **validated_data
        )
        return appointment


class AdvisorScheduleSerializer(serializers.ModelSerializer):
    advisor_name = serializers.CharField(source='advisor.user.get_full_name', read_only=True)
    
    class Meta:
        model = AdvisorSchedule
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at']


class AdvisorBusySlotSerializer(serializers.ModelSerializer):
    advisor_name = serializers.CharField(source='advisor.user.get_full_name', read_only=True)
    
    class Meta:
        model = AdvisorBusySlot
        fields = '__all__'
        read_only_fields = ['created_at']


class AdvisorLeaveSerializer(serializers.ModelSerializer):
    advisor_name = serializers.CharField(source='advisor.user.get_full_name', read_only=True)
    substitute_name = serializers.CharField(source='substitute_advisor.user.get_full_name', read_only=True, allow_null=True)
    
    class Meta:
        model = AdvisorLeave
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at', 'total_days']


class PublicHolidaySerializer(serializers.ModelSerializer):
    class Meta:
        model = PublicHoliday
        fields = '__all__'
        read_only_fields = ['created_at']


class StudentScheduleSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.get_full_name', read_only=True)
    
    class Meta:
        model = StudentSchedule
        fields = '__all__'
        read_only_fields = ['created_at']


class StudentBusySlotSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentBusySlot
        fields = '__all__'
        read_only_fields = ['created_at', 'student']
