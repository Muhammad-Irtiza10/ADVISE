from rest_framework import generics, permissions, status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from django.db import transaction
from django.conf import settings
from .models import StudentProfile, TranscriptUpload, ParsedRow, StudentCourseRecord
from .serializers import TranscriptUploadCreateSerializer, TranscriptUploadPreviewSerializer
from .services.parsing_v4 import run_transcript_parse_v4 as run_transcript_parse

class TranscriptUploadView(generics.CreateAPIView):
    permission_classes=[permissions.IsAuthenticated]
    serializer_class=TranscriptUploadCreateSerializer
    parser_classes=[MultiPartParser, FormParser]
    def perform_create(self, serializer):
        profile,_=StudentProfile.objects.get_or_create(user=self.request.user)
        upload=serializer.save(student=profile)
        parsed=run_transcript_parse(upload.file.path)
        rows_to_stage=parsed['rows']
        for r in rows_to_stage:
            ParsedRow.objects.create(upload=upload, course_code=r.get('course_code',''),
                course_title=r.get('course_title',''), grade=r.get('grade') or '',
                credits=str(r.get('credits','') or ''), status=r.get('status',''),
                term=r.get('term',''))
        upload.ocr_used=parsed.get('ocr_used',False)
        upload.parsed_json={'meta':parsed.get('meta',{})}
        upload.save()

class TranscriptPreviewView(generics.RetrieveAPIView):
    permission_classes=[permissions.IsAuthenticated]
    serializer_class=TranscriptUploadPreviewSerializer
    queryset=TranscriptUpload.objects.all()
    def get_queryset(self):
        return TranscriptUpload.objects.filter(student__user=self.request.user, confirmed=False)

class TranscriptConfirmView(generics.UpdateAPIView):
    permission_classes=[permissions.IsAuthenticated]
    serializer_class=TranscriptUploadPreviewSerializer
    queryset=TranscriptUpload.objects.all()
    @transaction.atomic
    def update(self, request, *args, **kwargs):
        upload=self.get_object()
        if upload.student.user!=request.user:
            return Response({'detail':'Forbidden'}, status=status.HTTP_403_FORBIDDEN)
        rows=request.data.get('rows',[])
        id_to_row={r.get('id'):r for r in rows if r.get('id')}
        for pr in upload.rows.all():
            data=id_to_row.get(pr.id)
            if data:
                for f in ['course_code','course_title','grade','credits','status','term','drop']:
                    if f in data: setattr(pr, f, data[f] if data[f] is not None else '')
                pr.save()
        StudentCourseRecord.objects.filter(student=upload.student).delete()
        for pr in upload.rows.filter(drop=False):
            StudentCourseRecord.objects.create(student=upload.student, course_code=pr.course_code,
                course_title=pr.course_title, grade=pr.grade, credits=(None if pr.credits in ('',None) else pr.credits),
                status=pr.status or 'completed', term_taken=pr.term or '')
        upload.confirmed=True; upload.save()
        return Response({'detail':'confirmed'})
