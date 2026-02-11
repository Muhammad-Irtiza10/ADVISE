from django.urls import path
from .views_transcript import TranscriptUploadView, TranscriptPreviewView, TranscriptConfirmView
urlpatterns=[
 path('transcripts/upload/', TranscriptUploadView.as_view(), name='transcripts-upload'),
 path('transcripts/<int:pk>/preview/', TranscriptPreviewView.as_view(), name='transcripts-preview'),
 path('transcripts/<int:pk>/confirm/', TranscriptConfirmView.as_view(), name='transcripts-confirm'),
]
