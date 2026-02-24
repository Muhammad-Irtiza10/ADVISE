from rest_framework import serializers
from .models import User, Program
from django.contrib.auth.password_validation import validate_password

class ProgramSerializer(serializers.ModelSerializer):
    class Meta:
        model = Program
        fields = ['id', 'code', 'name']

class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    program = serializers.CharField(write_only=True)  # Accept program code (e.g., "CS", "CE", "SE")
    
    class Meta:
        model = User
        fields = ['email', 'password', 'first_name', 'last_name', 'student_id', 'program', 'year_of_study']
    
    def create(self, validated_data):
        # Get the program code and look up the Program object
        program_code = validated_data.pop('program')
        try:
            program = Program.objects.get(code=program_code)
        except Program.DoesNotExist:
            raise serializers.ValidationError({'program': f'Program with code "{program_code}" does not exist'})
        
        user = User.objects.create_user(
            username=validated_data['email'],  # Use email as username
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name'],
            student_id=validated_data['student_id'],
            program=program,  # Use the looked-up Program object
            year_of_study=validated_data['year_of_study'],
            is_active=False  # Inactive until email is verified
        )
        return user

class UserSerializer(serializers.ModelSerializer):
    program = ProgramSerializer(read_only=True)
    
    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'student_id', 'program', 'year_of_study', 'is_email_verified', 'profile_picture', 'is_staff', 'is_superuser', 'user_type', 'is_advisor']

