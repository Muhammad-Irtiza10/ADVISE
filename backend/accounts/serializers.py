from rest_framework import serializers
from .models import User, Program
from django.contrib.auth.password_validation import validate_password

class ProgramSerializer(serializers.ModelSerializer):
    class Meta:
        model = Program
        fields = ['id', 'code', 'name']

class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    program = serializers.CharField(write_only=True, required=False)  # Accept program code (e.g., "CS", "CE", "SE")
    student_id = serializers.CharField(required=False)
    year_of_study = serializers.IntegerField(required=False)
    admitted_term = serializers.CharField(required=False, allow_blank=True)  # e.g. "Fall 2025"
    user_type = serializers.CharField(write_only=True, required=False, default='student')
    
    class Meta:
        model = User
        fields = ['email', 'password', 'first_name', 'last_name', 'student_id', 'program', 'year_of_study', 'admitted_term', 'user_type']
    
    def validate(self, data):
        """Custom validation based on user_type"""
        user_type = data.get('user_type', 'student')
        
        if user_type == 'student':
            # Validate required student fields
            if not data.get('student_id'):
                raise serializers.ValidationError({'student_id': 'This field is required for student registration.'})
            if not data.get('program'):
                raise serializers.ValidationError({'program': 'This field is required for student registration.'})
            if not data.get('year_of_study'):
                raise serializers.ValidationError({'year_of_study': 'This field is required for student registration.'})
        
        return data
    
    def create(self, validated_data):
        user_type = validated_data.pop('user_type', 'student')
        
        # Common user fields
        user_data = {
            'username': validated_data['email'],  # Use email as username
            'email': validated_data['email'],
            'password': validated_data['password'],
            'first_name': validated_data['first_name'],
            'last_name': validated_data['last_name'],
            'is_active': False  # Inactive until email is verified
        }
        
        # Add student-specific fields if registering as student
        if user_type == 'student':
            program_code = validated_data.pop('program')
            try:
                program = Program.objects.get(code=program_code)
            except Program.DoesNotExist:
                raise serializers.ValidationError({'program': f'Program with code "{program_code}" does not exist'})
            
            user_data['student_id'] = validated_data['student_id']
            user_data['program'] = program
            user_data['year_of_study'] = validated_data['year_of_study']
            if validated_data.get('admitted_term'):
                user_data['admitted_term'] = validated_data['admitted_term']
        
        user = User.objects.create_user(**user_data)
        return user

class UserSerializer(serializers.ModelSerializer):
    program = ProgramSerializer(read_only=True)
    
    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'student_id', 'program', 'year_of_study', 'admitted_term', 'is_email_verified', 'profile_picture', 'is_staff', 'is_superuser', 'user_type', 'is_advisor']

