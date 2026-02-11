# Transcript Integration Setup Guide

## Overview
The Streamlit transcript CSV parser has been successfully converted to a Django REST API with React frontend integration.

## ⚠️ Design Change Note
**CSV Upload Instead of PDF**: The UI mentions "PDF" but the implementation uses **CSV files** (matching the Streamlit prototype). This is necessary because:
- The original Streamlit app uses CSV parsing
- CSV is easier to parse reliably than PDF
- No PDF parsing library was implemented yet

If you want to keep "PDF" in the UI, you'll need to implement PDF parsing separately (using libraries like PyPDF2 or pdfplumber).

## Backend Changes

### New Files Created:
1. **`backend/utils/parse_csv_transcript.py`** - CSV parsing utility
2. **`backend/transcript/` app** - Complete Django app with:
   - `models.py` - Transcript and CourseRecord models
   - `serializers.py` - DRF serializers
   - `views.py` - API endpoints (upload, get, stats, delete)
   - `urls.py` - URL routing
   - `admin.py` - Admin panel configuration

### Modified Files:
1. **`backend/advise_project/settings.py`** - Added 'transcript' to INSTALLED_APPS
2. **`backend/advise_project/urls.py`** - Added transcript URLs
3. **`backend/requirements.txt`** - Added pandas dependency

## Frontend Changes

### Modified Files:
1. **`frontend/src/pages/Transcript.tsx`** - Complete rewrite:
   - Removed hardcoded data
   - Added API integration with axios
   - Added file upload functionality (drag & drop + click)
   - Added loading/error states
   - Added empty state when no transcript uploaded
   - Stats cards now use real API data
   - Table displays real course records

## Installation Steps

### 1. Backend Setup

Navigate to the backend directory:
```bash
cd backend
```

Install pandas (new dependency):
```bash
pip install pandas==2.2.0
```

Or install all dependencies:
```bash
pip install -r requirements.txt
```

Create database migrations for transcript app:
```bash
python manage.py makemigrations transcript
python manage.py migrate
```

### 2. Frontend Setup

Navigate to frontend directory:
```bash
cd frontend
```

Install axios (for API calls):
```bash
npm install axios
```

### 3. Start Development Servers

**Backend** (in `backend/` directory):
```bash
python manage.py runserver
```
Server runs at http://localhost:8000

**Frontend** (in `frontend/` directory):
```bash
npm run dev
```
Server runs at http://localhost:5173

## API Endpoints

All transcript endpoints are available at `/api/transcript/`:

- **POST `/api/transcript/upload/`** - Upload CSV transcript
- **GET `/api/transcript/`** - Get user's transcript with all courses
- **GET `/api/transcript/stats/`** - Get statistics only
- **DELETE `/api/transcript/delete/`** - Delete transcript

See `backend/TRANSCRIPT_API.md` for detailed API documentation.

## Testing the Integration

### 1. Login to the Application
First, you need to be logged in to use the transcript features (authentication required).

### 2. Test CSV Upload

You can test with a sample CSV file. Create a file named `test_transcript.csv`:

```csv
Student Name,John Doe
Student ID,12345
School,School of Engineering
Program,Computer Science
Admitted,Fall 2022
Student Level,Senior Standing
Nationality,USA

Course Code,Course Title,Credits,Quality Points,Grade,Term
CSCI 104,Introduction to Computing,3,9.0,B,Fall 2022
CSCI 112,Programming Fundamentals,3,12.0,A,Spring 2023
CSCI 211,Data Structures,3,11.1,A-,Fall 2023
MATH 113,Calculus I,4,12.0,A,Fall 2022
MATH 114,Calculus II,4,14.4,A,Spring 2023
PHYS 110,Physics I,4,14.4,A,Fall 2022
CENG 335,Computer Architecture,3,,IP,Fall 2025
CENG 336,Computer Architecture Lab,1,4.0,A,Fall 2024
```

### 3. Upload Process
1. Navigate to the Transcript tab
2. Click "Upload CSV" or drag & drop the file
3. The system will:
   - Parse the CSV
   - Extract student metadata
   - Apply academic rules (remove E*, **, keep latest attempts)
   - Mark IP grades as "in_progress"
   - Store in database

### 4. Verify Results
After upload, you should see:
- Updated stats cards (Completed, In Progress, Pending, Credits Earned)
- Course records table with all courses
- Search and filter functionality working
- Student metadata stored (visible in admin panel)

## Academic Rules Applied

The system automatically applies these rules when processing transcripts:

1. ✅ **Remove E* courses** - Not counted toward major
2. ✅ **Remove ** (retaken attempts)** - Only latest attempt kept
3. ✅ **IP grades → in_progress** - Marked appropriately
4. ✅ **Only completed & graded courses** - Filters out incomplete records
5. ✅ **Latest valid attempt per course** - Deduplicates repeated courses

These rules match the Streamlit prototype exactly.

## Admin Panel

You can view/manage transcripts in the Django admin:

1. Create superuser (if not done):
   ```bash
   python manage.py createsuperuser
   ```

2. Login at http://localhost:8000/admin/

3. Navigate to "Transcripts" section to see:
   - All uploaded transcripts
   - Student metadata
   - Course records (inline display)
   - Statistics

## Troubleshooting

### Import Error for utils module
If you get `ModuleNotFoundError: No module named 'utils'`:
- Make sure you're running from the `backend/` directory
- The `utils/` folder should be at `backend/utils/`

### axios is not defined
Run in frontend directory:
```bash
npm install axios
```

### CSV Upload Fails
- Ensure file is `.csv` format
- Check that CSV has headers (Course Code, Course Title, etc.)
- The parser is flexible but expects a standard university transcript format

### 401 Unauthorized Error
- Make sure you're logged in
- Check that access token is stored in localStorage
- Token might have expired - try logging in again

### No courses appear after upload
- Check Django console for parsing errors
- Verify CSV format matches expected structure
- Check admin panel to see if courses were saved
- Academic rules might have filtered out all courses (e.g., all marked as E*)

## Next Steps

1. **Test the upload functionality** with real transcript CSV files
2. **Adjust CSV parser** if your university's format is different (modify `parse_csv_transcript.py`)
3. **Add PDF support** if needed (requires PDF parsing library)
4. **Integrate with Course Flow** - Use transcript data to show progress on flowchart
5. **Add GPA calculation** - Can be added to transcript stats
6. **Customize academic rules** - Modify cleaning logic in `views.py` if needed

## File Locations

```
backend/
  ├── utils/
  │   └── parse_csv_transcript.py  (CSV parser)
  ├── transcript/
  │   ├── models.py                (Database models)
  │   ├── serializers.py           (DRF serializers)
  │   ├── views.py                 (API endpoints)
  │   ├── urls.py                  (URL routing)
  │   └── admin.py                 (Admin config)
  ├── advise_project/
  │   ├── settings.py              (Updated)
  │   └── urls.py                  (Updated)
  ├── requirements.txt             (Updated - added pandas)
  └── TRANSCRIPT_API.md            (API documentation)

frontend/
  └── src/
      └── pages/
          └── Transcript.tsx       (Completely rewritten)
```

## Summary

✅ **Backend**: Complete Django REST API with CSV parsing
✅ **Frontend**: React component with file upload and API integration  
✅ **Academic Rules**: All Streamlit cleaning logic preserved
✅ **Database**: Models for storing transcripts and course records
✅ **Admin Panel**: Full management interface

🔧 **Design Note**: CSV upload (not PDF as shown in UI mockup)
📝 **Documentation**: Complete API docs in TRANSCRIPT_API.md
