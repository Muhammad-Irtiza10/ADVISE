import io
import os
import re
import json
from typing import List, Dict, Tuple, Optional

import streamlit as st
import pandas as pd
import streamlit_cytoscapejs as st_cytoscape
from docx import Document
import networkx as nx
from pyvis.network import Network

# ---------------------------
# Helpers: normalize + parsing
# ---------------------------

def norm_code(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").strip().upper())

def as_float(x: str) -> Optional[float]:
    x = (x or "").strip()
    if not x:
        return None
    try:
        return float(x)
    except Exception:
        # Sometimes credits show like "3" or "3.00" or "1 (lab)"
        m = re.search(r"\d+(?:\.\d+)?", x)
        return float(m.group()) if m else None

# ---------------------------
# Course Description Parsing
# ---------------------------

def parse_prerequisite_logic(prereq_text: str) -> List:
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
    
    # Complex case: "A and B or C" or "A and B or D" (without parentheses)
    # Parse this more carefully - check if the structure is "X and Y or Z"
    if ' and ' in text_lower and ' or ' in text_lower:
        # Try to detect pattern: "COURSE1 and COURSE2 or COURSE3"
        # This typically means: (COURSE1 AND COURSE2) OR (COURSE1 AND COURSE3)
        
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

def extract_prerequisites_corequisites(file_bytes: bytes, course_codes: List[str]) -> Dict[str, Dict]:
    """
    Extracts prerequisites and corequisites from a course descriptions document.
    Returns a dictionary mapping course codes to their prereqs/coreqs.
    """
    doc = Document(io.BytesIO(file_bytes))
    results = {}
    
    # Normalize all course codes we're looking for
    normalized_codes = {norm_code(code): code for code in course_codes if code}
    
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
        
        # Only process if this is a course we're tracking
        if course_code not in normalized_codes:
            i += 1
            continue
        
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
                
                # Skip if it's empty or just says "Corequisite(s):" or similar
                if not prereq_text or prereq_text.lower() in ['none', 'n/a', ''] or prereq_text.lower().startswith('corequisite'):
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
                    # No course codes found - check for credit hour requirements
                    credit_match = re.search(r'(\d+)\s+[Cc]redit\s+[Hh]ours?', prereq_text)
                    if credit_match:
                        prerequisites.append(f"Completion of {credit_match.group(1)} Credit Hours")
                    else:
                        # Store other text requirements (but filter out very short/meaningless text)
                        if len(prereq_text) > 5:  # Avoid storing single digits or very short strings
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
                else:
                    # Store other text if meaningful
                    if len(coreq_text) > 3:  # Avoid storing very short strings
                        corequisites.append(coreq_text)
        
        # Store results only if we found something meaningful
        result_entry = {}
        if prerequisites:
            result_entry["prerequisites"] = prerequisites
        if corequisites:
            result_entry["corequisites"] = corequisites
        
        if result_entry:
            results[course_code] = result_entry
        
        i += 1
    
    return results

# ---------------------------
# Year/Semester parsing
# ---------------------------

HEAD_PATTERNS = [
    (re.compile(r"\bfirst year\b.*\bfirst semester\b", re.I), ("Y1", "S1")),
    (re.compile(r"\bfirst year\b.*\bsecond semester\b", re.I), ("Y1", "S2")),
    (re.compile(r"\bsecond year\b.*\bfirst semester\b", re.I), ("Y2", "S1")),
    (re.compile(r"\bsecond year\b.*\bsecond semester\b", re.I), ("Y2", "S2")),
    (re.compile(r"\bsecond year\b.*\bsummer\b", re.I), ("Y2", "S3")),
    (re.compile(r"\bthird year\b.*\bfirst semester\b", re.I), ("Y3", "S1")),
    (re.compile(r"\bthird year\b.*\bsecond semester\b", re.I), ("Y3", "S2")),
    (re.compile(r"\bthird year\b.*\bsummer\b", re.I), ("Y3", "S3")),
    (re.compile(r"\bfourth year\b.*\bfirst semester\b", re.I), ("Y4", "S1")),
    (re.compile(r"\bfourth year\b.*\bsecond semester\b", re.I), ("Y4", "S2")),
]

def header_to_year_sem(text: str) -> Tuple[Optional[str], Optional[str]]:
    t = (text or "").strip().lower()
    parts = [p.strip() for p in t.split(",")]
    
    # Handle year part (should be first part)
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
    
    # Handle semester part (should be second part, if present)
    sem = None
    if len(parts) > 1:
        sem_part = parts[1]
        if "first semester" in sem_part:
            sem = "S1"
        elif "second semester" in sem_part:
            sem = "S2"
        elif "summer" in sem_part:
            sem = "S3"
    # If no comma separation, try to find semester in the whole text
    else:
        if "first semester" in t:
            sem = "S1"
        elif "second semester" in t:
            sem = "S2"
        elif "summer" in t:
            sem = "S3"
    
    return (year, sem)

# ---------------------------
# DOCX Parsing (Updated)
# ---------------------------

def read_docx_tables(file_bytes: bytes) -> List[Dict]:
    """
    Reads a Word file with program schedule tables.
    Handles split semester format where each table has two semester sections.
    """
    doc = Document(io.BytesIO(file_bytes))
    tables = list(doc.tables)
    paragraphs = list(doc.paragraphs)

    rows_out: List[Dict] = []
    para_index = 0  # heuristic pointer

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
            L = (0, 1, 2); R = (3, 4, 5)  # Left and Right columns
        elif ncols >= 3:
            L = (0, 1, 2); R = None
        else:
            L = None; R = None        # Iterate through rows, skipping the first row with Year/Semester info
        for row in tbl.rows[1:]:
            cells = [c.text.strip() for c in row.cells]
            joined = " ".join(cells).lower()
            if "subtotal" in joined or "course code" in joined:
                continue

            def grab(triplet):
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
                if not code and title and credits is not None:
                    code = ""  # Empty code for courses without codes
                return {"code": code, "title": title, "credits": credits}

            left = grab(L)
            right = grab(R)

            # Add year/semester info based on which side the course comes from
            if left:
                left["year"] = left_year
                left["semester"] = left_sem
                rows_out.append(left)
            if right:
                right["year"] = right_year
                right["semester"] = right_sem
                rows_out.append(right)

        para_index = len(paragraphs)  # advance pointer roughly

    # Process all rows, including those without codes
    processed_rows = []
    by_code = {}
    code_counter = {}  # Track how many times each code appears
    
    for r in rows_out:
        code = r.get("code", "").strip()
        title = r.get("title", "").strip()
        credits = r.get("credits")
        
        # If there's no code but there is a title and credits, generate a unique identifier
        if not code and title and credits is not None:
            # Add row directly to processed_rows
            processed_rows.append(r)
        elif code:
            # Create a unique key for duplicate codes (like "GEN ED")
            # Use code + year + semester + title to distinguish duplicates
            year_sem_key = f"{r.get('year', '')}_{r.get('semester', '')}_{title[:20]}"
            unique_key = f"{code}_{year_sem_key}"
            
            # Handle courses with codes using the existing logic
            if unique_key not in by_code:
                by_code[unique_key] = r
                
                # Track if this code appears multiple times
                if code not in code_counter:
                    code_counter[code] = 1
                else:
                    code_counter[code] += 1
                    # For duplicate codes, append a suffix to make them unique
                    # e.g., "GEN ED" becomes "GEN ED", "GEN ED-2"
                    r["code"] = f"{code}"  # Keep original for now, we'll handle this in status matching
            else:
                # This exact course already exists (same code, year, semester, title)
                keep = by_code[unique_key]
                if keep.get("credits") is None and credits is not None:
                    keep["credits"] = credits
                if not keep.get("year") and r.get("year"):
                    keep["year"] = r["year"]
                if not keep.get("semester") and r.get("semester"):
                    keep["semester"] = r["semester"]
                if len(keep.get("title", "")) < len(title):
                    keep["title"] = title
    
    # Combine both coded and non-coded courses
    final_rows = list(by_code.values()) + processed_rows
    return final_rows

# ---------------------------
# Status Handling (Updated for your JSON structure)
# ---------------------------

def normalize_status(value: Optional[str]) -> str:
    v = (value or "").strip().lower()
    return {
        "completed": "completed",
        "complete": "completed",
        "in progress": "in_progress",
        "in_progress": "in_progress",
        "ongoing": "in_progress",
        "failed": "failed",
        "fail": "failed",
        "pending": "pending",
        "not taken": "pending"
    }.get(v, "pending")

def statuses_from_json(raw_json) -> Tuple[Dict[str, str], Dict[str, str], Dict[str, str], List[Dict]]:
    """
    Accepts:
      - a list of objects with keys like {"course_code": "...", "status": "..."}
      - a dict with "rows" key containing the list (new format from colleague's system)
      - a single object with course_code and status
    Returns: 
      - mapping: { "CSCI 104": "completed", ... }
      - grade_mapping: { "CSCI 104": "A", ... }
      - term_mapping: { "CSCI 104": "Fall 2024", ... }
      - transferred_courses: List of transferred course dicts with all their info
    
    Note: Courses with status="in_progress" and NaN values for credits/quality_points
    are currently being studied. Your system will assign "pending" to courses not yet started.
    Transferred courses (grade="T", status="completed") are also tracked separately.
    """
    mapping: Dict[str, str] = {}
    grade_mapping: Dict[str, str] = {}
    term_mapping: Dict[str, str] = {}
    transferred_courses: List[Dict] = []
    
    # Handle the new format with "rows" key (from colleague's system)
    if isinstance(raw_json, dict) and "rows" in raw_json:
        records = raw_json["rows"]
    # Handle both single object and list formats (legacy)
    elif isinstance(raw_json, dict):
        records = [raw_json]
    elif isinstance(raw_json, list):
        records = raw_json
    else:
        records = []

    for r in records:
        if not isinstance(r, dict):
            continue
        # Get the course_code and status
        code = r.get("course_code")
        if not code:
            continue
        code = norm_code(code)  # Normalize the course code to ensure consistency
        status = r.get("status", "").strip().lower()
        status = normalize_status(status)  # Normalize the status
        
        # Check if this is a transferred course (grade="T" and status="completed")
        grade = (r.get("grade") or "").strip().upper()
        term = (r.get("term") or "").strip()
        
        if grade == "T" and status == "completed":
            # This is a transferred course - add to transferred list
            transferred_courses.append({
                "code": code,
                "title": r.get("course_title", ""),
                "credits": r.get("credits"),
                "status": "completed",
                "grade": "T",
                "term": term,
                "is_transferred": True
            })
        
        # Note: in_progress courses from colleague's system will have NaN for credits/quality_points
        # This is expected and handled correctly. Your system assigns "pending" to courses
        # not yet started (those from the full schedule that aren't in this file)

        # Add the course status to the mapping dictionary
        mapping[code] = status
        
        # Add the grade to the grade mapping dictionary
        if grade:  # Only add if grade exists
            grade_mapping[code] = grade
        
        # Add the term to the term mapping dictionary
        if term:  # Only add if term exists
            term_mapping[code] = term

    return mapping, grade_mapping, term_mapping, transferred_courses

# Course alternatives/equivalents mapping
# If a student took the key course, it counts for the value course in the schedule
COURSE_ALTERNATIVES = {
    "ARAB 101": "ARAB 110",  # ARAB 101 is accepted instead of ARAB 110
    # Add more alternatives as needed
}

def parse_term(term_str: str) -> Tuple[Optional[str], Optional[int]]:
    """
    Parse a term string like "Fall 2024" or "Spring 2023" into semester and year.
    Returns (semester_name, year) where semester_name is "Fall", "Spring", or "Summer"
    """
    if not term_str:
        return None, None
    
    parts = term_str.strip().split()
    if len(parts) < 2:
        return None, None
    
    semester = parts[0].capitalize()  # Fall, Spring, Summer
    try:
        year = int(parts[1])
        return semester, year
    except (ValueError, IndexError):
        return None, None

def calculate_year_semester_from_terms(term_mapping: Dict[str, str]) -> Dict[str, Tuple[str, str]]:
    """
    Calculate academic year and semester (Y1/Y2/etc, S1/S2/S3) based on term strings.
    
    Logic:
    1. Sort all unique terms chronologically
    2. Count semesters sequentially: 1st = S1, 2nd = S2, 3rd = S3
    3. After 2 consecutive semesters, check if there's a 3rd
    4. If no 3rd semester, start new academic year
    5. After 3 semesters, always start new academic year
    
    Examples:
    - Spring 2024, Summer 2024, Fall 2024 → Y1 S1, Y1 S2, Y1 S3
    - Fall 2023, Spring 2024, Summer 2024 → Y1 S1, Y1 S2, Y1 S3
    - Spring 2024, Fall 2024, Spring 2025 → Y1 S1, Y1 S2, Y2 S1
    - Fall 2023, Spring 2024, Fall 2024 → Y1 S1, Y1 S2, Y2 S1
    
    Returns: { "CSCI 104": ("Y1", "S1"), ... }
    """
    if not term_mapping:
        return {}
    
    # Parse all terms and group by unique term strings
    unique_terms = {}  # term_string -> list of courses
    
    for code, term_str in term_mapping.items():
        semester, year = parse_term(term_str)
        if semester and year:
            # Create a sortable key for TRUE chronological ordering based on calendar months
            # Spring (Jan-May) happens early in the calendar year → 0.2
            # Summer (Jun-Aug) happens mid calendar year → 0.5
            # Fall (Sept-Dec) happens late in the calendar year → 0.7
            # This gives: Fall 2022 (2022.7) < Spring 2023 (2023.2) < Summer 2023 (2023.5) < Fall 2023 (2023.7)
            if semester == "Spring":
                sort_key = year + 0.2  # Early in calendar year
            elif semester == "Summer":
                sort_key = year + 0.5  # Middle of calendar year
            else:  # Fall
                sort_key = year + 0.7  # Late in calendar year
            
            if term_str not in unique_terms:
                unique_terms[term_str] = {
                    "courses": [],
                    "semester": semester,
                    "year": year,
                    "sort_key": sort_key
                }
            unique_terms[term_str]["courses"].append(code)
    
    if not unique_terms:
        return {}
    
    # Sort unique terms chronologically
    sorted_terms = sorted(unique_terms.items(), key=lambda x: x[1]["sort_key"])
    
    # Assign academic year/semester based on sequential counting
    year_sem_mapping = {}
    current_academic_year = 1
    semester_in_year = 1
    
    for i, (term_str, term_info) in enumerate(sorted_terms):
        # Assign current position
        current_semester = f"S{semester_in_year}"
        
        # Assign to all courses in this term
        for course_code in term_info["courses"]:
            year_sem_mapping[course_code] = (f"Y{current_academic_year}", current_semester)
        
        # Determine next semester position
        if semester_in_year == 3:
            # Completed 3 semesters, start new academic year
            current_academic_year += 1
            semester_in_year = 1
        elif semester_in_year == 2:
            # After 2nd semester, check if there's a Summer term coming (3rd semester)
            if i + 1 < len(sorted_terms):
                next_term_info = sorted_terms[i + 1][1]
                next_semester_name = next_term_info["semester"]
                
                # Only continue to S3 if next term is actually Summer
                # Otherwise, start new academic year
                if next_semester_name == "Summer":
                    # Continue to S3 (Summer)
                    semester_in_year = 3
                else:
                    # Next term is Fall or Spring, so start new academic year
                    current_academic_year += 1
                    semester_in_year = 1
            else:
                # No more terms, start new year (though this doesn't matter)
                current_academic_year += 1
                semester_in_year = 1
        else:
            # After S1, move to S2
            semester_in_year = 2
    
    return year_sem_mapping

def calculate_year_semester_from_terms_with_offset(term_mapping: Dict[str, str], start_year: int = 1, start_sem: int = 1) -> Dict[str, Tuple[str, str]]:
    """
    Calculate academic year and semester (Y1/Y2/etc, S1/S2/S3) based on term strings.
    Starts from a given year/semester offset (for transferred students).
    
    Logic:
    1. Sort all unique terms chronologically
    2. Count semesters sequentially starting from start_year/start_sem
    3. After 2 consecutive semesters, check if there's a 3rd
    4. If no 3rd semester, start new academic year
    5. After 3 semesters, always start new academic year
    
    Returns: { "CSCI 104": ("Y3", "S1"), ... }
    """
    if not term_mapping:
        return {}
    
    # Parse all terms and group by unique term strings
    unique_terms = {}  # term_string -> list of courses
    
    for code, term_str in term_mapping.items():
        semester, year = parse_term(term_str)
        if semester and year:
            # Create a sortable key for TRUE chronological ordering
            if semester == "Spring":
                sort_key = year + 0.2
            elif semester == "Summer":
                sort_key = year + 0.5
            else:  # Fall
                sort_key = year + 0.7
            
            if term_str not in unique_terms:
                unique_terms[term_str] = {
                    "courses": [],
                    "semester": semester,
                    "year": year,
                    "sort_key": sort_key
                }
            unique_terms[term_str]["courses"].append(code)
    
    if not unique_terms:
        return {}
    
    # Sort unique terms chronologically
    sorted_terms = sorted(unique_terms.items(), key=lambda x: x[1]["sort_key"])
    
    # Assign academic year/semester starting from the offset
    year_sem_mapping = {}
    current_academic_year = start_year
    semester_in_year = start_sem
    
    for i, (term_str, term_info) in enumerate(sorted_terms):
        # Assign current position
        current_semester = f"S{semester_in_year}"
        
        # Assign to all courses in this term
        for course_code in term_info["courses"]:
            year_sem_mapping[course_code] = (f"Y{current_academic_year}", current_semester)
        
        # Determine next semester position
        if semester_in_year == 3:
            # Completed 3 semesters, start new academic year
            current_academic_year += 1
            semester_in_year = 1
        elif semester_in_year == 2:
            # After 2nd semester, check if there's a Summer term coming (3rd semester)
            if i + 1 < len(sorted_terms):
                next_term_info = sorted_terms[i + 1][1]
                next_semester_name = next_term_info["semester"]
                
                if next_semester_name == "Summer":
                    semester_in_year = 3
                else:
                    current_academic_year += 1
                    semester_in_year = 1
            else:
                current_academic_year += 1
                semester_in_year = 1
        else:
            # After S1, move to S2
            semester_in_year = 2
    
    return year_sem_mapping

def adjust_for_transferred_students(courses: List[Dict], grade_mapping: Dict[str, str], year_sem_mapping: Dict[str, Tuple[str, str]]) -> Dict[str, Tuple[str, str]]:
    """
    Adjusts year/semester calculation for transferred students.
    
    Logic:
    1. Find all transferred courses (grade="T") and their schedule year/semester
    2. Determine the highest year/semester that has transferred courses
    3. Offset non-transferred courses to start after the highest transferred semester
    
    Example: If Y1 S1 and Y1 S2 have transfers, student's first actual term becomes Y2 S1
    """
    if not grade_mapping or not courses:
        return year_sem_mapping
    
    # Find the highest schedule year/semester with transferred courses
    transferred_schedule_positions = []
    
    for c in courses:
        code = c.get("code", "")
        schedule_year = c.get("year", "")
        schedule_semester = c.get("semester", "")
        
        # Check if this course is transferred
        grade = grade_mapping.get(code, "")
        if grade == "T" and schedule_year and schedule_semester:
            # Extract numeric values (Y1 -> 1, S2 -> 2)
            try:
                year_num = int(schedule_year.replace("Y", ""))
                sem_num = int(schedule_semester.replace("S", ""))
                transferred_schedule_positions.append((year_num, sem_num))
            except (ValueError, AttributeError):
                continue
    
    if not transferred_schedule_positions:
        # No transferred courses, return original mapping
        return year_sem_mapping
    
    # Find the highest transferred year/semester
    max_transferred = max(transferred_schedule_positions)
    max_year, max_sem = max_transferred
    
    # Calculate the starting position for non-transferred courses
    # If max is Y1 S2, start from Y2 S1
    # If max is Y1 S1, start from Y1 S2
    # If max is Y2 S3, start from Y3 S1
    if max_sem == 3:
        start_year = max_year + 1
        start_sem = 1
    else:
        start_year = max_year
        start_sem = max_sem + 1
        if start_sem > 3:
            start_year += 1
            start_sem = 1
    
    # Adjust the year_sem_mapping for non-transferred courses
    adjusted_mapping = {}
    
    # First, add transferred courses from schedule to the mapping
    # These have grade="T" but may not be in year_sem_mapping (they have "Transfer Term")
    for c in courses:
        code = c.get("code", "")
        schedule_year = c.get("year", "")
        schedule_semester = c.get("semester", "")
        
        if not code or not schedule_year or not schedule_semester:
            continue
        
        # Check if this course is transferred
        grade = grade_mapping.get(code, "") if grade_mapping else ""
        
        if grade == "T":
            # Keep transferred courses in their schedule positions
            adjusted_mapping[code] = (schedule_year, schedule_semester)
    
    # Now process courses from year_sem_mapping
    for code, (orig_year, orig_sem) in year_sem_mapping.items():
        # Skip if already added as transferred course
        if code in adjusted_mapping:
            continue
        
        # Check if this course is transferred
        grade = grade_mapping.get(code, "") if grade_mapping else ""
        
        if grade == "T":
            # Keep transferred courses in their original positions
            adjusted_mapping[code] = (orig_year, orig_sem)
        else:
            # Offset non-transferred courses
            # Extract numeric values
            try:
                orig_year_num = int(orig_year.replace("Y", ""))
                orig_sem_num = int(orig_sem.replace("S", ""))
            except (ValueError, AttributeError):
                adjusted_mapping[code] = (orig_year, orig_sem)
                continue
            
            # Calculate offset: how many academic positions to shift
            # Original Y1 S1 becomes start_year start_sem
            # Original Y1 S2 becomes start_year start_sem+1 or next year, etc.
            
            # Convert original position to absolute semester count (Y1S1=1, Y1S2=2, Y1S3=3, Y2S1=4, etc.)
            orig_absolute = (orig_year_num - 1) * 3 + orig_sem_num
            
            # Convert start position to absolute
            start_absolute = (start_year - 1) * 3 + start_sem
            
            # Calculate new absolute position
            new_absolute = start_absolute + (orig_absolute - 1)
            
            # Convert back to year/semester
            new_year_num = ((new_absolute - 1) // 3) + 1
            new_sem_num = ((new_absolute - 1) % 3) + 1
            
            adjusted_mapping[code] = (f"Y{new_year_num}", f"S{new_sem_num}")
    
    return adjusted_mapping

def merge_status(courses: List[Dict], status_mapping: Dict[str, str], grade_mapping: Dict[str, str] = None, term_mapping: Dict[str, str] = None, transferred_courses: List[Dict] = None) -> None:
    """
    Merges status information from status_mapping and grade information into courses.
    Also handles course alternatives (e.g., ARAB 101 taken instead of ARAB 110).
    Handles "or" cases like "ARAB 101 or ARAB 110" in the schedule.
    Adds transferred courses to the course list if they're not already present.
    Updates year and semester based on term information from statuses JSON.
    """
    # For transferred students, calculate starting position first
    start_year_offset = 1
    start_sem_offset = 1
    
    # Calculate year/semester mappings from terms for non-transferred courses
    year_sem_mapping = {}
    if term_mapping:
        # Filter out transferred courses from term_mapping
        filtered_term_mapping = {}
        if grade_mapping:
            for code, term in term_mapping.items():
                grade = grade_mapping.get(code, "")
                if grade != "T":  # Only include non-transferred courses
                    filtered_term_mapping[code] = term
        else:
            filtered_term_mapping = term_mapping
        
        if filtered_term_mapping:
            # Calculate year/semester for non-transferred courses starting from Y1 S1
            year_sem_mapping = calculate_year_semester_from_terms(filtered_term_mapping)
        
        # Add transferred courses to mapping using their schedule positions
        # These will NOT be overwritten later
        if grade_mapping:
            for c in courses:
                code = c.get("code", "")
                schedule_year = c.get("year", "")
                schedule_semester = c.get("semester", "")
                grade = grade_mapping.get(code, "")
                
                if grade == "T" and code and schedule_year and schedule_semester:
                    year_sem_mapping[code] = (schedule_year, schedule_semester)
    
    # First, add transferred courses that aren't in the schedule
    if transferred_courses:
        existing_codes = {c["code"] for c in courses}
        for tc in transferred_courses:
            if tc["code"] not in existing_codes:
                # Add transferred course to the course list
                # Place in Year 1 Semester 1 as a default (visual placement)
                tc["year"] = "Y1"
                tc["semester"] = "S1"
                courses.append(tc)
    
    for c in courses:
        course_code = c["code"]
        
        # First, check direct match
        s = status_mapping.get(course_code)
        
        # If no direct match, check if the code contains "or" or "OR" (e.g., "ARAB 101 or ARAB 110")
        if not s and (" or " in course_code.lower() or " OR " in course_code):
            # Split by "or" or "OR" and check each alternative
            # Use case-insensitive split
            import re
            alternatives = re.split(r'\s+or\s+', course_code, flags=re.IGNORECASE)
            alternatives = [norm_code(alt.strip()) for alt in alternatives]
            
            for alt in alternatives:
                if alt in status_mapping:
                    # Student took one of the alternatives
                    s = status_mapping[alt]
                    # Update the title to show which one was taken (only if not already added)
                    note = f" (taken as {alt})"
                    if note not in c.get("title", ""):
                        c["title"] = c.get("title", "") + note
                    break
        
        # If still no match, check if an alternative course was taken (using COURSE_ALTERNATIVES)
        if not s:
            for alt_code, scheduled_code in COURSE_ALTERNATIVES.items():
                if course_code == scheduled_code and alt_code in status_mapping:
                    # Student took the alternative course
                    s = status_mapping[alt_code]
                    # Optionally update the course info to show what was actually taken (only if not already added)
                    note = f" (taken as {alt_code})"
                    if note not in c.get("title", ""):
                        c["title"] = c.get("title", "") + note
                    break
        
        if s:
            c["status"] = s
        
        # Add grade information if available
        if grade_mapping:
            # Check direct match for grade
            grade = grade_mapping.get(course_code)
            
            # If no direct match and code contains "or", check alternatives
            if not grade and (" or " in course_code.lower() or " OR " in course_code):
                import re
                alternatives = re.split(r'\s+or\s+', course_code, flags=re.IGNORECASE)
                alternatives = [norm_code(alt.strip()) for alt in alternatives]
                
                for alt in alternatives:
                    if alt in grade_mapping:
                        grade = grade_mapping[alt]
                        break
            
            # Check course alternatives
            if not grade:
                for alt_code, scheduled_code in COURSE_ALTERNATIVES.items():
                    if course_code == scheduled_code and alt_code in grade_mapping:
                        grade = grade_mapping[alt_code]
                        break
            
            if grade:
                c["grade"] = grade
        
        # Update year and semester based on term information
        # Transferred courses keep their schedule positions
        # Non-transferred courses get year/semester from term calculation
        current_grade = grade_mapping.get(course_code, "") if grade_mapping else ""
        is_transferred = (current_grade == "T")
        
        # For non-transferred courses, ALWAYS use term-based calculation if available
        if not is_transferred:
            if year_sem_mapping and course_code in year_sem_mapping:
                year, semester = year_sem_mapping[course_code]
                c["year"] = year
                c["semester"] = semester
            elif year_sem_mapping:
                # Also check alternatives for year/semester
                found_year_sem = False
                
                # Check OR alternatives
                if not found_year_sem and (" or " in course_code.lower() or " OR " in course_code):
                    import re
                    alternatives = re.split(r'\s+or\s+', course_code, flags=re.IGNORECASE)
                    alternatives = [norm_code(alt.strip()) for alt in alternatives]
                    
                    for alt in alternatives:
                        # Make sure the alternative is also not transferred
                        alt_grade = grade_mapping.get(alt, "") if grade_mapping else ""
                        if alt in year_sem_mapping and alt_grade != "T":
                            year, semester = year_sem_mapping[alt]
                            c["year"] = year
                            c["semester"] = semester
                            found_year_sem = True
                            break
                
                # Check course alternatives mapping
                if not found_year_sem:
                    for alt_code, scheduled_code in COURSE_ALTERNATIVES.items():
                        # Make sure the alternative is also not transferred
                        alt_grade = grade_mapping.get(alt_code, "") if grade_mapping else ""
                        if course_code == scheduled_code and alt_code in year_sem_mapping and alt_grade != "T":
                            year, semester = year_sem_mapping[alt_code]
                            c["year"] = year
                            c["semester"] = semester
                            break
        # Transferred courses keep their schedule year/semester (no update needed)

def valid_status(s: Optional[str]) -> str:
    s = (s or "").lower()
    return s if s in {"completed","in_progress","pending","failed"} else "pending"

# ---------------------------
# Graph Building (PyVis)
# ---------------------------

def process_prereq_coreq_for_graph(prereq_coreq_data: Dict) -> Tuple[List[Dict], List[Dict]]:
    """
    Processes the Pre/Corequisites JSON to create edge definitions for the graph.
    Returns (prerequisite_edges, corequisite_edges)
    """
    prereq_edges = []
    coreq_edges = []
    
    for course_code, requirements in prereq_coreq_data.items():
        # Process prerequisites
        if "prerequisites" in requirements:
            prereqs = requirements["prerequisites"]
            for prereq in prereqs:
                # Handle different formats
                if isinstance(prereq, list):
                    # This is an AND combination - create edges from all to the target
                    for req_course in prereq:
                        if isinstance(req_course, str) and not req_course.startswith("Completion of"):
                            prereq_edges.append({"from": req_course, "to": course_code})
                elif isinstance(prereq, str):
                    # Single prerequisite
                    if not prereq.startswith("Completion of"):
                        prereq_edges.append({"from": prereq, "to": course_code})
        
        # Process corequisites (bidirectional)
        if "corequisites" in requirements:
            coreqs = requirements["corequisites"]
            for coreq in coreqs:
                if isinstance(coreq, str) and not coreq.startswith("Completion of"):
                    coreq_edges.append({"from": course_code, "to": coreq})
    
    return prereq_edges, coreq_edges

STATUS_COLORS = {
    "completed": "#10b981",   # Green
    "in_progress": "#ffd700", # Lighter yellow
    "failed": "#ef4444"       # Red
}

def year_sem_to_xykey(year: Optional[str], sem: Optional[str]) -> Tuple[int, int]:
    y = int(re.sub(r"\D", "", year or "1") or "1")
    sem_map = {"S1": 1, "S2": 2, "S3": 3}
    s = sem_map.get((sem or "S1").upper(), 1)
    return y, s

# Colors for different years (vibrant but distinct from status colors)
YEAR_COLORS = {
    "Y1": "#9b5de5",  # Bright purple
    "Y2": "#00b4d8",  # Blue
    "Y3": "#ff6b6b",  # Coral pink
    "Y4": "#ff9e00"   # Orange
}

def build_positions(courses: List[Dict]) -> Dict[str, Tuple[int, int]]:
    # First, organize courses by year and semester
    buckets = {}
    for c in courses:
        key = year_sem_to_xykey(c.get("year"), c.get("semester"))
        
        # Generate a unique identifier using the same logic as build_graph
        code = c.get("code", "")
        title = c.get("title", "")
        year = c.get("year", "")
        sem = c.get("semester", "")
        
        if code:
            # Check if this code might be a duplicate
            same_code_courses = [x for x in courses if x.get("code") == code]
            
            if len(same_code_courses) > 1:
                # Multiple courses with same code - make unique
                title_short = "_".join(title.split()[:3])
                course_id = f"{code}_{year}_{sem}_{title_short}"
            else:
                # Single course with this code
                course_id = code
        else:
            # For courses without codes
            course_id = f"no_code_{title[:30]}"
        
        buckets.setdefault(key, []).append((course_id, c))
    
    # Constants for layout - smaller nodes with compact spacing
    GRID_WIDTH = 3500           # Wide for horizontal scrolling
    YEAR_SPACING = 400          # Vertical space between years (increased from 300)
    NODE_WIDTH = 280            # Spacing between course blocks (increased from 200)
    NODE_HEIGHT = 110           # Spacing between rows
    SEMESTER_GAP = 200          # Gap between semesters
    LEFT_MARGIN = 165            # Margin from left edge
    
    positions = {}
    
    for (y, s), codes in buckets.items():
        courses_count = len(codes)
        max_per_row = 4  # Maximum courses per row
        rows_needed = (courses_count + max_per_row - 1) // max_per_row
        
        # Calculate vertical position (y coordinate)
        y_position = (y - 1) * YEAR_SPACING
        
        # For semester 1 (left side) - start from LEFT_MARGIN
        if s == 1:
            start_x = LEFT_MARGIN
        # For semester 2 (right side of semester 1)
        elif s == 2:
            start_x = LEFT_MARGIN + (NODE_WIDTH * max_per_row + SEMESTER_GAP)
        # For semester 3 (summer - right side of semester 2)
        else:  # s == 3
            start_x = LEFT_MARGIN + 2 * (NODE_WIDTH * max_per_row + SEMESTER_GAP)
        
        # Position each course in a grid
        for idx, (course_id, _) in enumerate(sorted(codes)):
            row = idx // max_per_row
            col = idx % max_per_row
            
            x = start_x + (col * (NODE_WIDTH + 30))  # Compact gap between nodes
            y = y_position + (row * (NODE_HEIGHT + 30))  # Compact gap between rows
            
            positions[course_id] = (x, y)
    
    return positions

def build_graph(courses: List[Dict], prereq_coreq_data: Dict, colors: Dict[str, str]) -> Network:
    G = nx.DiGraph()
    
    # Include all courses including summer semester (S3)
    pos = build_positions(courses)

    # Process prerequisites and corequisites
    prereq_edges, coreq_edges = process_prereq_coreq_for_graph(prereq_coreq_data)

    # Add truly centered legend nodes at the top
    legend_y = -150  # Moved up slightly
    total_legends = len(YEAR_COLORS)
    legend_width = 200  # Increased width between legends for bigger boxes
    total_width = total_legends * legend_width
    grid_center = 1000  # Adjusted center point for new grid width
    legend_x_start = grid_center - (total_width / 2)  # Center based on grid center

    # Add Legend title
    G.add_node(
        "legend_title",
        label="Year Color Guide",
        x=grid_center, 
        y=legend_y - 80,  # More space above legend boxes
        physics=False,
        shape="text",
        font={"size": 28, "bold": True}  # Much larger title
    )

    for i, (year, color) in enumerate(YEAR_COLORS.items()):
        legend_label = f"Year {year[1]}"
        G.add_node(
            f"legend_{year}",
            label=legend_label,
            color=color,
            x=legend_x_start + (i * legend_width), 
            y=legend_y,
            physics=False,
            shape="box",
            font={"size": 22, "color": "black", "bold": True},  # Larger legend text
            widthConstraint={"minimum": 140, "maximum": 180},  # Bigger legend boxes
            heightConstraint={"minimum": 60},
            borderWidth=3
        )

    for c in courses:
        code = c["code"]
        title = c.get("title", "")
        # Use actual_title if it exists (for filled electives)
        actual_title = c.get("actual_title", "")
        display_title_for_tooltip = actual_title if actual_title else title
        
        credits = c.get("credits")
        status = c.get("status", "pending")
        year = c.get("year", "")
        sem = c.get("semester", "")

        # Generate node ID and label
        if code:
            # For courses with codes, create a unique node_id
            # Check if this code might be a duplicate (like "GEN ED")
            # by seeing if other courses have the same code
            same_code_courses = [x for x in courses if x.get("code") == code]
            
            if len(same_code_courses) > 1:
                # Multiple courses with same code - make node_id unique
                # Use code + year + semester + first few words of title
                title_short = "_".join(title.split()[:3])
                node_id = f"{code}_{year}_{sem}_{title_short}"
            else:
                # Single course with this code - use code as node_id
                node_id = code
            
            label = code
        else:
            # For courses without codes, use title as identifier and display text
            node_id = f"no_code_{title[:30]}"
            # Format title to fit in node (max 3 words)
            display_title_short = " ".join(display_title_for_tooltip.split()[:3]) + ("..." if len(display_title_for_tooltip.split()) > 3 else "")
            label = display_title_short
        
        # Get the base year color
        year_color = YEAR_COLORS.get(year, "#cccccc")
        status_color = STATUS_COLORS.get(status)

        # Determine final node color based on status
        if status in ["completed", "in_progress", "failed"]:
            # Use status colors for completed, in-progress, and failed
            node_color = status_color
            opacity = 1.0
        else:
            # Default: use normal year color (for pending/not taken)
            node_color = year_color
            opacity = 1.0

        # Format tooltip differently for courses with and without codes
        # Also add indication for transferred courses
        is_transferred = c.get("is_transferred", False)
        transfer_note = " [TRANSFERRED]" if is_transferred else ""
        
        if code:
            tooltip = f"{code}\n{display_title_for_tooltip}\nCredits: {credits or 'N/A'}\nYear {year[1]}, Semester {sem[1]}\nStatus: {status}{transfer_note}"
        else:
            tooltip = f"Optional Course:\n{display_title_for_tooltip}\nCredits: {credits or 'N/A'}\nYear {year[1]}, Semester {sem[1]}\nStatus: {status}{transfer_note}"

        G.add_node(
            node_id,
            label=label,
            title=tooltip,
            color=node_color,
            x=pos[node_id][0], y=pos[node_id][1], physics=False,
            shape="box", opacity=opacity,
            font={"multi": False, "face": "Inter", "size": 22, "bold": True},  # Increased to 22
            widthConstraint={"minimum": 220, "maximum": 280},  # Even bigger boxes
            heightConstraint={"minimum": 90},
            borderWidth=3,
            borderWidthSelected=5
        )

    # Add prerequisite edges (one-directional arrows)
    for e in prereq_edges:
        src = norm_code(e.get("from", ""))
        dst = norm_code(e.get("to", ""))
        if src in G.nodes and dst in G.nodes:
            G.add_edge(src, dst, arrows="to", color="#ffffff", hidden=True, width=3,
                      title=f"{src} is prerequisite for {dst}", edgeType="prereq",
                      smooth=False, arrowStrikethrough=False)

    # Add corequisite edges
    # Check if corequisites are mutual (bidirectional) or one-way
    processed_coreq_pairs = set()
    
    for e in coreq_edges:
        src = norm_code(e.get("from", ""))
        dst = norm_code(e.get("to", ""))
        
        if src in G.nodes and dst in G.nodes:
            # Skip if we already processed this pair
            pair_key = tuple(sorted([src, dst]))
            if pair_key in processed_coreq_pairs:
                continue
            
            # Check if the corequisite is mutual (both courses list each other)
            is_mutual = any(
                norm_code(e2.get("from", "")) == dst and norm_code(e2.get("to", "")) == src
                for e2 in coreq_edges
            )
            
            if is_mutual:
                # Mutual corequisites: add bidirectional arrows with smooth curves to avoid collision
                G.add_edge(src, dst, arrows="to", color="#00bfff", hidden=True, width=3,
                          dashes=True, title=f"{src} and {dst} are corequisites (mutual)", edgeType="coreq",
                          smooth={"enabled": True, "type": "curvedCW", "roundness": 0.2}, arrowStrikethrough=False)
                G.add_edge(dst, src, arrows="to", color="#00bfff", hidden=True, width=3,
                          dashes=True, title=f"{dst} and {src} are corequisites (mutual)", edgeType="coreq",
                          smooth={"enabled": True, "type": "curvedCW", "roundness": 0.2}, arrowStrikethrough=False)
                processed_coreq_pairs.add(pair_key)
            else:
                # One-way corequisite: add single directional arrow
                G.add_edge(src, dst, arrows="to", color="#00bfff", hidden=True, width=3,
                          dashes=True, title=f"{src} is a corequisite of {dst}", edgeType="coreq",
                          smooth=False, arrowStrikethrough=False)

    net = Network(height="780px", width="100%", directed=True, bgcolor="#0b0e12")
    net.from_nx(G)
    options = {
        "interaction": {"hover": True, "selectConnectedEdges": True},
        "manipulation": {"enabled": False},
        "physics": {"enabled": False}
    }
    # Configure network options for better visualization
    options = {
        "interaction": {
            "hover": True,
            "tooltipDelay": 100,
            "selectConnectedEdges": True,
            "hoverConnectedEdges": True,
            "navigationButtons": True
        },
        "nodes": {
            "shape": "box",
            "margin": 10,
            "shadow": {
                "enabled": True,
                "size": 5
            },
            "borderWidth": 2,
            "chosen": True
        },
        "edges": {
            "smooth": False,
            "color": {
                "inherit": False,
                "opacity": 1.0
            },
            "width": 2,
            "arrows": {
                "to": {
                    "enabled": True,
                    "scaleFactor": 1.5
                }
            },
            "shadow": True,
            "chosen": True,
            "selectionWidth": 3,
            "arrowStrikethrough": False
        },
        "physics": {
            "enabled": False
        },
        "layout": {
            "improvedLayout": True
        }
    }
    net.set_options(json.dumps(options))
    
    return net

# Helper function to extract HTML content from net
def build_graph_html(net):
    custom_js = """
        <script type="text/javascript">
            var allNodes = [];
            var originalOpacity = {};
            var allEdges = [];
            var selectedNodes = new Set();  // Keep track of selected nodes
            
            network.on("stabilizationIterationsDone", function () {
                allNodes = network.body.data.nodes.get();
                allNodes.forEach(function(node) {
                    originalOpacity[node.id] = node.opacity || 1.0;
                });
                
                // Store all edges with their properties
                allEdges = network.body.data.edges.get();
                console.log("Total edges loaded:", allEdges.length);
            });
            
            // Highlight connected nodes on hover (only if no selection)
            network.on("hoverNode", function (params) {
                console.log("Hovering node:", params.node);
                if (selectedNodes.size === 0) {  // Only highlight on hover if no nodes are selected
                    highlightConnected([params.node]);
                }
            });
            
            // Reset on mouse leave (only if no selection)
            network.on("blurNode", function (params) {
                console.log("Blur node:", params.node);
                if (selectedNodes.size === 0) {  // Only reset on blur if no nodes are selected
                    resetAllNodes();
                }
            });
            
            // Handle click selection with Ctrl for multi-select
            network.on("click", function (params) {
                var nodeId = params.nodes[0];  // Get clicked node if any
                
                if (nodeId) {  // If a node was clicked
                    if (params.event.srcEvent.ctrlKey) {  // Ctrl+click
                        if (selectedNodes.has(nodeId)) {
                            // If node is already selected, unselect it
                            selectedNodes.delete(nodeId);
                        } else {
                            // Add new node to selection
                            selectedNodes.add(nodeId);
                        }
                    } else {  // Regular click
                        // Clear previous selection and select only this node
                        selectedNodes.clear();
                        selectedNodes.add(nodeId);
                    }
                    
                    // Update visualization with all selected nodes
                    if (selectedNodes.size > 0) {
                        highlightConnected(Array.from(selectedNodes));
                    } else {
                        resetAllNodes();
                    }
                } else {  // Clicked empty space
                    selectedNodes.clear();
                    resetAllNodes();
                }
            });
            
            function highlightConnected(selectedNodeIds) {
                console.log("Highlighting connected to:", selectedNodeIds);
                
                // Get all connected nodes and edges for all selected nodes
                var allConnectedNodes = new Set();
                var allConnectedEdges = new Set();
                
                selectedNodeIds.forEach(function(nodeId) {
                    var connectedNodes = network.getConnectedNodes(nodeId);
                    var connectedEdges = network.getConnectedEdges(nodeId);
                    
                    // Add to our sets
                    connectedNodes.forEach(node => allConnectedNodes.add(node));
                    connectedEdges.forEach(edge => allConnectedEdges.add(edge));
                });
                
                console.log("All connected nodes:", Array.from(allConnectedNodes));
                console.log("All connected edges:", Array.from(allConnectedEdges));
                
                // Update nodes
                var nodeUpdates = [];
                allNodes.forEach(function(node) {
                    if (selectedNodeIds.includes(node.id)) {
                        // Selected nodes
                        nodeUpdates.push({
                            id: node.id,
                            opacity: 1.0,
                            font: { size: 16, bold: true }
                        });
                    } else if (allConnectedNodes.has(node.id)) {
                        // Connected nodes
                        nodeUpdates.push({
                            id: node.id,
                            opacity: 1.0,
                            font: { size: 15, bold: true }
                        });
                    } else if (!node.id.startsWith('legend')) {
                        // Other nodes
                        nodeUpdates.push({
                            id: node.id,
                            opacity: originalOpacity[node.id] || 1.0,
                            font: { size: 14 }
                        });
                    }
                });
                
                // Get all existing edges from the network
                var edges = network.body.data.edges.get();
                console.log("All edges:", edges);
                
                // Update edges
                var edgeUpdates = edges.map(function(edge) {
                    var update = {
                        id: edge.id,
                        width: 2
                    };
                    
                    if (allConnectedEdges.has(edge.id)) {
                        // Show connected edges with full opacity
                        var color = edge.dashes ? '#00bfff' : '#ffffff';  // Bright blue for coreq, white for prereq
                        update.color = color;
                        update.width = 3;
                        update.hidden = false;
                    } else {
                        // Hide unconnected edges
                        update.hidden = true;
                    }
                    return update;
                });
                
                console.log("Edge updates to apply:", edgeUpdates);
                
                // Apply updates
                try {
                    network.body.data.nodes.update(nodeUpdates);
                    if (edgeUpdates.length > 0) {
                        network.body.data.edges.update(edgeUpdates);
                        console.log("Edge updates applied");
                    }
                    network.redraw();
                } catch (error) {
                    console.error("Error updating network:", error);
                }
            }
            
            function resetAllNodes() {
                console.log("Resetting all nodes and edges");
                
                // Reset nodes
                var nodeUpdates = [];
                allNodes.forEach(function(node) {
                    if (!node.id.startsWith('legend')) {
                        nodeUpdates.push({
                            id: node.id,
                            opacity: originalOpacity[node.id] || 1.0,
                            font: { size: 14 }
                        });
                    }
                });
                
                // Get all edges and reset them
                var edges = network.body.data.edges.get();
                var edgeUpdates = edges.map(function(edge) {
                    return {
                        id: edge.id,
                        width: 2,
                        hidden: true
                    };
                });
                
                console.log("Edge reset updates:", edgeUpdates);
                
                // Apply updates
                try {
                    network.body.data.nodes.update(nodeUpdates);
                    if (edgeUpdates.length > 0) {
                        network.body.data.edges.update(edgeUpdates);
                        console.log("Edge resets applied");
                    }
                    network.redraw();
                } catch (error) {
                    console.error("Error resetting network:", error);
                }
            }
            
            // Store edges when network is ready
            network.once("afterDrawing", function() {
                allEdges = network.body.data.edges.get();
                console.log("Initial edges loaded:", allEdges);
                resetAllNodes();
            });
            
            // Force initial state
            network.once("afterDrawing", function() {
                console.log("Initial network draw complete");
                resetAllNodes();
            });
            
            // Add logging for debugging
            network.on("afterDrawing", function(ctx) {
                console.log("Network redrawn");
            });
            
            network.on("stabilized", function() {
                console.log("Network stabilized");
                // Force a redraw
                network.redraw();
            });
            
            // Initialize network zoom
            network.once("stabilizationIterationsDone", function() {
                console.log("Network ready");
                network.fit(); // Initial fit
            });
            
            // Listen for zoom control messages
            window.addEventListener('message', function(event) {
                console.log("Received message:", event.data);
                try {
                    if (event.data.action === 'zoomIn') {
                        var scale = network.getScale();
                        network.moveTo({
                            scale: scale * 1.2,
                            animation: true
                        });
                    } else if (event.data.action === 'zoomOut') {
                        var scale = network.getScale();
                        network.moveTo({
                            scale: scale * 0.8,
                            animation: true
                        });
                    } else if (event.data.action === 'resetZoom') {
                        network.fit({
                            animation: true
                        });
                    }
                } catch (error) {
                    console.error("Error handling zoom:", error);
                }
            });
        </script>
    """
    
    # Save to temporary file and read back
    import tempfile
    import os
    with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.html', encoding='utf-8') as f:
        temp_path = f.name
        net.save_graph(temp_path)
    
    # Read the generated HTML
    with open(temp_path, 'r', encoding='utf-8') as f:
        html_content = f.read()
    
    # Clean up temp file
    os.unlink(temp_path)
    
    # Inject our custom JavaScript before the closing body tag
    if '</body>' in html_content:
        html_content = html_content.replace('</body>', custom_js + '\n</body>')
    elif '</html>' in html_content:
        html_content = html_content.replace('</html>', custom_js + '\n</html>')
    else:
        # Fallback: append at the end
        html_content += custom_js
    
    return html_content

def render_pyvis(net: Network):
    # Get the modified HTML with our custom JavaScript
    html = build_graph_html(net)
    
    # Wrap with zoom controls
    zoom_controls = """
    <style>
        .zoom-controls {
            position: fixed;
            right: 30px;
            bottom: 30px;
            z-index: 1000;
            background: white;
            padding: 10px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.3);
        }
        .zoom-controls button {
            width: 35px;
            height: 35px;
            margin: 2px;
            font-size: 18px;
            cursor: pointer;
            border: 1px solid #ccc;
            background: white;
            border-radius: 4px;
        }
        .zoom-controls button:hover {
            background: #f0f0f0;
        }
        .zoom-controls .reset-btn {
            width: 70px;
            font-size: 14px;
        }
    </style>
    <script>
        function callZoomIn() {
            try {
                var iframe = document.querySelector('iframe');
                if (iframe && iframe.contentWindow) {
                    iframe.contentWindow.postMessage({action: 'zoomIn'}, '*');
                }
            } catch (error) {
                console.error('Error in zoom in:', error);
            }
        }
        function callZoomOut() {
            try {
                var iframe = document.querySelector('iframe');
                if (iframe && iframe.contentWindow) {
                    iframe.contentWindow.postMessage({action: 'zoomOut'}, '*');
                }
            } catch (error) {
                console.error('Error in zoom out:', error);
            }
        }
        function callResetZoom() {
            try {
                var iframe = document.querySelector('iframe');
                if (iframe && iframe.contentWindow) {
                    iframe.contentWindow.postMessage({action: 'resetZoom'}, '*');
                }
            } catch (error) {
                console.error('Error in reset zoom:', error);
            }
        }
    </script>
    """
    
    custom_html = zoom_controls + html
    
    # Render with Streamlit
    st.components.v1.html(custom_html, height=800, scrolling=False)

# ---------------------------
# Technical Electives Lists (defined before Streamlit UI)
# ---------------------------

# Technical Electives for Computer Science (CS) Major
TECHNICAL_ELECTIVES_CS = {
    "CSAI 487": "Introduction to Robotics",
    "CSCI 411": "Computer Graphics",
    "CSCI 412": "Computer Graphics Lab",
    "CSCI 415": "Introduction to Parallel Programming",
    "CSCI 416": "Human Computer Interaction",
    "CENG 435": "Parallel Computer Architecture",
    "ECEN 481": "Concepts of Multimedia",
    "CENG 401": "Network Servers & Services",
    "CSCI 450": "Information Security and Privacy",
    "CSCI 499": "Special Topics in Computing",
    "ENGR 399": "Undergraduate Research",
    "MEPM 533": "Information Systems for Engineering Management",
    "MEPM 511": "Project Management"
}

# Technical Electives for Computer Engineering (CE) Major
TECHNICAL_ELECTIVES_CE = {
    "CSCI 415": "Introduction to Parallel Programming",
    "CSCI 450": "Information Security and Privacy",
    "CENG 435": "Parallel Computer Architectures",
    "CSAI 487": "Introduction to Robotics",
    "CENG 461": "Network Security",
    "CENG 401": "Network Servers & Architecture",
    "CSCI 499": "Special Topics in Computing",
    "EEEN 431": "Digital Circuit Design",
    "EEEN 481": "Concepts of Multimedia Processing and Transmission",
    "ENGR 399": "Undergraduate Research Project"
}

# ---------------------------
# Streamlit UI
# ---------------------------

st.set_page_config(page_title="Transcript → Course Map", layout="wide")
st.title("Transcript → Flow-Chart Course Map (.docx)")

#st.markdown(
#"""
#Upload a **.docx** schedule (or point to a local path).  
#Tables with **left+right 3-column triplets** are supported.
#The app infers **Year/Semester** from headings like *"First Year, Second Semester"*.
#"""
#)

# Major Selection
st.subheader("🎓 Select Your Major")
major = st.radio(
    "Choose your major to ensure correct technical electives matching:",
    ["Computer Science (CS)", "Computer Engineering (CE)"],
    horizontal=True,
    key="major_selection"
)

# Determine which technical electives list to use
if "Computer Science" in major:
    TECHNICAL_ELECTIVES_COURSES = TECHNICAL_ELECTIVES_CS
    st.info("📘 Using Computer Science technical electives list")
else:
    TECHNICAL_ELECTIVES_COURSES = TECHNICAL_ELECTIVES_CE
    st.info("📙 Using Computer Engineering technical electives list")

st.markdown("---")

# Input choice
mode = st.radio("Choose .docx source", ["Upload", "Local path"], horizontal=True)
file_bytes = None

if mode == "Upload":
    f = st.file_uploader("Upload .docx", type=["docx"])
    if f:
        file_bytes = f.read()
else:
    path = st.text_input("Local file path (e.g., data/schedule.docx)", value="data/schedule.docx")
    if path:
        try:
            with open(path, "rb") as fp:
                file_bytes = fp.read()
        except Exception as e:
            st.error(f"Could not open file: {e}")

# Optional statuses JSON upload
st.subheader("📊 Student Statuses/Transcript")
st.write("Upload the student's transcript JSON file to show course completion status:")

uploaded_statuses = st.file_uploader(
    "Upload Statuses JSON (transcript_parsed.json)", 
    type=["json"], 
    key="statuses_upload",
    help="Upload the JSON file containing the student's course statuses (completed, in_progress, etc.)"
)

# Hidden text inputs for backward compatibility (using default paths)
prereqs_source = "data/prereqs.json"
descriptions_source = "data/COURSE DESCRIPTIONS.docx"

# Add Status Legend Section with color blocks
st.sidebar.header("Course Status Guide")

# Create a CSS style for color blocks
st.markdown("""
<style>
    .status-box {
        display: inline-block;
        width: 20px;
        height: 20px;
        margin-right: 10px;
        vertical-align: middle;
        border: 1px solid #666;
    }
</style>
""", unsafe_allow_html=True)

# Example year color (using first year color)
example_year_color = YEAR_COLORS["Y1"]

# Show status colors with boxes
st.sidebar.markdown(f"""
<div style='margin-bottom: 10px;'>
    <div class='status-box' style='background-color: {STATUS_COLORS["completed"]};'></div>
    <span>Completed</span>
</div>
<div style='margin-bottom: 10px;'>
    <div class='status-box' style='background-color: {STATUS_COLORS["in_progress"]};'></div>
    <span>In Progress</span>
</div>
<div style='margin-bottom: 10px;'>
    <div class='status-box' style='background-color: {STATUS_COLORS["failed"]};'></div>
    <span>Failed</span>
</div>
""", unsafe_allow_html=True)

# Only store the in-progress and failed colors for overrides
status_colors_override = {
    "completed": STATUS_COLORS["completed"],
    "in_progress": STATUS_COLORS["in_progress"],
    "failed": STATUS_COLORS["failed"]
}

if not file_bytes:
    st.info("Upload or select a .docx to begin.")
    st.stop()

# Parse .docx
courses = read_docx_tables(file_bytes)
if not courses:
    st.warning("No courses parsed. Ensure the tables have 3/6 columns and that headings are present.")
    st.stop()

# Success message and download button for initial parsed courses
st.success(f"✅ Successfully parsed {len(courses)} courses from schedule file")

# Download button for initial parsed courses (before any status merging)
st.download_button(
    "📥 Download Initial Parsed Courses (from Schedule)",
    data=json.dumps(courses, indent=2).encode("utf-8"),
    file_name="courses_initial_from_schedule.json",
    mime="application/json",
    help="Download the courses as parsed directly from the schedule file, before merging with status information"
)

st.markdown("---")

# Automatically generate prerequisites/corequisites from course descriptions
prereq_coreq_data = {}
desc_file_bytes = None

# Load the comprehensive course descriptions file (contains all majors)
if os.path.exists(descriptions_source):
    try:
        with open(descriptions_source, "rb") as fp:
            desc_file_bytes = fp.read()
        st.info(f"📖 Found course descriptions file: {descriptions_source}")
    except Exception as e:
        st.error(f"❌ Could not read course descriptions file: {str(e)}")
else:
    st.warning(f"⚠️ Course descriptions file not found at: {descriptions_source}")

# Generate prerequisites if we have a descriptions file
if desc_file_bytes:
    try:
        # Get all course codes from the parsed schedule
        all_course_codes = []
        for c in courses:
            code = c.get("code", "")
            if not code:
                continue
            # Split compound codes like "PHIL 100 OR ENGL 200" into separate codes
            if " OR " in code:
                split_codes = code.split(" OR ")
                all_course_codes.extend([sc.strip() for sc in split_codes])
            else:
                all_course_codes.append(code)
        
        st.info(f"🔍 Extracting prerequisites for {len(all_course_codes)} courses...")
        
        # Extract prereqs and coreqs automatically
        prereq_coreq_data = extract_prerequisites_corequisites(desc_file_bytes, all_course_codes)
        
        if prereq_coreq_data:
            st.success(f"✅ Auto-generated Pre/Corequisites for {len(prereq_coreq_data)} courses")
        else:
            st.warning("⚠️ No prerequisites extracted from course descriptions")
    except Exception as e:
        st.error(f"❌ Error during prerequisite extraction: {str(e)}")
        import traceback
        st.code(traceback.format_exc())

# Fallback: Load from prereqs.json only if auto-generation completely failed
if not prereq_coreq_data and os.path.exists(prereqs_source):
    try:
        with open(prereqs_source, "rb") as fp:
            data = json.load(fp)
            if isinstance(data, dict) and any(isinstance(v, dict) for v in data.values()):
                prereq_coreq_data = data
                st.info(f"📁 Loaded Pre/Corequisites from {prereqs_source} (fallback)")
    except Exception:
        pass

# Initialize session state for courses and prereqs if needed
if 'courses' not in st.session_state or st.session_state.get('reload_from_file', False):
    # First time or user requested reload - initialize with courses from file
    st.session_state.courses = courses
    st.session_state.prereq_coreq_data = prereq_coreq_data  # Save prereqs to session state
    st.session_state.courses_initialized = True
    st.session_state.reload_from_file = False  # Reset flag
else:
    # Already initialized - keep the session state (preserves electives)
    # But update prereqs if we just generated new ones
    if prereq_coreq_data:
        st.session_state.prereq_coreq_data = prereq_coreq_data

# Use courses and prereqs from session state
courses = st.session_state.courses
prereq_coreq_data = st.session_state.get('prereq_coreq_data', {})

# Merge statuses if file available (AFTER getting courses from session state)
status_mapping = {}
transferred_courses = []
try:
    if uploaded_statuses:
        # Use uploaded file
        statuses_bytes = uploaded_statuses.read()
        raw_statuses = json.loads(statuses_bytes)
        status_mapping, grade_mapping, term_mapping, transferred_courses = statuses_from_json(raw_statuses)
        merge_status(courses, status_mapping, grade_mapping, term_mapping, transferred_courses)
        # Update session state with the merged statuses
        st.session_state.courses = courses
        if transferred_courses:
            st.success(f"✅ Loaded {len(transferred_courses)} transferred course(s) with completed status")
        st.success(f"✅ Loaded statuses for {len(status_mapping)} courses")
        if term_mapping:
            st.success(f"✅ Updated year/semester for {len(term_mapping)} courses based on term information")
        
        # Fix null credits by using credits from statuses JSON as fallback
        if isinstance(raw_statuses, dict) and "rows" in raw_statuses:
            status_courses = raw_statuses["rows"]
        elif isinstance(raw_statuses, dict):
            status_courses = [raw_statuses]
        elif isinstance(raw_statuses, list):
            status_courses = raw_statuses
        else:
            status_courses = []
        
        # Build credits mapping from statuses
        credits_mapping = {}
        for status_course in status_courses:
            if not isinstance(status_course, dict):
                continue
            code = status_course.get("course_code")
            credits = status_course.get("credits")
            if code and credits is not None:
                credits_mapping[norm_code(code)] = credits
        
        # Fill in missing credits from statuses
        fixed_credits_count = 0
        for c in courses:
            if c.get("credits") is None:
                course_code = c.get("code", "")
                if course_code and course_code in credits_mapping:
                    c["credits"] = credits_mapping[course_code]
                    fixed_credits_count += 1
        
        if fixed_credits_count > 0:
            st.success(f"✅ Fixed {fixed_credits_count} course(s) with missing credits using data from statuses file")
        
except Exception as e:
    st.warning(f"Could not load or process statuses: {str(e)}")
    import traceback
    st.code(traceback.format_exc())

# Normalize statuses
for c in courses:
    c["status"] = valid_status(c.get("status"))

# ========== AUTO-MATCH UNMATCHED COURSES TO GEN EDs and ELECTIVES ==========
# Define approved courses for GEN EDs (moved here for auto-matching)
NATURAL_SCIENCES_COURSES = {
    "BIOL 100": "Humankind in a Biological Word",
    "CHEM 100": "Chemistry in Everyday Life",
    "CHEM 211": "General Chemistry",
    "ENVS 102": "Sustainability and Human-Environment Relations"
}

SOCIAL_BEHAVIORAL_COURSES = {
    "PSYC 100": "Introduction to Psychology",
    "ECON 103": "Principles of Microeconomics",
    "POLI 100": "Contemporary Global Issues",
    "POLI 101": "Politics of Scarcity",
    "GEOG 100": "World Regional Geography",
    "COMM 101": "Interpersonal Communication and Group Interaction"
}

# Find unmatched courses from statuses JSON
if uploaded_statuses:
    # Get all courses from statuses JSON
    if isinstance(raw_statuses, dict) and "rows" in raw_statuses:
        all_status_courses = raw_statuses["rows"]
    elif isinstance(raw_statuses, dict):
        all_status_courses = [raw_statuses]
    elif isinstance(raw_statuses, list):
        all_status_courses = raw_statuses
    else:
        all_status_courses = []
    
    # Get matched course codes (already in schedule)
    # This includes direct matches and courses that matched via "OR" alternatives
    matched_codes = set()
    for c in courses:
        code = c.get("code", "")
        if not code or code == "GEN ED":
            continue
        # Add the normalized code
        matched_codes.add(norm_code(code))
        
        # Also add all alternatives if this is an "OR" course
        if " or " in code.lower():
            import re
            alternatives = re.split(r'\s+or\s+', code, flags=re.IGNORECASE)
            for alt in alternatives:
                matched_codes.add(norm_code(alt.strip()))
    
    # Find unmatched courses (in statuses but not in schedule)
    unmatched_courses = []
    for status_course in all_status_courses:
        if not isinstance(status_course, dict):
            continue
        code = status_course.get("course_code", "")
        if not code:
            continue
        code = norm_code(code)
        
        # Skip if already matched (including OR alternatives)
        if code in matched_codes:
            continue
        
        # Skip if it's a transferred course that was added
        if any(tc.get("code") == code for tc in transferred_courses):
            continue
        
        unmatched_courses.append({
            "code": code,
            "title": status_course.get("course_title", ""),
            "status": normalize_status(status_course.get("status", "").strip().lower()),
            "grade": (status_course.get("grade") or "").strip().upper(),
            "credits": status_course.get("credits")
        })
    
    # Auto-match Natural Sciences
    for unmatched in unmatched_courses[:]:  # Use slice to iterate over copy
        if unmatched["code"] in NATURAL_SCIENCES_COURSES:
            # Find Natural Sciences placeholder
            for c in courses:
                if "Natural Sciences" in c.get("title", "") and c.get("code") == "GEN ED":
                    # Replace placeholder with actual course (keep credits from schedule)
                    c["code"] = unmatched["code"]
                    c["title"] = NATURAL_SCIENCES_COURSES[unmatched["code"]]
                    c["status"] = unmatched["status"]
                    c["grade"] = unmatched["grade"]
                    # Keep credits from schedule - don't overwrite
                    unmatched_courses.remove(unmatched)
                    st.success(f"✅ Auto-matched {unmatched['code']} to Natural Sciences")
                    break
    
    # Auto-match Social and Behavioral Sciences
    for unmatched in unmatched_courses[:]:  # Use slice to iterate over copy
        if unmatched["code"] in SOCIAL_BEHAVIORAL_COURSES:
            # Find Social and Behavioral Sciences placeholder
            for c in courses:
                if "Social and Behavioral" in c.get("title", "") and c.get("code") == "GEN ED":
                    # Replace placeholder with actual course (keep credits from schedule)
                    c["code"] = unmatched["code"]
                    c["title"] = SOCIAL_BEHAVIORAL_COURSES[unmatched["code"]]
                    c["status"] = unmatched["status"]
                    c["grade"] = unmatched["grade"]
                    # Keep credits from schedule - don't overwrite
                    unmatched_courses.remove(unmatched)
                    st.success(f"✅ Auto-matched {unmatched['code']} to Social and Behavioral Sciences")
                    break
    
    # Auto-match Technical Electives
    # Find all technical elective placeholders in schedule
    tech_elective_names = ["Technical Elective I", "Technical Elective II", "Technical Elective III", "Technical Elective IV"]
    for unmatched in unmatched_courses[:]:  # Use slice to iterate over copy
        if unmatched["code"] in TECHNICAL_ELECTIVES_COURSES:
            # Find first available technical elective placeholder
            for tech_name in tech_elective_names:
                matched = False
                for c in courses:
                    if c.get("title") == tech_name and not c.get("code"):
                        # Replace placeholder with actual course (keep credits from schedule)
                        c["code"] = unmatched["code"]
                        c["actual_title"] = TECHNICAL_ELECTIVES_COURSES[unmatched["code"]]
                        c["status"] = unmatched["status"]
                        c["grade"] = unmatched["grade"]
                        # Keep credits from schedule - don't overwrite
                        unmatched_courses.remove(unmatched)
                        st.success(f"✅ Auto-matched {unmatched['code']} to {tech_name}")
                        matched = True
                        break
                if matched:
                    break
    
    # Store remaining unmatched courses for user selection
    if unmatched_courses:
        st.session_state.unmatched_courses = unmatched_courses
        st.info(f"ℹ️ Found {len(unmatched_courses)} unmatched course(s) from statuses JSON. Please assign them below.")
    else:
        st.session_state.unmatched_courses = []
    
    # Re-apply year/semester for auto-matched courses based on their terms
    # Auto-matched courses inherited placeholder positions, but need term-based positions
    if uploaded_statuses and term_mapping and grade_mapping:
        # Recalculate year/semester mapping for all non-transferred courses
        filtered_term_mapping = {}
        for code, term in term_mapping.items():
            grade = grade_mapping.get(code, "")
            if grade != "T":  # Only non-transferred courses
                filtered_term_mapping[code] = term
        
        if filtered_term_mapping:
            year_sem_mapping_refresh = calculate_year_semester_from_terms(filtered_term_mapping)
            
            # Update auto-matched courses
            for c in courses:
                code = c.get("code", "")
                if not code:
                    continue
                
                grade = grade_mapping.get(code, "")
                if grade == "T":
                    continue  # Skip transferred courses
                
                # Update year/semester if available in the mapping
                if code in year_sem_mapping_refresh:
                    c["year"], c["semester"] = year_sem_mapping_refresh[code]
else:
    st.session_state.unmatched_courses = []

# Update session state with auto-matched courses
st.session_state.courses = courses

# ========== ELECTIVES INPUT SECTION ==========

# Get unmatched courses from session state
unmatched_courses = st.session_state.get("unmatched_courses", [])

# Count filled electives (those with a code)
tech_elective_names = ["Technical Elective I", "Technical Elective II", "Technical Elective III", "Technical Elective IV"]
free_elective_names = ["Free Elective I", "Free Elective II"]

filled_tech_electives = []
filled_free_electives = []
for c in st.session_state.courses:
    title = c.get("title", "")
    if title in tech_elective_names and c.get("code"):
        filled_tech_electives.append(c)
    elif title in free_elective_names and c.get("code"):
        filled_free_electives.append(c)

# Display Technical Electives Status (auto-matched)
st.subheader("🔧 Technical Electives Status")
st.markdown("*Technical electives are auto-matched from your statuses JSON file.*")

if filled_tech_electives:
    st.success(f"📊 {len(filled_tech_electives)} Technical Elective(s) auto-matched")
    for elec in filled_tech_electives:
        elec_name = elec.get("title", "")
        elec_code = elec.get("code", "")
        elec_title = elec.get("actual_title", "")
        elec_status = elec.get("status", "pending")
        st.markdown(f"✅ **{elec_name}**: {elec_code} - {elec_title} ({elec_status})")
else:
    st.info("ℹ️ No Technical Electives matched yet. They will be auto-matched when you upload a statuses JSON file.")

st.markdown("---")

# Display Free Electives with manual input option
st.subheader("📚 Free Electives")

if unmatched_courses:
    st.markdown(f"*Found **{len(unmatched_courses)}** unmatched course(s). Assign them to Free Electives from dropdowns below.*")
    # Show list of unmatched courses
    with st.expander("📋 View Unmatched Courses"):
        for uc in unmatched_courses:
            st.write(f"- **{uc['code']}**: {uc['title']} ({uc['status']})")
else:
    st.markdown("*Add your Free Electives below. Each will replace the placeholder in the flowchart.*")

col1, col2 = st.columns([3, 1])
with col1:
    if filled_free_electives:
        st.info(f"📊 {len(filled_free_electives)}/2 Free Electives added")
with col2:
    # Add buttons in a row
    btn_col1, btn_col2 = st.columns(2)
    with btn_col1:
        if st.button("🔄 Reload", key="reload_from_file_btn", help="Reload courses from file (clears electives)"):
            st.session_state.reload_from_file = True
            try:
                st.rerun()
            except AttributeError:
                st.experimental_rerun()
    with btn_col2:
        if filled_free_electives and st.button("Clear Free Electives", key="clear_free_electives", help="Clear free electives"):
            # Reset free electives by removing their codes and actual_title
            for c in st.session_state.courses:
                if c.get("title") in free_elective_names:
                    c["code"] = ""
                    c["status"] = "pending"
                    c["grade"] = None
                    if "actual_title" in c:
                        del c["actual_title"]
            try:
                st.rerun()
            except AttributeError:
                st.experimental_rerun()

# Create 2 columns for free electives only
free_elective_cols = st.columns(2)

# Create input forms for each free elective
for idx, (col, elective_name) in enumerate(zip(free_elective_cols, free_elective_names)):
    with col:
        st.markdown(f"**{elective_name}**")
        
        # Find the placeholder or filled elective by checking the title field
        existing_elective = None
        placeholder_is_filled = False
        placeholder_exists = False
        
        for c in st.session_state.courses:
            title = c.get("title", "").strip()
            # Check if this is the placeholder row
            if title == elective_name:
                existing_elective = c
                placeholder_exists = True
                # Check if it has been filled (has a course code)
                placeholder_is_filled = bool(c.get("code") and c.get("code").strip())
                break
        
        # Skip if placeholder doesn't exist in schedule
        if not placeholder_exists:
            st.info(f"Not in schedule")
            continue
        
        # Create a unique key for each elective
        key_prefix = f"free_elec_{idx}"
        
        # Check if we have unmatched courses to show as dropdown
        if unmatched_courses and not placeholder_is_filled:
            # Show dropdown with unmatched courses
            course_options = ["-- Select Course --"] + [f"{uc['code']} - {uc['title']}" for uc in unmatched_courses]
            
            selected_course = st.selectbox(
                "Select Course",
                course_options,
                key=f"{key_prefix}_dropdown"
            )
            
            if st.button(f"Add", key=f"{key_prefix}_btn"):
                if selected_course != "-- Select Course --":
                    # Extract the selected unmatched course
                    selected_code = selected_course.split(" - ")[0]
                    selected_unmatched = next((uc for uc in unmatched_courses if uc["code"] == selected_code), None)
                    
                    if selected_unmatched and existing_elective:
                        # Keep original year/semester and credits from schedule
                        original_year = existing_elective.get("year", "Y4")
                        original_semester = existing_elective.get("semester", "S1")
                        
                        # Replace placeholder with selected course (keep credits from schedule)
                        existing_elective["code"] = selected_unmatched["code"]
                        existing_elective["actual_title"] = selected_unmatched["title"]
                        existing_elective["status"] = selected_unmatched["status"]
                        existing_elective["grade"] = selected_unmatched["grade"]
                        # Keep credits from schedule - don't overwrite
                        existing_elective["year"] = original_year
                        existing_elective["semester"] = original_semester
                        
                        # Remove from unmatched list
                        st.session_state.unmatched_courses.remove(selected_unmatched)
                        
                        st.success(f"✓ Added {selected_unmatched['code']} to {elective_name}")
                        try:
                            st.rerun()
                        except AttributeError:
                            st.experimental_rerun()
                else:
                    st.error("Please select a course")
        else:
            # Show manual input (if already filled or no unmatched courses)
            # Pre-fill values if elective has been filled
            if placeholder_is_filled and existing_elective:
                default_code = existing_elective.get("code", "")
                # For a filled elective, show the actual course title, not the placeholder
                default_title = existing_elective.get("actual_title", existing_elective.get("title", ""))
                default_credits = float(existing_elective.get("credits", 3.0))
                default_status = existing_elective.get("status", "pending")
                default_grade = existing_elective.get("grade", "")
            else:
                default_code = ""
                default_title = ""
                default_credits = 3.0
                default_status = "pending"
                default_grade = ""
            
            default_status_idx = ["pending", "in_progress", "completed"].index(default_status)
            
            course_code = st.text_input(
                "Course Code",
                value=default_code,
                key=f"{key_prefix}_code",
                placeholder="e.g., CSCI 999",
                help="Enter the course code"
            )
            
            course_title = st.text_input(
                "Course Title",
                value=default_title,
                key=f"{key_prefix}_title",
                placeholder="e.g., Advanced Topics",
                help="Enter the course title"
            )
            
            credits = st.number_input(
                "Credits",
                min_value=0.0,
                max_value=6.0,
                value=default_credits,
                step=0.5,
                key=f"{key_prefix}_credits"
            )
            
            status = st.selectbox(
                "Status",
                ["pending", "in_progress", "completed"],
                index=default_status_idx,
                key=f"{key_prefix}_status"
            )
            
            grade = None
            if status == "completed":
                grade = st.text_input(
                    "Grade",
                    value=default_grade,
                    key=f"{key_prefix}_grade",
                    placeholder="e.g., A, B+, C",
                    help="Required for completed courses"
                )
            
            # Add button to add this elective (manual input)
            if st.button(f"Add {elective_name}", key=f"{key_prefix}_manual_btn"):
                if course_code and course_title:
                    # Find the placeholder row by matching title
                    placeholder_idx = None
                    for i, c in enumerate(st.session_state.courses):
                        # Check if this is the placeholder row by title
                        current_title = c.get("title", "").strip()
                        if current_title == elective_name:
                            placeholder_idx = i
                            break
                    
                    if placeholder_idx is not None:
                        # Keep the original year and semester from placeholder
                        original_year = st.session_state.courses[placeholder_idx].get("year", "Y4")
                        original_semester = st.session_state.courses[placeholder_idx].get("semester", "S1")
                        
                        # Replace the placeholder with actual course data
                        st.session_state.courses[placeholder_idx] = {
                            "code": norm_code(course_code),
                            "title": elective_name,  # Keep placeholder name for tracking
                            "actual_title": course_title,  # Actual course title
                            "credits": credits,
                            "status": status,
                            "year": original_year,
                            "semester": original_semester,
                            "grade": grade if status == "completed" else None
                        }
                        st.success(f"✓ Replaced '{elective_name}' with {course_code}: {course_title}")
                    else:
                        st.warning(f"⚠ Could not find placeholder '{elective_name}' in the schedule.")
                    
                    # Trigger rerun
                    try:
                        st.rerun()
                    except AttributeError:
                        st.experimental_rerun()
                else:
                    st.error("Please fill in Course Code and Title")

st.markdown("---")

# Preview table
st.subheader("Parsed courses")

# Prepare data for display - show actual_title if it exists (for filled electives)
display_courses = []
for c in courses:
    course_copy = c.copy()
    # If this is a filled elective (has actual_title), display that instead
    if "actual_title" in course_copy and course_copy["actual_title"]:
        course_copy["title"] = f"{course_copy['actual_title']} ({course_copy['title']})"
    # Remove actual_title column (internal use only)
    if "actual_title" in course_copy:
        del course_copy["actual_title"]
    # Convert S3 to "Summer" for better readability
    if course_copy.get("semester") == "S3":
        course_copy["semester"] = "Summer"
    display_courses.append(course_copy)

df = pd.DataFrame(display_courses).sort_values(["year", "semester", "code"], na_position="last")

# Select only the columns we want to display (now including grade)
columns_to_display = ["code", "title", "credits", "year", "semester", "status", "grade"]
# Only include columns that exist in the dataframe
existing_columns = [col for col in columns_to_display if col in df.columns]
df_display = df[existing_columns]

st.dataframe(df_display, use_container_width=True, hide_index=True)

# Prerequisites are now auto-generated when schedule is uploaded
# No manual generation needed - it happens automatically in the background

st.markdown("---")

# Graph

# ========== MODERN CYTOSCAPE FLOW DIAGRAM ========== #
st.subheader("Modern Flow-Chart (CytoscapeJS)")
st.markdown("*Scroll and zoom to explore. Hover over nodes to see details. Arrows show prerequisites.*")

# Helper: Map year to background color (now using single color for all)
def cyto_year_color(year):
    # Single color for all courses - professional dark blue
    return "#2c3e50"

# Helper: Map status to border styling
def cyto_status_border(status):
    return {
        "completed": {"color": "#10b981", "width": 4},
        "in_progress": {"color": "#ffd700", "width": 4},
        "failed": {"color": "#ef4444", "width": 4},
        "pending": {"color": "#495057", "width": 2}
    }.get(status, {"color": "#495057", "width": 2})

# Build Cytoscape elements
cyto_elements = []

# Include all courses including summer semester (S3)
# Compute node positions using existing layout helper (grid by year/semester)
try:
    positions = build_positions(courses)
except Exception:
    positions = {}

for c in courses:
    code = c.get("code") or c.get("course_code")
    if not code:
        continue
    title = c.get("title") or c.get("course_title") or ""
    status = c.get("status", "pending")
    year = c.get("year", "")
    sem = c.get("semester", "")
    credits = c.get("credits", 3)
    
    # Use year-based color for background
    bg_color = cyto_year_color(year)
    border_info = cyto_status_border(status)
    
    # Format label: just the course code (details in tooltip)
    label = code

    node = {
        "data": {
            "id": code,
            "label": label,
            "fullTitle": title,
            "status": status,
            "year": year,
            "sem": sem,
            "credits": credits,
            "color": bg_color,
            "borderColor": border_info["color"],
            "borderWidth": border_info["width"],
        },
        "classes": f"{status} {year}",
    }

    # If we have a computed position, set it (cytoscape preset layout will use it)
    # Try direct match, otherwise match keys that begin with the code (for unique ids)
    pos = positions.get(code)
    if not pos:
        # look for keys that start with code + '_' (duplicate-handling ids)
        for k, v in positions.items():
            if k.startswith(f"{code}_"):
                pos = v
                break

    if pos:
        # build_positions already returns pixel coordinates; use them directly
        node["position"] = {"x": float(pos[0]), "y": float(pos[1])}

    cyto_elements.append(node)

# Normalize positions so everything is visible (shift if negative/too small)
min_x = None
min_y = None
for el in cyto_elements:
    p = el.get("position")
    if p:
        x = float(p.get("x", 0))
        y = float(p.get("y", 0))
        min_x = x if min_x is None else min(min_x, x)
        min_y = y if min_y is None else min(min_y, y)

if min_x is not None and min_y is not None:
    shift_x = 0
    shift_y = 0
    if min_x < 30:
        shift_x = 40 - min_x
    if min_y < 170:  # Reduced to 100 for less top padding above Y1
        shift_y = 170 - min_y

    if shift_x or shift_y:
        for el in cyto_elements:
            p = el.get("position")
            if p:
                p["x"] = float(p.get("x", 0)) + shift_x
                p["y"] = float(p.get("y", 0)) + shift_y

# Add year/semester labels as nodes
year_sem_sections = {}
for el in cyto_elements:
    data = el.get("data", {})
    if "year" in data and "sem" in data:
        year = data["year"]
        sem = data["sem"]
        key = f"{year}_{sem}"
        
        if key not in year_sem_sections:
            year_sem_sections[key] = {
                "year": year,
                "sem": sem,
                "min_x": float('inf'),
                "max_x": float('-inf'),
                "min_y": float('inf')
            }
        
        pos = el.get("position")
        if pos:
            year_sem_sections[key]["min_x"] = min(year_sem_sections[key]["min_x"], pos["x"])
            year_sem_sections[key]["max_x"] = max(year_sem_sections[key]["max_x"], pos["x"])
            year_sem_sections[key]["min_y"] = min(year_sem_sections[key]["min_y"], pos["y"])

# Create label nodes for each year/semester section
# Use fixed X positions based on semester to prevent shifting
LEFT_MARGIN = 110
NODE_WIDTH = 280
SEMESTER_GAP = 200
max_per_row = 4

for key, section in year_sem_sections.items():
    year_num = section["year"].replace("Y", "")
    sem_num = section["sem"].replace("S", "")
    
    # Label text: use "Summer" for S3, otherwise normal S1/S2
    if sem_num == "3":
        label_text = f"Y{year_num} Summer"
    else:
        label_text = f"Y{year_num}S{sem_num}"
    
    # Calculate fixed X position based on semester (not based on course positions)
    # Left-aligned: position at the start of each semester section
    semester_num = int(sem_num)
    if semester_num == 1:
        # S1 labels: left-aligned at start of S1 section
        label_x = LEFT_MARGIN
    elif semester_num == 2:
        # S2 labels: left-aligned at start of S2 section
        label_x = LEFT_MARGIN + (NODE_WIDTH * max_per_row + SEMESTER_GAP)
    else:  # semester_num == 3 (Summer)
        # S3 labels: left-aligned at start of S3 section
        label_x = LEFT_MARGIN + 2 * (NODE_WIDTH * max_per_row + SEMESTER_GAP)
    
    label_y = section["min_y"] - 110  # More spacing above courses
    
    cyto_elements.append({
        "data": {
            "id": f"label_{key}",
            "label": label_text,
            "color": "transparent",
            "borderColor": "transparent",
            "borderWidth": 0
        },
        "position": {"x": label_x, "y": label_y},
        "classes": "section-label"
    })

# Add prerequisite edges (arrows)
prereq_edges, coreq_edges = process_prereq_coreq_for_graph(prereq_coreq_data)

# Add prerequisite edges (one-directional arrows)
processed_prereq_pairs = set()  # Track to prevent duplicates
for e in prereq_edges:
    src = e.get("from", "")
    dst = e.get("to", "")
    
    # Create edge key for duplicate detection
    edge_key = (src, dst)
    if edge_key in processed_prereq_pairs:
        continue
    
    # Only add edge if both nodes exist in our course list
    if any(el.get("data", {}).get("id") == src for el in cyto_elements) and \
       any(el.get("data", {}).get("id") == dst for el in cyto_elements):
        cyto_elements.append({
            "data": {"source": src, "target": dst},
            "classes": "prereq"
        })
        processed_prereq_pairs.add(edge_key)

# Add corequisite edges (bidirectional with dashed lines)
processed_coreq_pairs = set()
for e in coreq_edges:
    src = e.get("from", "")
    dst = e.get("to", "")
    
    # Only add edge if both nodes exist
    if any(el.get("data", {}).get("id") == src for el in cyto_elements) and \
       any(el.get("data", {}).get("id") == dst for el in cyto_elements):
        
        pair_key = tuple(sorted([src, dst]))
        if pair_key in processed_coreq_pairs:
            continue
        
        # Check if mutual
        is_mutual = any(
            e2.get("from", "") == dst and e2.get("to", "") == src
            for e2 in coreq_edges
        )
        
        if is_mutual:
            # Add bidirectional arrows for mutual corequisites
            cyto_elements.append({
                "data": {"source": src, "target": dst},
                "classes": "coreq"
            })
            cyto_elements.append({
                "data": {"source": dst, "target": src},
                "classes": "coreq"
            })
            processed_coreq_pairs.add(pair_key)
        else:
            # One-way corequisite
            cyto_elements.append({
                "data": {"source": src, "target": dst},
                "classes": "coreq"
            })

# Cytoscape stylesheet for modern look (matching reference design)
cyto_stylesheet = [
    {
        "selector": 'node',
        "style": {
            "background-color": 'data(color)',
            "label": 'data(label)',
            "text-valign": 'center',
            "text-halign": 'center',
            "color": '#fff',
            "font-size": '14px',
            "font-weight": 'bold',
            "width": '120px',
            "height": '60px',
            "shape": 'roundrectangle',
            "border-width": 'data(borderWidth)',
            "border-color": 'data(borderColor)',
            "text-wrap": 'wrap',
            "text-max-width": '110px',
            "padding": '5px',
        }
    },
    # Year-specific node colors
    {
        "selector": '.Y1',
        "style": {"background-color": '#9b870c'}
    },
    {
        "selector": '.Y2',
        "style": {"background-color": '#6b9b0c'}
    },
    {
        "selector": '.Y3',
        "style": {"background-color": '#0c7c9b'}
    },
    {
        "selector": '.Y4',
        "style": {"background-color": '#6c757d'}
    },
    {
        "selector": '.Y5',
        "style": {"background-color": '#5a6268'}
    },
    # Prerequisite edges (arrows)
    {
        "selector": 'edge',
        "style": {
            "width": 2,
            "line-color": '#6c757d',
            "target-arrow-color": '#6c757d',
            "target-arrow-shape": 'triangle',
            "curve-style": 'bezier',
            "opacity": 0.6,
        }
    },
    {
        "selector": '.prereq',
        "style": {
            "line-color": '#495057',
            "target-arrow-color": '#495057',
            "opacity": 0.7,
        }
    },
    # Hover effect
    {
        "selector": 'node:selected',
        "style": {
            "border-width": 6,
            "border-color": '#fff',
        }
    },
]

# Layout: use 'breadthfirst' for flowchart style
cyto_layout = {
    "name": "breadthfirst",
    "directed": True,
    "padding": 20,
    "spacingFactor": 1.5,
}

# Render with larger height for scrolling
st_cytoscape.st_cytoscapejs(
    elements=cyto_elements,
    stylesheet=cyto_stylesheet,
    width="100%",
    height=1200,
)

# Button to open full-screen HTML version
st.markdown("---")
st.markdown("**Want a better view?** Click below to open the flow chart in a full-screen HTML page with zoom controls and organized layout:")

if st.button("🚀 Open Full-Screen Flow Chart (Recommended)", type="primary"):
    # Generate HTML file with actual data
    import webbrowser
    import tempfile
    
    # Read template
    with open("flowchart_template.html", "r", encoding="utf-8") as f:
        html_template = f.read()
    
    # Prepare data
    program_name = f"{major} - Academic Flow Chart"
    subtitle = f"Total Credits: {sum(c.get('credits', 3) for c in courses if c.get('credits'))} | Total Courses: {len(courses)}"
    
    # Replace placeholders
    html_content = html_template.replace("{{PROGRAM_NAME}}", program_name)
    html_content = html_content.replace("{{SUBTITLE}}", subtitle)
    html_content = html_content.replace("{{ELEMENTS_JSON}}", json.dumps(cyto_elements, indent=2))
    
    # Save to temp file and open
    with tempfile.NamedTemporaryFile(mode='w', suffix='.html', delete=False, encoding='utf-8') as f:
        f.write(html_content)
        temp_path = f.name
    
    webbrowser.open('file://' + temp_path)
    st.success("✅ Flow chart opened in your browser!")

st.markdown("---")

# ========== END MODERN CYTOSCAPE FLOW DIAGRAM ========== #

st.subheader("Interactive flow-chart (hover/click)")
net = build_graph(courses, prereq_coreq_data, status_colors_override)
render_pyvis(net)

# Export parsed JSON
st.download_button(
    "Download parsed courses JSON",
    data=json.dumps(courses, indent=2).encode("utf-8"),
    file_name="courses_parsed.json",
    mime="application/json"
)
