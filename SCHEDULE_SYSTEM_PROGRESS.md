# Course Flow Chart - Progress Update

## ✅ COMPLETED (Tasks 1-6)

### 1. **Fixed CourseFlow Design** - Matches HTML Template ✓
- **All course nodes now have same background color**: `#2c3e50` (dark blue-gray)
- **Only borders change based on status**:
  - ✅ **Completed**: 4px solid green (#10b981)
  - 🟡 **In Progress**: 4px solid yellow/gold (#ffd700)
  - ❌ **Failed**: 4px solid red (#ef4444)
  - ⚪ **Not Taken**: 2px solid gray (#495057)
- Text color: White on all nodes

### 2. **Restored Interactive Features** ✓
- **Tooltip on hover/click**: Shows course code, title, credits, status, prerequisites, corequisites
  - Hover: Shows tooltip temporarily
  - Click: Locks tooltip until you click background
  - Tooltip auto-positions to avoid edge overflow
- **Spotlight effect**: When you hover/click a course:
  - Selected course and connected courses stay bright
  - All other courses dim to 30% opacity
  - Connected edges highlight
- **Arrow visibility**:
  - All arrows hidden by default
  - On hover/click: Show only arrows connected to selected course
  - Solid gray arrows: Prerequisites
  - Dashed orange arrows: Corequisites

### 3. **Database Models Created** ✓

#### **Schedule Model** (`backend/flowchart/models.py`)
```python
class Schedule(models.Model):
    academic_year = "2021-2022"  # Fall 2021 + Spring 2022
    major = "CS" or "CE"
    docx_file = FileField  # Uploaded schedule DOCX
```

#### **User Model Updates** (`backend/accounts/models.py`)
```python
class User(AbstractUser):
    # NEW FIELDS:
    year_joined = 2021  # Year student joined
    semester_joined = "Fall" or "Spring"
    
    # METHOD:
    def get_academic_year():
        # Returns "2021-2022" for Fall 2021
        # Returns "2021-2022" for Spring 2022
```

### 4. **Media File Upload Configuration** ✓
- Added `MEDIA_ROOT` and `MEDIA_URL` to settings
- Configured admin to allow schedule file uploads
- URL routing for media files in development

### 5. **Migrations Created** ✅
- `flowchart/migrations/0002_schedule.py` - Schedule model
- `accounts/migrations/0003_user_semester_joined_user_year_joined.py` - User fields

---

## 🔄 IN PROGRESS / NEXT STEPS

### Next Phase: Schedule File Management System

#### 7. **Parse Schedule DOCX for Course Positioning**
**What needs to be done:**
- Create a management command similar to `load_course_descriptions.py`
- Read schedule DOCX file tables (like in app.py)
- Extract year/semester position for each course:
  ```python
  # Example: "First Year, First Semester" → Y1, S1
  CSCI 112 → year="Y1", semester="S1"
  CSCI 211 → year="Y2", semester="S1"
  ```
- Update Course model records with correct positioning
- Command: `python manage.py load_schedule <schedule_id>`

**Reference:**
- See `app.py` lines 245-296: `header_to_year_sem()` function
- See `app.py` lines 303-418: `read_docx_tables()` function

---

#### 8. **Create Admin Dashboard (Manager Interface)**
**What needs to be done:**
- Create a staff/manager user role (use `is_staff=True` flag)
- Build admin views for schedule management:
  - List all schedules
  - Upload new schedule file
  - Delete/edit schedules
- Use Django Admin or create custom API endpoints

**Option 1: Use Django Admin** (Easier)
- Already set up in `flowchart/admin.py`
- Managers can log in at `/admin/`
- Upload schedules directly through Django admin interface

**Option 2: Custom Manager Dashboard** (More work)
- Create  separate React page: `/manager` (frontend)
- API endpoints:
  - `POST /api/manage/schedules/` - Upload schedule
  - `GET /api/manage/schedules/` - List all schedules
  - `DELETE /api/manage/schedules/<id>/` - Delete schedule
- Requires authentication check: `user.is_staff == True`

**RECOMMENDATION**: Start with **Option 1** (Django Admin) for quick MVP testing.

---

#### 9. **Update Registration Form**
**Frontend changes needed:**

File: `frontend/src/pages/Register.tsx`

Add two new fields:
```tsx
// Add after program selection:
<div>
  <Label>Year Joined</Label>
  <Input
    type="number"
    placeholder="e.g., 2021"
    min="2015"
    max={new Date().getFullYear()}
    value={yearJoined}
    onChange={(e) => setYearJoined(e.target.value)}
  />
</div>

<div>
  <Label>Semester Joined</Label>
  <Select value={semesterJoined} onValueChange={setSemesterJoined}>
    <SelectTrigger>
      <SelectValue placeholder="Select semester" />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="Fall">Fall</SelectItem>
      <SelectItem value="Spring">Spring</SelectItem>
    </SelectContent>
  </Select>
</div>
```

**Backend API update:**

File: `backend/accounts/views.py` (register view)

Add fields to registration:
```python
year_joined = request.data.get('year_joined')
semester_joined = request.data.get('semester_joined')

user = User.objects.create_user(
    # ... existing fields ...
    year_joined=year_joined,
    semester_joined=semester_joined
)
```

---

#### 10. **Link User to Correct Schedule**
**Update flowchart API** (`backend/flowchart/views.py`):

```python
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_flowchart_data(request):
    user = request.user
    
    # Get user's academic year
    academic_year = user.get_academic_year()  # e.g., "2021-2022"
    major_code = user.program.code  # e.g., "CS" or "CE"
    
    # Get the correct schedule
    try:
        schedule = Schedule.objects.get(
            academic_year=academic_year,
            major=major_code
        )
        
        # Parse schedule DOCX to get course positions
        courses_with_positions = parse_schedule_docx(schedule.docx_file.path)
        
        # Merge with prerequisites and transcript data
        # ...
    except Schedule.DoesNotExist:
        return Response({'error': 'No schedule found for your academic year'})
```

---

#### 11-12. **Testing with Real Schedule File**

**Steps to test:**
1. Add one schedule file via Django Admin:
   - Go to `http://localhost:8000/admin/`
   - Navigate to "Schedules"
   - Click "Add Schedule"
   - Fill in:
     - Academic Year: "2021-2022"
     - Major: "Computer Science"
     - Upload schedule DOCX file from `_streamlit_prototypes/data/`
   - Save

2. Create/update a test user:
   - Year Joined: 2021
   - Semester Joined: Fall
   - Program: Computer Science

3. Login as that user and navigate to Course Flow
4. Verify:
   - Correct courses show up
   - Positioned in correct year/semester
   - Prerequisites arrows work
   - Tooltip shows details
   - Spotlight effect works

---

## 📂 File Locations

### Backend Files Modified/Created
- ✅ `backend/flowchart/models.py` - Added Schedule model
- ✅ `backend/flowchart/admin.py` - Added ScheduleAdmin
- ✅ `backend/accounts/models.py` - Added year_joined, semester_joined, get_academic_year()
- ✅ `backend/advise_project/settings.py` - Added MEDIA settings
- ✅ `backend/advise_project/urls.py` - Added media URL routing
- ⏳ `backend/flowchart/views.py` - NEEDS UPDATE for schedule linking
- ⏳ `backend/flowchart/management/commands/load_schedule.py` - TODO: Create

### Frontend Files Modified
- ✅ `frontend/src/pages/CourseFlow.tsx` - Complete redesign with Cytoscape
- ⏳ `frontend/src/pages/Register.tsx` - TODO: Add year/semester fields

### Data Files Available
- `_streamlit_prototypes/data/schedule.docx` - CS schedule (can use for testing)
- `_streamlit_prototypes/data/schedule_CE.docx` - CE schedule
- `_streamlit_prototypes/data/COURSE DESCRIPTIONS.docx` - Already loaded ✓

---

## 🎯 Immediate Next Steps (For You to Decide)

### Quick MVP Approach:
1. **Run migrations**: `python manage.py migrate`
2. **Create superuser** (if not done): `python manage.py createsuperuser`
3. **Go to Django Admin**: `http://localhost:8000/admin/`
4. **Upload one schedule file manually**:
   - Academic Year: "2021-2022"
   - Major: CS
   - File: `_streamlit_prototypes/data/schedule.docx`
5. **Test current flowchart** with existing data (no positioning yet)
6. **Then implement** schedule parsing for positioning

### OR Full Implementation Approach:
1. First build the schedule parsing command
2. Then build the manager dashboard
3. Then update registration form
4. Then link everything together and test

**Which approach would you like to take?** I recommend the **Quick MVP Approach** first to verify the flowchart design is working correctly, then we can add the schedule positioning and admin dashboard.

---

## 📊 Current Flowchart Status

**What works NOW:**
- ✅ Interactive graph with Cytoscape.js
- ✅ Correct design (gray nodes, colored borders)
- ✅ Tooltip with course details
- ✅ Spotlight effect
- ✅ Prerequisite/corequisite arrows
- ✅ Zoom and pan controls
- ✅ Legend

**What's missing:**
- ⏳ Course positioning from schedule file (all courses currently at same position)
- ⏳ Year/semester visual grouping
- ⏳ Manager dashboard for file uploads
- ⏳ Registration form fields

**Testing URL:**
- Frontend: `http://localhost:8081` (currently running)
- Backend: `http://localhost:8000` (need to restart if stopped)
- Flowchart: Navigate to "Course Flow" after login

---

Let me know which direction you'd like to go, and I'll help implement it!
