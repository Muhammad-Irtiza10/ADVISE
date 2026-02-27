# ADVISE - Academic Advising and Visualization System

A comprehensive academic advising platform with interactive course flowchart visualization powered by Streamlit.

## Quick Start for New Developers

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd ADVISE
```

### 2. Python Virtual Environment Setup
```bash
python -m venv .venv
```
Activate the environment:
- Windows: `.venv\Scripts\activate`
- Mac/Linux: `source .venv/bin/activate`

### 3. Install Backend Requirements
```bash
pip install -r backend/requirements.txt
```

### 4. Install Frontend Requirements
```bash
cd frontend
npm install
cd ..
```

### 5. Database Setup
```bash
python backend/manage.py makemigrations
python backend/manage.py migrate
```

### 6. (Optional) Create Superuser
```bash
python backend/manage.py createsuperuser
```

### 7. (Optional) Populate Initial Data
You can run these scripts to add default programs, terms, and advisors:

- Add programs:
   ```bash
   python backend/setup_programs.py
   ```
- Add terms:
   ```bash
   python backend/setup_terms.py
   ```
- Add advisors:
   ```bash
   python backend/setup_advisors.py
   ```

### 8. Run the Backend Server
```bash
python backend/manage.py runserver
```
The API will be available at http://localhost:8000

### 9. Run the Frontend
```bash
cd frontend
npm run dev
```
The frontend will be available at the port shown in your terminal (usually http://localhost:5173)

### 10. (Optional) Run the Streamlit Prototype
```bash
cd _streamlit_prototypes
pip install streamlit pandas openpyxl python-docx pyvis networkx
streamlit run app.py
# Or on Windows:
run_app.bat
```

---

## Modules

### Transcript Map (Current Module)
An interactive course flowchart analyzer that visualizes academic course progression and dependencies.

## Features

- 📊 **Interactive Course Flowchart**: Modern Cytoscape.js visualization with zoom and pan controls
- 🎯 **Spotlight Effect**: Highlights course dependencies when hovering or clicking
- 📋 **Course Status Tracking**: Visual indicators for completed, in-progress, failed, and pending courses
- 🔗 **Prerequisites & Corequisites**: Visual arrows showing course relationships
- 📅 **Semester Organization**: Courses organized by year and semester (including summer)
- 📁 **CSV Upload**: Easy transcript and status file upload
- 💾 **Export Functionality**: Save flowcharts as HTML files

## Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd ADVISE
```

2. Create a virtual environment:
```bash
python -m venv .venv
```

3. Activate the virtual environment:
   - Windows: `.venv\Scripts\activate`
   - Mac/Linux: `source .venv/bin/activate`

4. Install required packages:
```bash
pip install streamlit pandas openpyxl python-docx pyvis networkx
```

## Usage

1. Run the application:
```bash
streamlit run app.py
```
or use the batch file (Windows):
```bash
run_app.bat
```

2. Upload your transcript CSV file
3. (Optional) Upload course status file to see progress tracking
4. Interact with the flowchart:
   - **Hover** over courses to see details and connections
   - **Click** to lock the tooltip and spotlight
   - **CTRL+Click** to select multiple courses
   - **Zoom** controls available in the UI
   - **Legend** button to view status color guide

## File Structure

```
ADVISE/
├── app.py                      # Main Streamlit application
├── flowchart_template.html     # Cytoscape.js flowchart template
├── data/                       # Course data (prerequisites, statuses)
│   ├── PreCorequisites.json
│   ├── prereqs.json
│   └── statuses.json
├── lib/                        # Frontend libraries
│   ├── tom-select/
│   └── vis-9.1.2/
├── .gitignore                  # Git ignore file
├── run_app.bat                 # Windows batch file to run app
└── README.md                   # This file
```

## Configuration

### Adjusting Layout Parameters

In `app.py` (around line 1093-1098), you can modify:
- `YEAR_SPACING`: Vertical space between years (default: 400)
- `NODE_WIDTH`: Horizontal spacing between courses (default: 280)
- `SEMESTER_GAP`: Gap between semesters (default: 200)
- `LEFT_MARGIN`: Left edge margin (default: 110)

### Block and Text Sizes

In `flowchart_template.html` (around line 315-320):
- Course block width/height
- Font sizes
- Label positions

## Team Collaboration

When working with your team:
1. Create branches for new features
2. Don't commit personal CSV/JSON files (already in .gitignore)
3. Test locally before pushing
4. Review changes before merging to main

## Requirements

- Python 3.8+
- Streamlit
- Pandas
- NetworkX
- PyVis
- python-docx
- openpyxl

## License

[Add your license here]

## Contributors

[Add your team members here]
