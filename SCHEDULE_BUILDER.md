# Schedule Builder - API Integration Notes

## Current Status

The Schedule Builder feature is fully functional with the following components:

### ✅ Implemented Features

1. **Course Seat Availability Browser**
   - Search and filter courses by code, title, or instructor
   - View available seats, instructors, and time slots
   - Toggle to show/hide full sections

2. **Course Selection & Preferences**
   - Add courses to your schedule
   - Select preferred instructor for each course
   - Choose day patterns (Mon/Wed, Tue/Thu, etc.)
   - View matching sections based on preferences

3. **Conflict-Free Schedule Generation**
   - Generates all possible schedule combinations
   - Automatically detects and avoids time conflicts
   - Advanced backtracking algorithm from streamlit version
   - Shows detailed conflict analysis when no valid schedules exist

4. **Schedule Visualization**
   - Calendar view with visual time blocks
   - List view with course details
   - Export schedules to CSV or JSON
   - Navigate between multiple schedule options

### 🔧 Data Source Configuration

**Current Setup:** The app uses mock data as a fallback when the API is unavailable.

**API Endpoint Expected:** 
```
GET http://localhost:8000/api/flowchart/schedule/?term=2026SP
```

**Response Format:**
```json
[
  {
    "course_code": "ACCT 204",
    "section_number": "01",
    "course_title": "Financial Accounting",
    "credits": "3",
    "available_seats": "12",
    "registered": "23",
    "teacher": "Dr. John Smith",
    "day_time_raw": "Mon 9:00AM-10:15AM On G-204, Wed 9:00AM-10:15AM On G-204"
  }
]
```

### 📝 To Connect to Real AURAK Data

The backend needs to implement the schedule endpoint that:

1. **Fetches from AURAK's public schedule page** (as done in streamlit version):
   ```python
   # Example from streamlit_schedule_builder.py
   TERM_CONFIG = {
       "2026SP": {
           "name": "Spring 2026",
           "page_url": "https://eums.aurak.ac.ae/Public/Schedule?..."
       }
   }
   ```

2. **Parses the HTML table** using pandas:
   ```python
   import requests
   import pandas as pd
   
   resp = requests.get(page_url, timeout=30)
   tables = pd.read_html(resp.text)
   df = tables[0]
   ```

3. **Returns JSON response** matching the expected format

### 🎯 Algorithm Details

The schedule generation uses the same logic as the streamlit version:

- **Time Conflict Detection**: Parses day/time strings and checks for overlapping time slots
- **Backtracking Algorithm**: Generates all valid combinations recursively
- **Day Pattern Matching**: Extracts and matches day patterns (Mon/Wed, Tue/Thu, etc.)
- **Detailed Conflict Analysis**: When no schedules are found, shows which courses conflict and why

### 🚀 Testing

To test with real data:

1. Implement the backend endpoint at `/api/flowchart/schedule/`
2. Ensure it returns the correct JSON format
3. The frontend will automatically use it instead of mock data
4. Mock data will be used as fallback if API is unavailable

### 📂 Related Files

**Frontend:**
- `src/services/scheduleService.ts` - API client and schedule logic
- `src/contexts/ScheduleContext.tsx` - State management
- `src/pages/SeatAvailability.tsx` - Course browser and selection
- `src/pages/ScheduleResults.tsx` - Schedule visualization
- `src/data/mockData.ts` - Fallback mock data

**Backend (to be implemented):**
- `backend/flowchart/views.py` - Add schedule endpoint
- `backend/flowchart/urls.py` - Add URL route

**Reference:**
- `streamlit_schedule_builder.py` - Original implementation with AURAK scraping logic
