# Transcript API Documentation

## Overview
The Transcript API allows users to upload their academic transcripts in CSV format, which are parsed, cleaned, and stored in the database. The API applies academic rules similar to the Streamlit prototype.

## Endpoints

### 1. Upload Transcript
**POST** `/api/transcript/upload/`

Upload a CSV transcript file.

**Headers:**
```
Authorization: Bearer <access_token>
Content-Type: multipart/form-data
```

**Request:**
```
file: <CSV file>
```

**Response (201 Created):**
```json
{
  "message": "Transcript uploaded successfully",
  "data": {
    "id": 1,
    "student_name": "Rashid Ibrahim",
    "school": "School of Engineering and Computing",
    "program_name": "Bachelor of Science in Computer Science",
    "admitted_term": "Fall 2022",
    "level_standing": "Senior Standing",
    "nationality": "Pakistani",
    "filename": "transcript.csv",
    "uploaded_at": "2025-02-10T10:30:00Z",
    "updated_at": "2025-02-10T10:30:00Z",
    "courses": [
      {
        "id": 1,
        "course_code": "CSCI 104",
        "course_title": "Introduction to Computing",
        "credits": 3,
        "grade": "B",
        "quality_points": 9.0,
        "status": "completed",
        "term": "Fall 2022",
        "r_flag": ""
      },
      ...
    ],
    "stats": {
      "completed": 10,
      "in_progress": 4,
      "pending": 0,
      "credits_earned": 35
    }
  },
  "rules_applied": [
    "Removed E* courses (not counted toward major)",
    "Removed ** retaken attempts",
    "IP grades marked as in_progress",
    "Only completed & graded courses retained",
    "Latest valid attempt per course kept"
  ]
}
```

### 2. Get Transcript
**GET** `/api/transcript/`

Retrieve the user's complete transcript.

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response (200 OK):**
```json
{
  "id": 1,
  "student_name": "Rashid Ibrahim",
  "school": "School of Engineering and Computing",
  "program_name": "Bachelor of Science in Computer Science",
  "admitted_term": "Fall 2022",
  "level_standing": "Senior Standing",
  "nationality": "Pakistani",
  "filename": "transcript.csv",
  "uploaded_at": "2025-02-10T10:30:00Z",
  "updated_at": "2025-02-10T10:30:00Z",
  "courses": [...],
  "stats": {
    "completed": 10,
    "in_progress": 4,
    "pending": 0,
    "credits_earned": 35
  }
}
```

**Response (404 Not Found):**
```json
{
  "error": "No transcript found. Please upload your transcript first."
}
```

### 3. Get Transcript Statistics
**GET** `/api/transcript/stats/`

Get only the statistics (for dashboard cards).

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response (200 OK):**
```json
{
  "completed": 10,
  "in_progress": 4,
  "pending": 0,
  "credits_earned": 35
}
```

### 4. Delete Transcript
**DELETE** `/api/transcript/delete/`

Delete the user's transcript and all course records.

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response (204 No Content):**
```json
{
  "message": "Transcript deleted successfully"
}
```

## Academic Rules Applied

The API applies the same cleaning rules as the Streamlit prototype:

1. **Remove E* courses** - Courses marked with E* are not counted toward major requirements
2. **Remove ** (double asterisk)** - Retaken attempts are excluded; only the latest attempt is kept
3. **IP grades → in_progress** - Courses with grade "IP" are marked as "in_progress" status
4. **Only completed & graded courses** - Courses without grades are filtered out
5. **Latest valid attempt** - For repeated courses, only the most recent attempt is kept

## Data Models

### Transcript
- `id`: Integer (auto)
- `student_name`: String
- `school`: String
- `program_name`: String
- `admitted_term`: String
- `level_standing`: String
- `nationality`: String
- `filename`: String
- `uploaded_at`: DateTime
- `updated_at`: DateTime
- `courses`: Array of CourseRecord
- `stats`: Object (computed)

### CourseRecord
- `id`: Integer (auto)
- `course_code`: String (e.g., "CSCI 104")
- `course_title`: String
- `credits`: Decimal
- `grade`: String (e.g., "A", "B+", "IP")
- `quality_points`: Decimal
- `status`: String ("completed", "in_progress", "failed", "withdrawn")
- `term`: String (e.g., "Fall 2023")
- `r_flag`: String (optional flags)

## CSV Format

The API expects CSV files exported from university systems with:

1. **Metadata section** (header rows):
   - Student Name
   - Student ID
   - School/College
   - Program/Major
   - Admitted Term
   - Student Level/Standing
   - Nationality

2. **Course data section**:
   - Course Code
   - Course Title
   - Credits
   - Quality Points
   - Grade
   - Term/Semester
   - Optional: Repeat Flag

The parser is flexible and can handle various CSV formats commonly used by universities.

## Installation

1. Install pandas:
   ```bash
   pip install pandas==2.2.0
   ```

2. Run migrations:
   ```bash
   python manage.py makemigrations transcript
   python manage.py migrate
   ```

3. The API is now available at `/api/transcript/`
