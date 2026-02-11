"""
Django management command to parse COURSE DESCRIPTIONS.docx and populate database.

Usage:
    python manage.py load_course_descriptions
"""

import os
import re
import io
from django.core.management.base import BaseCommand
from django.db import transaction
from docx import Document
from flowchart.models import Course, CoursePrerequisite, CourseCorequisite


def norm_code(code):
    """Normalize course code formatting (remove extra spaces)"""
    return re.sub(r'\s+', ' ', code.strip().upper())


def parse_prerequisite_logic(prereq_text):
    """
    Parses prerequisite text to extract course combinations with AND/OR logic.
    Handles parentheses and complex logic like: "MATH 113 and (CSCI 112 or CSCI 114)"
    
    Returns a list where:
    - Each element represents an OR option
    - If element is a list, those courses are connected by AND
    - If element is a string, it's a single requirement
    """
    # Extract all course codes
    course_codes = re.findall(r'\b([A-Z]{4}\s+\d{3})\b', prereq_text)
    
    if not course_codes:
        return []
    
    # Normalize the text
    text = prereq_text.strip()
    text_lower = text.lower()
    
    # Handle parentheses: "A and (B or C)" means (A AND B) OR (A AND C)
    if '(' in text and ')' in text:
        # Extract what's outside parentheses (the AND part)
        outside_match = re.search(r'([A-Z]{4}\s+\d{3}(?:\s+and\s+[A-Z]{4}\s+\d{3})*)\s+and\s+\(', text, re.IGNORECASE)
        # Extract what's inside parentheses (the OR part)
        inside_match = re.search(r'\(([^)]+)\)', text)
        
        if outside_match and inside_match:
            outside_courses = re.findall(r'\b([A-Z]{4}\s+\d{3})\b', outside_match.group(1))
            inside_text = inside_match.group(1)
            inside_courses = re.findall(r'\b([A-Z]{4}\s+\d{3})\b', inside_text)
            
            # Normalize courses
            outside_courses = [norm_code(c) for c in outside_courses]
            inside_courses = [norm_code(c) for c in inside_courses]
            
            # Create combinations: each inside course combined with all outside courses
            result = []
            for inside_course in inside_courses:
                combo = outside_courses + [inside_course]
                result.append(combo)
            return result
    
    # Simple OR without AND: "A or B or C"
    if ' or ' in text_lower and ' and ' not in text_lower:
        courses = [norm_code(c) for c in course_codes]
        return courses  # Return as separate options
    
    # Simple AND without OR: "A and B and C"
    if ' and ' in text_lower and ' or ' not in text_lower:
        courses = [norm_code(c) for c in course_codes]
        return [courses]  # All courses required together
    
    # Complex case: "A and B or C" (without parentheses)
    if ' and ' in text_lower and ' or ' in text_lower:
        # Split by 'or' to get the branches
        or_parts = re.split(r'\s+or\s+', text, flags=re.IGNORECASE)
        
        # Check if the first part has 'and'
        if len(or_parts) >= 2 and ' and ' in or_parts[0].lower():
            # Extract courses from the first AND part
            first_part_courses = re.findall(r'\b([A-Z]{4}\s+\d{3})\b', or_parts[0])
            
            if len(first_part_courses) >= 2:
                # The first course(s) before the last one are common
                # The pattern is: "A and B or C" = (A AND B) OR (A AND C)
                common_courses = [norm_code(c) for c in first_part_courses[:-1]]
                first_option_last = norm_code(first_part_courses[-1])
                
                result = []
                # First combination: all from first part
                result.append(common_courses + [first_option_last])
                
                # Subsequent combinations: common courses + each OR option
                for i in range(1, len(or_parts)):
                    other_courses = re.findall(r'\b([A-Z]{4}\s+\d{3})\b', or_parts[i])
                    if other_courses:
                        for other in other_courses:
                            result.append(common_courses + [norm_code(other)])
                
                return result
        
        # Fallback: treat each OR branch independently
        result = []
        for part in or_parts:
            part_courses = re.findall(r'\b([A-Z]{4}\s+\d{3})\b', part)
            if part_courses:
                part_courses = [norm_code(c) for c in part_courses]
                if len(part_courses) > 1:
                    result.append(part_courses)
                else:
                    result.append(part_courses[0])
        return result
    
    # Single course
    return [norm_code(course_codes[0])]


