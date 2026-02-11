from django.conf import settings
from django.db import models
class StudentProfile(models.Model):
    user=models.OneToOneField(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name='student_profile')
    major_key=models.SlugField(max_length=32,blank=True)
    gpa=models.DecimalField(max_digits=3,decimal_places=2,null=True,blank=True)
    standing=models.CharField(max_length=32,blank=True)
    max_credits_per_term=models.PositiveSmallIntegerField(default=18)
class StudentCourseRecord(models.Model):
    STATUS_CHOICES=[("completed","completed"),("in_progress","in_progress"),("failed","failed"),("withdrawn","withdrawn")]
    student=models.ForeignKey(StudentProfile,on_delete=models.CASCADE,related_name='courses')
    course_code=models.CharField(max_length=32)
    course_title=models.CharField(max_length=256,blank=True)
    grade=models.CharField(max_length=8,blank=True)
    credits=models.DecimalField(max_digits=4,decimal_places=2,null=True,blank=True)
    status=models.CharField(max_length=16,choices=STATUS_CHOICES)
    term_taken=models.CharField(max_length=32,blank=True)
    class Meta: indexes=[models.Index(fields=["student","course_code"])]
class TranscriptUpload(models.Model):
    student=models.ForeignKey(StudentProfile,on_delete=models.CASCADE,related_name='uploads')
    file=models.FileField(upload_to='transcripts/')
    created_at=models.DateTimeField(auto_now_add=True)
    ocr_used=models.BooleanField(default=False)
    parsed_json=models.JSONField(default=dict,blank=True)
    confirmed=models.BooleanField(default=False)
class ParsedRow(models.Model):
    upload=models.ForeignKey(TranscriptUpload,on_delete=models.CASCADE,related_name='rows')
    course_code=models.CharField(max_length=32,blank=True)
    course_title=models.CharField(max_length=256,blank=True)
    grade=models.CharField(max_length=8,blank=True)
    credits=models.CharField(max_length=16,blank=True)
    status=models.CharField(max_length=16,blank=True)
    term=models.CharField(max_length=32,blank=True)
    drop=models.BooleanField(default=False)
    in_major=models.BooleanField(default=True)
    resolver=models.CharField(max_length=16,blank=True)
    resolved_course_code=models.CharField(max_length=32,blank=True)
