"""
Management command to parse schedule DOCX files and populate Course records.

Usage:
    python manage.py parse_schedule <academic_year> <major>
    
Example:
    python manage.py parse_schedule 2021-2022 CS
"""

import re
import io
from typing import List, Dict, Tuple, Optional
from docx import Document

from django.core.management.base import BaseCommand, CommandError
from flowchart.models import Schedule, Course


def norm_code(s: str) -> str:
    """Normalize course code."""
    return re.sub(r"\s+", " ", (s or "").strip().upper())


def as_float(x: str) -> Optional[float]:
    """Convert string to float, handling various formats."""
    x = (x or "").strip()
    if not x:
        return None
    try:
        return float(x)
    except Exception:
        m = re.search(r"\d+(?:\.\d+)?", x)
        return float(m.group()) if m else None


def header_to_year_sem(text: str) -> Tuple[Optional[str], Optional[str]]:
    """
    Convert header text to year and semester codes.
    
    Examples:
        "First Year, First Semester" -> ("Y1", "S1")
        "Second Year, Summer" -> ("Y2", "S3")
    """
    t = (text or "").strip().lower()
    parts = [p.strip() for p in t.split(",")]
    
    # Handle year part
    year = None
    if len(parts) > 0:
        year_part = parts[0]
        if "first year" in year_part:
            year = "Y1"
        elif "second year" in year_part:
            year = "Y2"
        elif "third year" in year_part:
            year = "Y3"
        elif "fourth year" in year_part:
            year = "Y4"
    
    # Handle semester part
    sem = None
    if len(parts) > 1:
        sem_part = parts[1]
        if "first semester" in sem_part:
            sem = "S1"
        elif "second semester" in sem_part:
            sem = "S2"
        elif "summer" in sem_part:
            sem = "S3"
    else:
        # Try to find semester in whole text if no comma separation
        if "first semester" in t:
            sem = "S1"
        elif "second semester" in t:
            sem = "S2"
        elif "summer" in t:
            sem = "S3"
    
    return (year, sem)


def read_docx_tables(file_bytes: bytes) -> List[Dict]:
    """
    Parse schedule DOCX file and extract courses with year/semester info.
    
    Returns:
        List of dicts with keys: code, title, credits, year, semester
    """
    doc = Document(io.BytesIO(file_bytes))
    tables = list(doc.tables)
    
    rows_out: List[Dict] = []
    
    for tbl in tables:
        if len(tbl.rows) == 0:
            continue
        
        header_row = tbl.rows[0]
        ncols = len(tbl.columns)
        
        # Get semester info for both left and right sides
        left_header = header_row.cells[0].text.strip() if len(header_row.cells) > 0 else ""
        right_header = header_row.cells[3].text.strip() if len(header_row.cells) > 3 else ""
        
        left_year, left_sem = header_to_year_sem(left_header)
        right_year, right_sem = header_to_year_sem(right_header)
        
        # Define column groups for left and right sides
        if ncols >= 6:
            L = (0, 1, 2)  # Left: code, title, credits
            R = (3, 4, 5)  # Right: code, title, credits
        elif ncols >= 3:
            L = (0, 1, 2)
            R = None
        else:
            L = None
            R = None
        
        # Iterate through rows, skipping header
        for row in tbl.rows[1:]:
            cells = [c.text.strip() for c in row.cells]
            joined = " ".join(cells).lower()
            
            # Skip subtotal/header rows
            if "subtotal" in joined or "course code" in joined:
                continue
            
            def grab(triplet, year_val, sem_val):
                """Extract course info from a column triplet."""
                if triplet is None:
                    return None
                a, b, c = triplet
                if a >= len(cells):
                    return None
                
                code = norm_code(cells[a])
                title = cells[b].strip() if b < len(cells) else ""
                credits = as_float(cells[c]) if c < len(cells) else None
                
                # Include rows that have either a code or a title with credits
                if not code and not title:
                    return None
                if not code and credits is None:
                    return None
                
                return {
                    "code": code,
                    "title": title,
                    "credits": credits or 3,  # Default to 3 credits
                    "year": year_val,
                    "semester": sem_val,
                }
            
            # Process left side
            if L is not None and left_year and left_sem:
                left_data = grab(L, left_year, left_sem)
                if left_data:
                    rows_out.append(left_data)
            
            # Process right side
            if R is not None and right_year and right_sem:
                right_data = grab(R, right_year, right_sem)
                if right_data:
                    rows_out.append(right_data)
    
    return rows_out


class Command(BaseCommand):
    help = 'Parse a schedule DOCX file and update Course records with year/semester info'
    
    def add_arguments(self, parser):
        parser.add_argument(
            'academic_year',
            type=str,
            help='Academic year (e.g., 2021-2022)'
        )
        parser.add_argument(
            'major',
            type=str,
            choices=['CS', 'CE'],
            help='Major: CS or CE'
        )
    
    def handle(self, *args, **options):
        academic_year = options['academic_year']
        major = options['major']
        
        # Find the schedule
        try:
            schedule = Schedule.objects.get(academic_year=academic_year, major=major)
        except Schedule.DoesNotExist:
            raise CommandError(f'Schedule not found: {academic_year} {major}')
        
        self.stdout.write(f'Parsing schedule: {schedule}')
        self.stdout.write(f'File: {schedule.docx_file.path}')
        
        # Read the DOCX file
        with open(schedule.docx_file.path, 'rb') as f:
            file_bytes = f.read()
        
        # Parse the tables
        courses = read_docx_tables(file_bytes)
        
        if not courses:
            raise CommandError('No courses found in the schedule file')
        
        self.stdout.write(f'Found {len(courses)} courses in schedule')
        
        # Update or create Course records
        created_count = 0
        updated_count = 0
        
        for course_data in courses:
            code = course_data['code']
            if not code:
                continue
            
            # Get or create the course
            course, created = Course.objects.get_or_create(
                code=code,
                defaults={
                    'title': course_data['title'],
                    'credits': int(course_data['credits']),
                    'year': course_data['year'],
                    'semester': course_data['semester'],
                }
            )
            
            if created:
                created_count += 1
                self.stdout.write(
                    self.style.SUCCESS(f'  ✓ Created: {code} ({course_data["year"]}/{course_data["semester"]})')
                )
            else:
                # Update year/semester
                course.year = course_data['year']
                course.semester = course_data['semester']
                
                # Update title and credits if empty
                if not course.title:
                    course.title = course_data['title']
                if not course.credits:
                    course.credits = int(course_data['credits'])
                
                course.save()
                updated_count += 1
                self.stdout.write(
                    f'  → Updated: {code} ({course_data["year"]}/{course_data["semester"]})'
                )
        
        self.stdout.write(self.style.SUCCESS(
            f'\n✅ Done! Created: {created_count}, Updated: {updated_count}'
        ))