def extract_prerequisites_corequisites(file_path):
    """
    Extracts prerequisites and corequisites from a course descriptions DOCX document.
    Returns a dictionary mapping course codes to their prereqs/coreqs.
    """
    doc = Document(file_path)
    results = {}
    
    # Read all paragraphs
    paragraphs = [para.text.strip() for para in doc.paragraphs if para.text.strip()]
    
    i = 0
    while i < len(paragraphs):
        para = paragraphs[i]
        
        # Check if this paragraph starts with a course code
        course_match = re.match(r'^([A-Z]{4}\s+\d{3})\s+', para)
        if not course_match:
            i += 1
            continue
        
        course_code = norm_code(course_match.group(1))
        
        # Extract course title (everything after course code until credit hours or end)
        title_match = re.search(r'^[A-Z]{4}\s+\d{3}\s+(.+?)(?:\((\d+)\s+[Cc]redit)', para)
        if title_match:
            course_title = title_match.group(1).strip()
            credits = int(title_match.group(2))
        else:
            # Fallback: just take everything after course code
            course_title = para.replace(course_code, '').strip()[:100]
            credits = 3  # Default
        
        # Look ahead for prerequisites and corequisites in the next few paragraphs
        prerequisites = []
        corequisites = []
        
        # Check current and next 10 paragraphs for prereq/coreq info
        for j in range(i, min(i + 10, len(paragraphs))):
            check_para = paragraphs[j]
            
            # Stop if we hit another course code
            if j > i and re.match(r'^[A-Z]{4}\s+\d{3}\s+', check_para):
                break
            
            # Check for prerequisites
            if re.match(r'^Prerequisite\(s\):', check_para, re.IGNORECASE):
                prereq_text = re.sub(r'^Prerequisite\(s\):\s*', '', check_para, flags=re.IGNORECASE).strip()
                
                # Skip if it's empty
                if not prereq_text or prereq_text.lower() in ['none', 'n/a', '']:
                    continue
                
                # Check for course codes
                found_codes = re.findall(r'\b([A-Z]{4}\s+\d{3})\b', prereq_text)
                
                if found_codes:
                    # Parse the logic (AND/OR combinations)
                    parsed_prereqs = parse_prerequisite_logic(prereq_text)
                    if parsed_prereqs:
                        # Check if there's also a credit hour requirement
                        credit_match = re.search(r'(\d+)\s+[Cc]redit\s+[Hh]ours?', prereq_text)
                        if credit_match:
                            # Add credit requirement first
                            prerequisites.append(f"Completion of {credit_match.group(1)} Credit Hours")
                        # Then add the parsed course prerequisites
                        prerequisites.extend(parsed_prereqs)
                else:
                    # No course codes found - check for credit hour or text requirements
                    credit_match = re.search(r'(\d+)\s+[Cc]redit\s+[Hh]ours?', prereq_text)
                    if credit_match:
                        prerequisites.append(f"Completion of {credit_match.group(1)} Credit Hours")
                    elif len(prereq_text) > 5:
                        # Store other text requirements
                        prerequisites.append(prereq_text)
            
            # Check for corequisites
            if re.match(r'^Corequisite\(s\):', check_para, re.IGNORECASE):
                coreq_text = re.sub(r'^Corequisite\(s\):\s*', '', check_para, flags=re.IGNORECASE).strip()
                
                # Skip if empty
                if not coreq_text or coreq_text.lower() in ['none', 'n/a', '']:
                    continue
                
                # Extract course codes
                found_codes = re.findall(r'\b([A-Z]{4}\s+\d{3})\b', coreq_text)
                if found_codes:
                    corequisites.extend([norm_code(code) for code in found_codes])
        
        # Store course info with prereqs/coreqs
        result_entry = {
            'title': course_title,
            'credits': credits
        }
        if prerequisites:
            result_entry["prerequisites"] = prerequisites
        if corequisites:
            result_entry["corequisites"] = corequisites
        
        results[course_code] = result_entry
        
        i += 1
    
    return results


class Command(BaseCommand):
    help = 'Parses COURSE DESCRIPTIONS.docx and populates Course, CoursePrerequisite, and CourseCorequisite models'

    def handle(self, *args, **options):
        # Path to DOCX file
        docx_path = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))),
            '_streamlit_prototypes',
            'data',
            'COURSE DESCRIPTIONS.docx'
        )
        
        if not os.path.exists(docx_path):
            self.stdout.write(self.style.ERROR(f'File not found: {docx_path}'))
            return
        
        self.stdout.write(self.style.SUCCESS(f'Reading {docx_path}...'))
        
        # Extract data
        course_data = extract_prerequisites_corequisites(docx_path)
        
        self.stdout.write(self.style.SUCCESS(f'Found {len(course_data)} courses'))
        
        # Populate database
        with transaction.atomic():
            # Clear existing data
            self.stdout.write('Clearing existing data...')
            CourseCorequisite.objects.all().delete()
            CoursePrerequisite.objects.all().delete()
            Course.objects.all().delete()
            
            # Create Course objects first
            self.stdout.write('Creating courses...')
            course_objects = {}
            for code, data in course_data.items():
                course = Course.objects.create(
                    code=code,
                    title=data.get('title', ''),
                    credits=data.get('credits', 3)
                )
                course_objects[code] = course
            
            self.stdout.write(self.style.SUCCESS(f'Created {len(course_objects)} courses'))
            
            # Create prerequisites
            self.stdout.write('Creating prerequisites...')
            prereq_count = 0
            for code, data in course_data.items():
                if 'prerequisites' in data and code in course_objects:
                    course = course_objects[code]
                    prereqs = data['prerequisites']
                    
                    # Store prerequisite logic as JSON
                    CoursePrerequisite.objects.create(
                        course=course,
                        prerequisite_logic=prereqs
                    )
                    prereq_count += 1
            
            self.stdout.write(self.style.SUCCESS(f'Created {prereq_count} prerequisite relationships'))
            
            # Create corequisites
            self.stdout.write('Creating corequisites...')
            coreq_count = 0
            for code, data in course_data.items():
                if 'corequisites' in data and code in course_objects:
                    course = course_objects[code]
                    coreqs = data['corequisites']
                    
                    for coreq_code in coreqs:
                        # Only create if the corequisite course exists in database
                        if coreq_code in course_objects:
                            CourseCorequisite.objects.create(
                                course=course,
                                corequisite_course=course_objects[coreq_code]
                            )
                            coreq_count += 1
            
            self.stdout.write(self.style.SUCCESS(f'Created {coreq_count} corequisite relationships'))
        
        self.stdout.write(self.style.SUCCESS('✓ Database populated successfully!'))
