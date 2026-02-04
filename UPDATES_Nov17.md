# System Updates - November 17, 2025

## Issues Fixed

### 1. ✅ NaN Values in statuses.json
**Problem**: JSON format doesn't support NaN values - causing parsing errors.

**Solution**: Converted all `NaN` values to `null` in the statuses.json file.

**Files Modified**:
- `data/statuses.json` - All NaN converted to null

**Test**: Run `python test_status_parsing.py` to verify parsing works correctly.

---

### 2. ✅ ARAB 101 Not Showing as Completed
**Problem**: Student took ARAB 101 but schedule has ARAB 110 (alternative courses).

**Solution**: Added `COURSE_ALTERNATIVES` mapping system to handle course equivalents.

**How It Works**:
```python
COURSE_ALTERNATIVES = {
    "ARAB 101": "ARAB 110",  # ARAB 101 accepted instead of ARAB 110
}
```

When merging statuses:
1. First checks for direct course code match
2. If no match, checks if an alternative was taken
3. Updates status and adds note "(taken as ARAB 101)" to the title

**Files Modified**:
- `app.py` - Added COURSE_ALTERNATIVES dict and updated `merge_status()` function

**To Add More Alternatives**: Simply add entries to the COURSE_ALTERNATIVES dictionary.

---

### 3. ✅ Electives Input System
**Problem**: Need to add Technical and Free Electives that aren't in the schedule.

**Solution**: Added interactive elective input section with 4 columns.

**Features**:
- 4 elective slots:
  - Technical Elective I
  - Technical Elective II
  - Free Elective I
  - Free Elective II

- Each elective has input fields for:
  - Course Code (e.g., CSCI 999)
  - Course Title (e.g., Advanced Topics)
  - Credits (0-6, default 3.0)
  - Status (pending/in_progress/completed)
  - Grade (only shown if status is completed)

- Add button for each elective
- Automatically updates the course list
- Replaces placeholder nodes in the flowchart
- Included in JSON download

**Files Modified**:
- `app.py` - Added electives section after status merging

**How to Use**:
1. Open the app
2. Scroll to "📚 Add Elective Courses" section
3. Fill in the fields for each elective
4. Click "Add [Elective Name]" button
5. Elective appears in the table and flowchart
6. Download includes the electives

---

## Updated Workflow

```
1. Load schedule.docx
   ↓
2. Load statuses.json (from colleague's system)
   ↓
3. Merge statuses with alternative course handling
   ↓
4. Add elective courses via UI
   ↓
5. View flowchart with all courses
   ↓
6. Download complete JSON (includes electives)
```

---

## Status Color Guide

- 🟢 **Green** (#10b981): Completed
- 🟡 **Yellow** (#ffd700): In Progress  
- 🔴 **Red** (#ef4444): Failed
- ⚪ **Gray** (year colors): Pending

---

## Data Flow

### Input Files:
1. **schedule.docx** - Course schedule with years/semesters
2. **statuses.json** - Student transcript with course statuses
3. **prereqs.json** - Prerequisites and corequisites

### Processing:
1. Parse schedule → courses list
2. Load statuses → status mapping
3. Merge with alternative handling → updated courses
4. Add electives via UI → augmented courses
5. Build graph with prerequisites → visualization

### Output:
1. **Interactive Flowchart** - Visual course map with:
   - Color-coded statuses
   - Prerequisite arrows
   - Corequisite connections
   - Multi-select support (Ctrl+click)
   - Hover to preview connections
   
2. **courses_parsed.json** - Complete course data including:
   - All scheduled courses
   - Status information
   - Alternative courses taken
   - User-added electives

---

## Important Notes

### NaN Handling
- Colleague's system outputs NaN for in_progress courses
- Must be converted to `null` for valid JSON
- Use: `data.replace('NaN', 'null')` before parsing

### Course Alternatives
- Add to COURSE_ALTERNATIVES dict in app.py
- Format: `"ACTUAL_TAKEN": "IN_SCHEDULE"`
- Automatically handled during status merging
- Shows note in course title

### Electives
- Maximum 4 electives (2 technical, 2 free)
- Each can be added/updated independently
- Stored with special markers:
  - year: "Elective"
  - semester: "[Elective Type]"
- Fully integrated with flowchart and downloads

---

## Testing

### 1. Test Status Parsing
```bash
python test_status_parsing.py
```
Expected output:
- 37 completed courses
- 10 in_progress courses
- No errors parsing NaN values

### 2. Test App (requires Streamlit environment)
```bash
# Activate your virtual environment first
streamlit run app.py
```

### 3. Test Course Alternatives
- Load schedule with ARAB 110
- Load statuses with ARAB 101 completed
- Verify ARAB 110 shows as completed with note

### 4. Test Electives
- Add a technical elective
- Verify it appears in table
- Verify it shows in flowchart
- Download JSON and check it's included

---

## Files Changed

1. **app.py** (3 major updates):
   - Updated `statuses_from_json()` - handles "rows" structure
   - Added `COURSE_ALTERNATIVES` and updated `merge_status()`
   - Added electives input section (4 columns)

2. **data/statuses.json**:
   - Converted NaN to null

3. **test_status_parsing.py**:
   - Updated to test new JSON structure

4. **STATUS_INTEGRATION.md**:
   - Documentation of status handling

---

## Next Steps / Future Enhancements

1. **More Course Alternatives**: Add more to COURSE_ALTERNATIVES as needed
2. **Validation**: Add grade validation for completed electives
3. **Persistence**: Save electives to session state or file
4. **Bulk Import**: Allow importing electives from CSV/JSON
5. **Prerequisites for Electives**: Support adding prereqs for user-added courses

---

## Quick Reference

### Adding a Course Alternative
```python
# In app.py, update COURSE_ALTERNATIVES:
COURSE_ALTERNATIVES = {
    "ARAB 101": "ARAB 110",
    "CSCI 114": "CSCI 112",  # Add more like this
}
```

### Checking Elective in Downloaded JSON
```json
{
  "code": "CSCI 999",
  "title": "Advanced Topics",
  "credits": 3.0,
  "status": "completed",
  "year": "Elective",
  "semester": "Technical Elective I",
  "grade": "A"
}
```
