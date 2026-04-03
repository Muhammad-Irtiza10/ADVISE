from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.core.mail import send_mail
from django.conf import settings
from django.db import models as django_models
import logging
from .models import User, Program
from .serializers import UserRegistrationSerializer, UserSerializer, ProgramSerializer
from advising.models import Advisor

logger = logging.getLogger(__name__)


def _is_non_delivery_email_backend() -> bool:
    backend = (getattr(settings, 'EMAIL_BACKEND', '') or '').lower()
    non_delivery_backends = (
        'django.core.mail.backends.console.emailbackend',
        'django.core.mail.backends.locmem.emailbackend',
        'django.core.mail.backends.filebased.emailbackend',
        'django.core.mail.backends.dummy.emailbackend',
    )
    return backend in non_delivery_backends

@api_view(['POST'])
@permission_classes([AllowAny])
def register_user(request):
    """Register a new user (student or advisor) and send OTP"""
    user_type = request.data.get('user_type', 'student')  # Default to student
    serializer = UserRegistrationSerializer(data=request.data)
    
    if serializer.is_valid():
        user = serializer.save()
        
        # If registering as advisor, create advisor profile
        if user_type == 'advisor':
            Advisor.objects.create(
                user=user,
                department=request.data.get('department', 'General'),
                office_location=request.data.get('office_location', 'K-136, Building K'),
                bio=request.data.get('bio', ''),
                assigned_majors=request.data.get('assigned_majors', []),
                is_active=False  # Will be activated after email verification
            )
        
        # Generate OTP
        otp = user.generate_otp()

        if _is_non_delivery_email_backend() and not settings.DEBUG:
            user.delete()
            return Response(
                {'message': 'Email service is not configured on the server. Please contact support.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
        
        # Send OTP via email
        try:
            subject = 'ADVISE - Email Verification Code'
            if user_type == 'advisor':
                message = f'Welcome to ADVISE as an Advisor!\n\nYour verification code is: {otp}\n\nThis code will expire in 10 minutes.\n\nOnce verified, your advisor account will be activated.'
            else:
                message = f'Your verification code is: {otp}\n\nThis code will expire in 10 minutes.'
            
            send_mail(
                subject=subject,
                message=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
        except Exception as e:
            logger.exception('Failed to send registration OTP to %s: %s', user.email, e)
            # If email fails, delete the user and advisor profile if created
            user.delete()
            return Response(
                {'message': 'Failed to send verification email. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
        
        return Response(
            {'message': 'Registration successful. Please check your email for verification code.'},
            status=status.HTTP_201_CREATED
        )
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
@permission_classes([AllowAny])
def verify_otp(request):
    """Verify OTP and activate user account"""
    email = request.data.get('email')
    otp = request.data.get('otp')
    
    if not email or not otp:
        return Response(
            {'message': 'Email and OTP are required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        user = User.objects.get(email=email)
    except User.DoesNotExist:
        return Response(
            {'message': 'User not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    if user.verify_otp(otp):
        user.is_active = True  # Activate the user
        user.save()
        
        # If user has an advisor profile, activate it as well
        try:
            advisor = Advisor.objects.get(user=user)
            advisor.is_active = True
            advisor.save()
        except Advisor.DoesNotExist:
            pass  # User is a student, no advisor profile
        
        return Response(
            {'message': 'Email verified successfully! You can now log in.'},
            status=status.HTTP_200_OK
        )
    else:
        return Response(
            {'message': 'Invalid or expired OTP'},
            status=status.HTTP_400_BAD_REQUEST
        )

@api_view(['POST'])
@permission_classes([AllowAny])
def login_user(request):
    """Login user and return JWT tokens"""
    email = request.data.get('email')
    password = request.data.get('password')
    
    if not email or not password:
        return Response(
            {'message': 'Email and password are required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    user = authenticate(username=email, password=password)
    
    if user is None:
        return Response(
            {'message': 'Invalid credentials'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    if not user.is_email_verified and not (user.user_type in ['manager', 'admin'] or user.is_staff or user.is_superuser):
        return Response(
            {'message': 'Please verify your email first'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    # Check if user has an Advisor profile in the database
    try:
        advisor = Advisor.objects.get(user=user, is_active=True)
        is_advisor = True
    except Advisor.DoesNotExist:
        is_advisor = False
    
    # Keep Django admin users separate from app roles.
    if user.is_superuser or user.is_staff:
        user.user_type = 'admin'
        user.is_advisor = False
    elif user.user_type == 'manager':
        pass  # Keep as manager
    elif is_advisor or user.user_type == 'advisor':
        user.is_advisor = True
        user.user_type = 'advisor'
    else:
        user.is_advisor = False
        user.user_type = 'student'
    user.save()
    
    # Clean up ghost transcript if user is an advisor
    # (Legacy: old code used get_or_create on advisor's account, creating phantom transcripts)
    if is_advisor:
        from transcript.models import Transcript
        Transcript.objects.filter(user=user).delete()

    # Generate JWT tokens
    refresh = RefreshToken.for_user(user)
    
    return Response({
        'refresh': str(refresh),
        'access': str(refresh.access_token),
        'user': UserSerializer(user).data
    }, status=status.HTTP_200_OK)

@api_view(['POST'])
@permission_classes([AllowAny])
def request_password_reset(request):
    """Send OTP for password reset"""
    email = request.data.get('email')
    if not email:
        return Response({'message': 'Email is required'}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        user = User.objects.get(email=email)
        otp = user.generate_otp()

        if _is_non_delivery_email_backend() and not settings.DEBUG:
            return Response({'message': 'Email service is not configured on the server.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        send_mail(
            subject='ADVISE - Password Reset Code',
            message=f'Your password reset code is: {otp}\n\nThis code will expire in 10 minutes.\nIf you did not request this, please ignore this email.',
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        return Response({'message': 'If the email exists, a reset code has been sent.'}, status=status.HTTP_200_OK)
    except User.DoesNotExist:
        # Avoid email enumeration
        return Response({'message': 'If the email exists, a reset code has been sent.'}, status=status.HTTP_200_OK)
    except Exception as e:
        logger.exception('Failed to send password reset OTP to %s: %s', email, e)
        return Response({'message': 'Failed to send email. Please try again later.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
def reset_password(request):
    """Verify OTP and reset password"""
    email = request.data.get('email')
    otp = request.data.get('otp')
    new_password = request.data.get('new_password')
    
    if not all([email, otp, new_password]):
        return Response(
            {'message': 'Email, OTP, and new password are required'},
            status=status.HTTP_400_BAD_REQUEST
        )
        
    try:
        user = User.objects.get(email=email)
        
        if user.verify_otp(otp):
            user.set_password(new_password)
            user.save()
            return Response({'message': 'Password has been reset successfully.'}, status=status.HTTP_200_OK)
        else:
            return Response({'message': 'Invalid or expired OTP'}, status=status.HTTP_400_BAD_REQUEST)
    except User.DoesNotExist:
        return Response({'message': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['GET'])
@permission_classes([AllowAny])
def get_programs(request):
    """Get list of all programs"""
    programs = Program.objects.all().order_by('name')
    serializer = ProgramSerializer(programs, many=True)
    return Response(serializer.data)

@api_view(['GET'])
def get_current_user(request):
    """Get current authenticated user's information"""
    serializer = UserSerializer(request.user)
    return Response(serializer.data)

@api_view(['POST'])
def upload_profile_picture(request):
    """Upload or update user's profile picture"""
    if 'profile_picture' not in request.FILES:
        return Response(
            {'message': 'No profile picture provided'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    user = request.user
    user.profile_picture = request.FILES['profile_picture']
    user.save()
    
    serializer = UserSerializer(user)
    return Response(
        {'message': 'Profile picture uploaded successfully', 'user': serializer.data},
        status=status.HTTP_200_OK
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def search_students(request):
    """
    Search students by name or student ID (advisor only).
    GET /api/auth/students/search/?q=<query>
    Returns matching students with transcript availability info.
    """
    if request.user.user_type != 'advisor':
        return Response({'error': 'Only advisors can search students'}, status=status.HTTP_403_FORBIDDEN)

    query = request.GET.get('q', '').strip()
    if len(query) < 2:
        return Response([])

    from transcript.models import Transcript as TranscriptModel
    from django.db.models import Exists, OuterRef

    # Annotate each student with whether they have a transcript (single DB query)
    students = User.objects.filter(
        django_models.Q(first_name__icontains=query) |
        django_models.Q(last_name__icontains=query) |
        django_models.Q(student_id__icontains=query)
    ).exclude(student_id__isnull=True).exclude(student_id='').annotate(
        has_transcript_ann=Exists(
            TranscriptModel.objects.filter(user=OuterRef('pk'))
        )
    ).order_by('first_name', 'last_name')[:20]

    results = []
    for student in students:
        program_name = student.program.name if student.program else ''
        results.append({
            'id': student.id,
            'first_name': student.first_name,
            'last_name': student.last_name,
            'student_id': student.student_id or '',
            'program': program_name,
            'has_transcript': student.has_transcript_ann,
        })

    return Response(results)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_my_advisor(request):
    """
    GET /api/auth/my-advisor/
    Returns the assigned advisor's name for the logged-in student.
    Uses the same matching logic as the advisor booking system.
    """
    user = request.user
    if user.user_type != 'student':
        return Response({'advisor_name': None})

    from advising.models import Advisor
    # Mirror the logic in advising/views.py get_assigned_advisor_for_student
    advisor = None
    if user.program:
        for a in Advisor.objects.filter(is_active=True).select_related('user'):
            if user.program.name in a.assigned_majors:
                advisor = a
                break

    if not advisor:
        # Fallback: first active advisor
        advisor = Advisor.objects.filter(is_active=True).select_related('user').first()

    if advisor:
        full_name = advisor.user.get_full_name() or advisor.user.email
        return Response({'advisor_name': full_name})

    return Response({'advisor_name': None})


@api_view(['GET'])
@permission_classes([AllowAny])
def platform_stats(request):
    """
    GET /api/auth/platform-stats/
    Returns public platform statistics for the login page.
    No authentication required.
    """
    from flowchart.models import Course
    students = User.objects.filter(user_type='student').count()
    advisors = User.objects.filter(user_type='advisor').count()
    courses  = Course.objects.count()
    programs = Program.objects.count()
    return Response({
        'students': students,
        'advisors': advisors,
        'courses': courses,
        'programs': programs,
    })
