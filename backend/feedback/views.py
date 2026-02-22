"""
Feedback API Views

Provides endpoints for submitting and retrieving feedback.
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny, IsAdminUser
from rest_framework.response import Response
from django.db.models import Avg, Count, Q
from .models import Feedback
from .serializers import FeedbackSerializer, FeedbackStatisticsSerializer
from .email_service import send_thank_you_email


@api_view(['POST'])
@permission_classes([AllowAny])
def submit_feedback(request):
    """
    Submit new feedback.
    
    POST /api/feedback/submit/
    Body: {
        "email": "student@aurak.ac.ae",
        "category": "Chatbot",
        "rating": 5,
        "feedback": "Great experience!"
    }
    """
    serializer = FeedbackSerializer(data=request.data)
    
    if serializer.is_valid():
        feedback = serializer.save()
        
        # Try to send confirmation email
        email_sent = send_thank_you_email(
            feedback.email,
            feedback.category,
            feedback.rating,
            feedback.feedback
        )
        
        # Update email_sent status
        feedback.email_sent = email_sent
        feedback.save()
        
        response_data = FeedbackSerializer(feedback).data
        
        if email_sent:
            return Response(
                {
                    'message': 'Feedback submitted successfully! Check your email for confirmation.',
                    'data': response_data
                },
                status=status.HTTP_201_CREATED
            )
        else:
            return Response(
                {
                    'message': 'Feedback submitted successfully, but confirmation email could not be sent.',
                    'data': response_data
                },
                status=status.HTTP_201_CREATED
            )
    
    return Response(
        {
            'message': 'Invalid feedback data',
            'errors': serializer.errors
        },
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_all_feedback(request):
    """
    Get all feedback entries (admin only).
    
    GET /api/feedback/all/
    
    Query parameters:
        - category: Filter by category (optional)
        - rating: Filter by rating (optional)
        - search: Search in email and feedback text (optional)
    """
    queryset = Feedback.objects.all()
    
    # Apply filters
    category = request.query_params.get('category')
    if category:
        queryset = queryset.filter(category=category)
    
    rating_filter = request.query_params.get('rating')
    if rating_filter:
        try:
            queryset = queryset.filter(rating=int(rating_filter))
        except ValueError:
            pass
    
    search = request.query_params.get('search')
    if search:
        queryset = queryset.filter(
            Q(email__icontains=search) |
            Q(feedback__icontains=search)
        )
    
    serializer = FeedbackSerializer(queryset, many=True)
    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_feedback_statistics(request):
    """
    Get feedback statistics (admin only).
    
    GET /api/feedback/statistics/
    
    Returns:
        - total: Total number of feedback entries
        - average_rating: Average rating
        - positive: Count of ratings >= 4
        - neutral: Count of ratings == 3
        - negative: Count of ratings <= 2
        - by_category: Breakdown by category
    """
    total = Feedback.objects.count()
    
    if total == 0:
        return Response({
            'total': 0,
            'average_rating': 0,
            'positive': 0,
            'neutral': 0,
            'negative': 0,
            'by_category': {}
        }, status=status.HTTP_200_OK)
    
    avg_rating = Feedback.objects.aggregate(Avg('rating'))['rating__avg'] or 0
    positive = Feedback.objects.filter(rating__gte=4).count()
    neutral = Feedback.objects.filter(rating=3).count()
    negative = Feedback.objects.filter(rating__lte=2).count()
    
    # Category breakdown
    by_category = {}
    for category_code, category_name in Feedback.CATEGORY_CHOICES:
        count = Feedback.objects.filter(category=category_code).count()
        if count > 0:
            avg = Feedback.objects.filter(category=category_code).aggregate(Avg('rating'))['rating__avg']
            by_category[category_code] = {
                'count': count,
                'average_rating': round(avg, 2) if avg else 0
            }
    
    stats = {
        'total': total,
        'average_rating': round(avg_rating, 2),
        'positive': positive,
        'neutral': neutral,
        'negative': negative,
        'by_category': by_category
    }
    
    return Response(stats, status=status.HTTP_200_OK)


@api_view(['DELETE'])
@permission_classes([IsAdminUser])
def delete_feedback(request, feedback_id):
    """
    Delete a specific feedback entry (admin only).
    
    DELETE /api/feedback/delete/<id>/
    """
    try:
        feedback = Feedback.objects.get(id=feedback_id)
        feedback.delete()
        return Response(
            {'message': 'Feedback deleted successfully'},
            status=status.HTTP_200_OK
        )
    except Feedback.DoesNotExist:
        return Response(
            {'message': 'Feedback not found'},
            status=status.HTTP_404_NOT_FOUND
        )
