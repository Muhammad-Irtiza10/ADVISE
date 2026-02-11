# Transcript JSON Storage and Persistence Update

## ✅ What Was Implemented

### 1. **Automatic JSON Storage**
- Added `course_json` field to Transcript model
- JSON is automatically generated and saved when you upload a transcript
- When you update with a new transcript, the old JSON is replaced
- JSON contains all course data formatted for use by other tabs

### 2. **Persistent Storage**
- Transcript is permanently saved in database per student
- Student never needs to re-upload unless updating for new semester
- Upload button always visible so you can update anytime

### 3. **Better Error Handling**
- Added detailed error messages to help debug upload issues
- Green success message when upload works
- Authentication check before upload
- Console logging for debugging

### 4. **New API Endpoint**
- `GET /api/transcript/json/` - Returns JSON for other tabs to use
- Automatically regenerates if missing
- Can force refresh with `?refresh=true`

## 🔧 Setup Steps

### Step 1: Run Database Migrations

```bash
cd backend
python manage.py makemigrations transcript
python manage.py migrate
```

This adds the `course_json` field to store the JSON data.

### Step 2: Restart Django Server

```bash
python manage.py runserver
```

### Step 3: Test Upload

1. Make sure you're logged in to the app
2. Navigate to Transcript tab
3. Upload a CSV file
4. You should see green success message

## 🔍 Debugging Upload Issues

If upload still fails, check these:

### 1. Check Console Errors
Open browser DevTools (F12) → Console tab. Look for:
- Network errors (CORS, 401, 404, 500)
- Authentication errors
- Response details

### 2. Check Django Console
Look at the terminal running Django for:
- Python errors
- Parsing errors
- Database errors

### 3. Verify Authentication
Make sure you're logged in:
```javascript
// In browser console:
localStorage.getItem("access_token")
// Should return a token string, not null
```

### 4. Check CORS Settings
In `backend/advise_project/settings.py`, verify:
```python
CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:3000",
]
```

### 5. Test API Directly
Try uploading via curl:
```bash
curl -X POST http://localhost:8000/api/transcript/upload/ \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -F "file=@path/to/your/transcript.csv"
```

## 📊 JSON Structure

The automatically generated JSON looks like this:

```json
{
  "meta": {
    "name": "Student Name",
    "student_id": "12345",
    "school": "School of Engineering",
    "program": "Computer Science",
    "admitted": "Fall 2022",
    "level_standing": "Senior Standing",
    "nationality": "USA"
  },
  "rows": [
    {
      "course_code": "CSCI 104",
      "course_title": "Introduction to Computing",
      "credits": 3.0,
      "grade": "B",
      "quality_points": 9.0,
      "status": "completed",
      "term": "Fall 2022",
      "r_flag": ""
    }
  ],
  "source": "csv",
  "stats": {
    "completed": 10,
    "in_progress": 4,
    "pending": 0,
    "credits_earned": 35
  }
}
```

## 🔄 How Updates Work

1. **First Upload:**
   - Student uploads CSV
   - Courses saved to database
   - JSON automatically generated and saved
   - Displayed in table

2. **Later Visits:**
   - Page loads → fetches existing transcript
   - Shows courses from database
   - No need to re-upload

3. **Update for New Semester:**
   - Student clicks upload button again
   - Uploads new CSV with updated courses
   - Old transcript deleted
   - New transcript saved
   - New JSON replaces old JSON
   - Table updates automatically

## 🔗 Using JSON in Other Tabs

Other tabs (Course Flow, Graduation Timeline, etc.) can fetch the JSON:

```javascript
// In other React components:
const token = localStorage.getItem("access_token");
const response = await axios.get(
  "http://localhost:8000/api/transcript/json/",
  {
    headers: { Authorization: `Bearer ${token}` }
  }
);
const transcriptData = response.data;
// Use transcriptData.rows for courses
// Use transcriptData.meta for student info
```

Or in Django views/services:
```python
transcript = request.user.transcript
course_json = transcript.course_json
# Use course_json['rows'] for courses
# Use course_json['meta'] for student info
```

## 📝 Database Schema

### Transcript Model
- `user` - One-to-One with User
- `student_name` - From CSV
- `school` - From CSV
- `program_name` - From CSV
- `admitted_term` - From CSV
- `level_standing` - From CSV
- `nationality` - From CSV
- `filename` - Original CSV filename
- `uploaded_at` - First upload timestamp
- `updated_at` - Last update timestamp
- **`course_json`** - ✨ NEW: Automatically generated JSON

### CourseRecord Model
- `transcript` - Foreign Key to Transcript
- `course_code` - e.g., "CSCI 104"
- `course_title` - e.g., "Introduction to Computing"
- `credits` - e.g., 3.0
- `grade` - e.g., "A", "B+", "IP"
- `quality_points` - Calculated points
- `status` - completed, in_progress, failed, withdrawn
- `term` - e.g., "Fall 2023"
- `r_flag` - Repeat/retake flags

## 🎯 Next Steps

1. Run migrations (Step 1 above)
2. Restart servers
3. Test upload
4. If it fails, check debugging steps above
5. Share error messages for help

The system is now ready to:
- ✅ Save transcripts permanently
- ✅ Generate JSON automatically
- ✅ Update when new semester comes
- ✅ Provide data to other tabs
