"""
Transcript API Views

Endpoints:
- POST /api/transcript/upload/ - Upload CSV transcript
- GET /api/transcript/ - Get user's transcript with all courses
- GET /api/transcript/stats/ - Get transcript statistics
- DELETE /api/transcript/ - Delete transcript
"""

import io
import pandas as pd
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.db import transaction

from .models import Transcript, CourseRecord
from .serializers import (
    TranscriptSerializer,
    TranscriptUploadSerializer,
)
from utils.parse_csv_transcript import load_transcript_csv_with_meta


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upload_transcript(request):
    """
    Upload and parse CSV transcript.
    
    Deletes existing transcript and creates new one with cleaned data.
    Applies academic rules from Streamlit logic:
    - Remove E* courses (not counted toward major)
    - Remove ** (retaken attempts)
    - Mark IP grades as in_progress
    - Keep only completed & graded courses
    - Keep latest valid attempt per course
    """
    
    serializer = TranscriptUploadSerializer(data=request.data)
    if not serializer.is_valid():
        print("Serializer validation failed:", serializer.errors)
        return Response(
            {'error': 'Invalid file upload', 'details': serializer.errors},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    csv_file = serializer.validated_data['file']
    
    try:
        # Parse CSV
        print(f"Parsing CSV file: {csv_file.name}")
        file_bytes = io.BytesIO(csv_file.read())
        raw_df, meta = load_transcript_csv_with_meta(file_bytes)
        print(f"Parsed {len(raw_df)} rows, metadata: {meta}")
        
        # Apply cleaning rules (from Streamlit)
        clean_df = _clean_transcript_df(raw_df)
        print(f"After cleaning: {len(clean_df)} rows")
        
        if clean_df.empty:
            return Response(
                {'error': 'No valid courses found after applying academic rules.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Create/update transcript in database
        with transaction.atomic():
            # Delete existing transcript if exists
            Transcript.objects.filter(user=request.user).delete()
            
            # Create new transcript
            transcript = Transcript.objects.create(
                user=request.user,
                student_name=meta.get('name', ''),
                school=meta.get('school', ''),
                program_name=meta.get('program', ''),
                admitted_term=meta.get('admitted', ''),
                level_standing=meta.get('level_standing', ''),
                nationality=meta.get('nationality', ''),
                filename=csv_file.name,
            )
            
            # Create course records
            course_records = []
            for _, row in clean_df.iterrows():
                # Convert pandas NaN to None for Django DecimalField
                credits = row.get('credits')
                credits = None if pd.isna(credits) else credits
                
                quality_points = row.get('quality_points')
                quality_points = None if pd.isna(quality_points) else quality_points
                
                course_records.append(
                    CourseRecord(
                        transcript=transcript,
                        course_code=row.get('course_code', ''),
                        course_title=row.get('course_title', ''),
                        credits=credits,
                        grade=row.get('grade', ''),
                        quality_points=quality_points,
                        status=row.get('status', 'completed'),
                        term=row.get('term', ''),
                        r_flag=row.get('r_flag', ''),
                    )
                )
            
            CourseRecord.objects.bulk_create(course_records)
            
            # Automatically generate and save JSON for other tabs
            transcript.course_json = transcript.generate_course_json()
            transcript.save()
        
        # Return created transcript
        response_serializer = TranscriptSerializer(transcript)
        return Response(
            {
                'message': 'Transcript uploaded successfully',
                'data': response_serializer.data,
                'rules_applied': [
                    'Removed E* courses (not counted toward major)',
                    'Removed ** retaken attempts',
                    'IP grades marked as in_progress',
                    'Only completed & graded courses retained',
                    'Latest valid attempt per course kept',
                ],
            },
            status=status.HTTP_201_CREATED
        )
    
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print("Upload error:", error_details)
        return Response(
            {'error': f'Failed to parse transcript: {str(e)}', 'details': str(type(e).__name__)},
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_transcript(request):
    """
    Get user's transcript with all course records.
    """
    
    try:
        transcript = Transcript.objects.prefetch_related('courses').get(
            user=request.user
        )
        serializer = TranscriptSerializer(transcript)
        return Response(serializer.data)
    
    except Transcript.DoesNotExist:
        return Response(
            {'error': 'No transcript found. Please upload your transcript first.'},
            status=status.HTTP_404_NOT_FOUND
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_transcript_stats(request):
    """
    Get transcript statistics only (for dashboard cards).
    """
    
    try:
        transcript = Transcript.objects.get(user=request.user)
        stats = transcript.get_stats()
        return Response(stats)
    
    except Transcript.DoesNotExist:
        return Response(
            {
                'completed': 0,
                'in_progress': 0,
                'pending': 0,
                'credits_earned': 0,
            }
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_transcript_json(request):
    """
    Get transcript as JSON representation for other tabs to use.
    
    Returns the course_json field which contains structured data
    for Course Flow, Graduation Timeline, and other features.
    """
    
    try:
        transcript = Transcript.objects.get(user=request.user)
        
        # Regenerate JSON if not exists or if requested
        if not transcript.course_json or request.query_params.get('refresh') == 'true':
            transcript.course_json = transcript.generate_course_json()
            transcript.save()
        
        return Response(transcript.course_json)
    
    except Transcript.DoesNotExist:
        return Response(
            {'error': 'No transcript found. Please upload your transcript first.'},
            status=status.HTTP_404_NOT_FOUND
        )


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_transcript(request):
    """
    Delete user's transcript and all course records.
    """
    
    try:
        transcript = Transcript.objects.get(user=request.user)
        transcript.delete()
        return Response(
            {'message': 'Transcript deleted successfully'},
            status=status.HTTP_204_NO_CONTENT
        )
    
    except Transcript.DoesNotExist:
        return Response(
            {'error': 'No transcript found'},
            status=status.HTTP_404_NOT_FOUND
        )


# -------------------------------------------------
# Helper: Cleaning Logic (from Streamlit)
# -------------------------------------------------

def _clean_transcript_df(df: pd.DataFrame) -> pd.DataFrame:
    """
    Apply academic rules to clean transcript data.
    
    Same logic as Streamlit clean_transcript_df function.
    """
    df = df.copy()
    
    # Normalize text for detection
    df['_row_text'] = df.apply(
        lambda r: ' '.join(str(v) for v in r.values).upper(),
        axis=1
    )
    
    # Remove E* (not counted toward major)
    df = df[~df['_row_text'].str.contains('E\\*', na=False, regex=True)]
    
    # Remove ** (retaken attempts)
    df = df[~df['_row_text'].str.contains('\\*\\*', na=False, regex=True)]
    
    # IP grade → in_progress
    if 'grade' in df.columns:
        df['grade'] = df['grade'].astype(str).str.strip()
        df.loc[df['grade'].str.upper() == 'IP', 'status'] = 'in_progress'
    
    # Keep only completed and in-progress courses
    if 'status' in df.columns:
        df = df[df['status'].isin(['completed', 'in_progress'])]
    
    # Keep only graded courses
    if 'grade' in df.columns:
        df = df[df['grade'].notna() & (df['grade'] != '')]
    
    # Keep latest valid attempt per course
    if 'term' in df.columns and 'course_code' in df.columns:
        df = (
            df.sort_values('term')
              .groupby('course_code', as_index=False)
              .tail(1)
        )
    
    df.drop(columns=['_row_text'], inplace=True)
    df.reset_index(drop=True, inplace=True)
    
    return df
