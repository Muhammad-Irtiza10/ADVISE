from django.contrib import admin
from django.contrib import messages
from .models import Schedule, Course, CoursePrerequisite, CourseCorequisite


@admin.register(Schedule)
class ScheduleAdmin(admin.ModelAdmin):
    list_display = ['academic_year', 'major', 'created_at']
    list_filter = ['major', 'academic_year']
    search_fields = ['academic_year']
    ordering = ['-academic_year', 'major']
    
    def save_model(self, request, obj, form, change):
        """Override save to automatically parse schedule after upload."""
        # Save the schedule object first
        super().save_model(request, obj, form, change)
        
        # If a new file was uploaded or this is a new schedule, auto-parse it
        if 'docx_file' in form.changed_data or not change:
            try:
                # Import the parsing function
                from flowchart.management.commands.parse_schedule import read_docx_tables
                
                # Read the uploaded file
                with open(obj.docx_file.path, 'rb') as f:
                    file_bytes = f.read()
                
                # Parse the tables
                courses = read_docx_tables(file_bytes)
                
                if not courses:
                    messages.warning(request, f'No courses found in the schedule file.')
                    return
                
                # Update or create Course records
                created_count = 0
                updated_count = 0
                
                # Delete all existing courses for this schedule before re-parsing
                # so stale courses from a previous upload are removed
                Course.objects.filter(schedule=obj).delete()

                for course_data in courses:
                    code = course_data['code'] or ''
                    title = course_data['title']
                    year = course_data['year']
                    semester = course_data['semester']
                    credits = int(course_data['credits'])
                    
                    course, created = Course.objects.get_or_create(
                        schedule=obj,
                        code=code,
                        title=title,
                        year=year,
                        semester=semester,
                        defaults={'credits': credits}
                    )
                    
                    if created:
                        created_count += 1
                    else:
                        updated_count += 1
                
                messages.success(
                    request,
                    f'✅ Schedule parsed successfully! Created: {created_count} courses, Found existing: {updated_count} courses'
                )

                # ── Auto-load prerequisites/corequisites ─────────────────
                try:
                    from flowchart.prereq_loader import load_prereqs_coreqs_from_docx
                    prereq_stats = load_prereqs_coreqs_from_docx()
                    if prereq_stats.get('success'):
                        messages.info(
                            request,
                            f'🔗 Prerequisites/corequisites auto-loaded: '
                            f'{prereq_stats["prereqs_created"]} prereq records, '
                            f'{prereq_stats["coreqs_created"]} coreq records.'
                        )
                    else:
                        messages.warning(
                            request,
                            f'⚠️ Prereq auto-load skipped: {prereq_stats.get("error", "unknown error")}'
                        )
                except Exception as prereq_exc:
                    messages.warning(request, f'⚠️ Prereq auto-load failed: {str(prereq_exc)}')

            except Exception as e:
                messages.error(
                    request,
                    f'❌ Error parsing schedule: {str(e)}'
                )


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ['code', 'title', 'credits', 'year', 'semester', 'schedule']
    list_filter = ['schedule__major', 'schedule__academic_year', 'year', 'semester']
    search_fields = ['code', 'title']


@admin.register(CoursePrerequisite)
class CoursePrerequisiteAdmin(admin.ModelAdmin):
    list_display = ['course', 'prerequisite_logic']
    search_fields = ['course__code']


@admin.register(CourseCorequisite)
class CourseCorequisiteAdmin(admin.ModelAdmin):
    list_display = ['course', 'corequisite_course']
    search_fields = ['course__code', 'corequisite_course__code']
