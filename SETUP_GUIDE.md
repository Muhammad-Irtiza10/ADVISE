# Quick Setup & Run Guide

## Prerequisites
- Python 3.7 or higher installed
- Virtual environment created

## First Time Setup

### 1. Create Virtual Environment (if not exists)
```bash
python -m venv .venv
```

### 2. Activate Virtual Environment

**Windows PowerShell:**
```powershell
.\.venv\Scripts\Activate.ps1
```

**Windows Command Prompt:**
```cmd
.venv\Scripts\activate.bat
```

**If you get execution policy error in PowerShell:**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### 3. Install Dependencies
```bash
pip install streamlit pandas python-docx networkx pyvis
```

---

## Running the App

### Option 1: Using Batch File (Windows - Easiest)
Simply double-click: `run_app.bat`

### Option 2: Manual (All Systems)

1. **Activate Environment:**
   ```bash
   # Windows
   .\.venv\Scripts\activate
   
   # Mac/Linux
   source .venv/bin/activate
   ```

2. **Run Streamlit:**
   ```bash
   streamlit run app.py
   ```

3. **Open Browser:**
   - App will auto-open at http://localhost:8501
   - If not, manually navigate to that URL

---

## Using the App

### Step 1: Load Schedule
1. Choose "Upload" or "Local path"
2. Default: `data/schedule.docx`
3. Click "Browse" to upload different file

### Step 2: Load Data Files
The app will automatically load:
- **Statuses**: `data/statuses.json` (your colleague's output)
- **Prerequisites**: `data/prereqs.json` 
- **Descriptions**: `data/course_descriptions.docx`

You can change these paths in the input boxes.

### Step 3: Add Electives (Optional)
Scroll to "📚 Add Elective Courses" section:

1. **For Each Elective:**
   - Enter Course Code (e.g., CSCI 450)
   - Enter Course Title
   - Set Credits (default 3.0)
   - Choose Status (pending/in_progress/completed)
   - If completed, enter Grade
   - Click "Add [Elective Name]"

2. **Available Slots:**
   - Technical Elective I
   - Technical Elective II
   - Free Elective I
   - Free Elective II

### Step 4: View Results
1. **Parsed Courses Table**: See all courses with statuses
2. **Interactive Flowchart**: 
   - Hover over nodes to see connections
   - Click to select (shows connected courses)
   - Ctrl+Click to multi-select
   - Scroll to zoom
   - Drag to pan

### Step 5: Download Data
Click "Download parsed courses JSON" to get complete course data including electives.

---

## Troubleshooting

### Issue: NaN Error in JSON
**Error:** `JSON parse error: NaN`

**Solution:** Run this command to fix:
```bash
python -c "import json; data = open('data/statuses.json').read().replace('NaN', 'null'); open('data/statuses.json', 'w').write(json.dumps(json.loads(data), indent=2))"
```

### Issue: Streamlit Not Found
**Error:** `streamlit: command not found`

**Solution:** Make sure virtual environment is activated and streamlit is installed:
```bash
.\.venv\Scripts\activate  # Windows
pip install streamlit
```

### Issue: Course Not Showing as Completed
**Example:** Took ARAB 101 but schedule shows ARAB 110

**Solution:** Check `COURSE_ALTERNATIVES` in app.py. Add entry if needed:
```python
COURSE_ALTERNATIVES = {
    "ARAB 101": "ARAB 110",
    # Add your course here
}
```

### Issue: Virtual Environment Not Working
**Error:** Execution policy error (Windows)

**Solution:** Run PowerShell as Administrator:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

---

## File Structure

```
transcript-map/
├── app.py                          # Main application
├── run_app.bat                     # Windows runner script
├── test_status_parsing.py          # Test script
├── UPDATES_Nov17.md               # Update documentation
├── STATUS_INTEGRATION.md          # Status handling docs
├── data/
│   ├── schedule.docx              # Course schedule
│   ├── statuses.json              # Student transcript (from colleague)
│   ├── prereqs.json               # Prerequisites mapping
│   ├── course_descriptions.docx   # Course descriptions
│   └── PreCorequisites.json       # Alternative format
└── .venv/                         # Virtual environment (created by you)
```

---

## Testing

### Test Status Parsing
```bash
python test_status_parsing.py
```

Expected output:
```
Testing status parsing from data/statuses.json
============================================================
JSON Structure:
  - Has 'meta' key: True
  - Has 'rows' key: True
  - Number of courses: 48

Parsed 47 courses
============================================================

Status Summary:
  - Completed: 37 courses
  - In Progress: 10 courses
  - Pending: 0 courses
  - Failed: 0 courses
```

---

## Common Commands

### Activate Environment
```bash
.\.venv\Scripts\activate
```

### Run App
```bash
streamlit run app.py
```

### Run Tests
```bash
python test_status_parsing.py
```

### Fix NaN in JSON
```bash
python -c "import json; data = open('data/statuses.json').read().replace('NaN', 'null'); open('data/statuses.json', 'w').write(json.dumps(json.loads(data), indent=2))"
```

### Install Dependencies
```bash
pip install streamlit pandas python-docx networkx pyvis
```

---

## Support

For issues:
1. Check UPDATES_Nov17.md for recent changes
2. Check STATUS_INTEGRATION.md for status handling
3. Run test_status_parsing.py to verify data format
4. Check browser console for JavaScript errors

---

## Quick Start (TL;DR)

```bash
# First time only
python -m venv .venv
.\.venv\Scripts\activate
pip install streamlit pandas python-docx networkx pyvis

# Every time you run
.\.venv\Scripts\activate
streamlit run app.py
```

Or just double-click: **run_app.bat**
