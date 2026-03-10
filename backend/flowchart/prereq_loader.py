"""
Reusable utility to load all prerequisites and corequisites from
COURSE DESCRIPTIONS.docx into the database.

Called automatically:
  • After every schedule upload via the Manager Dashboard
  • After every schedule save in Django Admin

Can also be triggered manually with uploaded file bytes (Manager Dashboard).

Returns a stats dict so callers can surface results to the user.
"""

import os
import tempfile
from django.db import transaction


def load_prereqs_coreqs_from_docx(file_bytes: bytes = None):
    """
    Load (or reload) all CoursePrerequisite and CourseCorequisite records.

    Args:
        file_bytes: Raw bytes of COURSE DESCRIPTIONS.docx.  When supplied the
                    file is processed directly from memory (no disk lookup).
                    When None the function falls back to looking for the file
                    at _streamlit_prototypes/data/COURSE DESCRIPTIONS.docx.

    Returns:
        dict with keys:
            success (bool)
            error   (str, only when success=False)
            placeholder_courses_created (int)
            prereqs_created  (int)
            coreqs_created   (int)
            coreqs_skipped   (int)
    """
    from flowchart.management.commands.load_course_descriptions import (
        extract_prerequisites_corequisites,
    )
    from flowchart.models import Course, CoursePrerequisite, CourseCorequisite

    # ── Resolve DOCX path ─────────────────────────────────────────────────
    _tmp_file = None  # keep reference so we can clean it up

    if file_bytes is not None:
        # Write to a named temp file so extract_prerequisites_corequisites
        # (which expects a file path) can open it normally.
        _tmp_file = tempfile.NamedTemporaryFile(suffix='.docx', delete=False)
        _tmp_file.write(file_bytes)
        _tmp_file.flush()
        _tmp_file.close()
        docx_path = _tmp_file.name
    else:
        # Fall back to the well-known on-disk location
        module_dir = os.path.dirname(os.path.abspath(__file__))   # backend/flowchart/
        backend_dir = os.path.dirname(module_dir)                  # backend/
        root_dir = os.path.dirname(backend_dir)                    # workspace root

        docx_path = os.path.join(
            root_dir, '_streamlit_prototypes', 'data', 'COURSE DESCRIPTIONS.docx'
        )

        if not os.path.exists(docx_path):
            return {
                'success': False,
                'error': (
                    'COURSE DESCRIPTIONS.docx not found. '
                    'Expected path: _streamlit_prototypes/data/COURSE DESCRIPTIONS.docx'
                ),
                'placeholder_courses_created': 0,
                'prereqs_created': 0,
                'coreqs_created': 0,
                'coreqs_skipped': 0,
            }

    # ── Extract prereq/coreq data from DOCX ──────────────────────────────
    try:
        course_data = extract_prerequisites_corequisites(docx_path)
    except Exception as exc:
        _cleanup_tmp(_tmp_file)
        return {
            'success': False,
            'error': f'Failed to parse COURSE DESCRIPTIONS.docx: {exc}',
            'placeholder_courses_created': 0,
            'prereqs_created': 0,
            'coreqs_created': 0,
            'coreqs_skipped': 0,
        }
    finally:
        _cleanup_tmp(_tmp_file)

    with transaction.atomic():
        # ── Build multimap: code → [Course, ...] ──────────────────────────
        course_multimap = {}
        for course in Course.objects.all():
            if course.code:
                course_multimap.setdefault(course.code, []).append(course)

        # Single-instance map used for corequisite FK targets
        coreq_target_map = {
            code: instances[0] for code, instances in course_multimap.items()
        }

        # ── Create placeholder courses for codes not yet in DB ────────────
        courses_created = 0
        for code, data in course_data.items():
            if code not in course_multimap:
                course = Course.objects.create(
                    code=code,
                    title=data.get('title', ''),
                    credits=data.get('credits', 3),
                    year='',
                    semester='',
                )
                course_multimap[code] = [course]
                coreq_target_map[code] = course
                courses_created += 1

        # ── Clear all existing prereq / coreq records ─────────────────────
        CourseCorequisite.objects.all().delete()
        CoursePrerequisite.objects.all().delete()

        # ── Recreate CoursePrerequisite records ───────────────────────────
        prereq_count = 0
        for code, data in course_data.items():
            if 'prerequisites' not in data:
                continue
            if code not in course_multimap:
                continue
            for course_instance in course_multimap[code]:
                CoursePrerequisite.objects.create(
                    course=course_instance,
                    prerequisite_logic=data['prerequisites'],
                )
                prereq_count += 1

        # ── Recreate CourseCorequisite records ────────────────────────────
        coreq_count = 0
        coreq_skipped = 0
        for code, data in course_data.items():
            if 'corequisites' not in data:
                continue
            if code not in course_multimap:
                continue
            for coreq_code in data['corequisites']:
                if coreq_code not in coreq_target_map:
                    coreq_skipped += 1
                    continue
                coreq_target = coreq_target_map[coreq_code]
                for course_instance in course_multimap[code]:
                    CourseCorequisite.objects.create(
                        course=course_instance,
                        corequisite_course=coreq_target,
                    )
                    coreq_count += 1

    return {
        'success': True,
        'error': None,
        'placeholder_courses_created': courses_created,
        'prereqs_created': prereq_count,
        'coreqs_created': coreq_count,
        'coreqs_skipped': coreq_skipped,
    }


def _cleanup_tmp(tmp_file):
    """Delete a NamedTemporaryFile safely (ignore errors if already gone)."""
    if tmp_file is not None:
        try:
            os.unlink(tmp_file.name)
        except OSError:
            pass
