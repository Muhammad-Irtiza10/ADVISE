# ADVISE – Database Population Guide

> **When to use this:** After you have already completed the initial environment setup
> (see `SETUP.md`). Run these steps once after a fresh `python manage.py migrate`
> so your local database has all the required seed data.

---

## Prerequisites

Before running any step below make sure:

- PostgreSQL is running and `advise_db` exists
- Your `.env` file is configured (copy from `backend/.env.example`)
- Your virtual environment is activated
- All migrations have been applied:

```powershell
cd backend
python manage.py migrate
```

---

## Required File — COURSE DESCRIPTIONS.docx

**Step 6 (prereqs/coreqs) needs this file.**

Place the file here — the exact path and filename matter:

```
transcript-map/
└── _streamlit_prototypes/
    └── data/
        └── COURSE DESCRIPTIONS.docx   ← must be here, exact name
```

Ask a teammate for this file if you don't have it. The script will print an error
and stop if the file is missing.

---

## Steps — Run in This Order

All commands are run from the `backend/` directory unless stated otherwise.

```powershell
cd backend
```

---

### Step 1 — Install Python dependencies

```powershell
pip install -r requirements.txt
```

Also install these packages that are not yet in `requirements.txt`:

```powershell
pip install python-docx drf-spectacular
```

---

### Step 2 — Apply all migrations

```powershell
python manage.py migrate
```

---

### Step 3 — Create a superuser (Django Admin access)

```powershell
python manage.py createsuperuser
```

Follow the prompts. You will use this account to log in at `http://localhost:8000/admin/`.

---

### Step 4 — Create academic programs (CS / CE / SE)

```powershell
python setup_programs.py
```

Creates the three `Program` records that students select during registration:
- Computer Science (CS)
- Computer Engineering (CE)
- Software Engineering (SE)

**Expected output:**
```
Created: Computer Science
Created: Computer Engineering
Created: Software Engineering
Programs setup complete!
```

---

### Step 5 — Create advisor accounts

```powershell
python setup_advisors.py
```

Creates `User` + `Advisor` profile records for all 8 AURAK advisors.
Default password for every advisor account: **`advisor123`**
(they can change it after first login).

**Expected output:**
```
✓ Created user account: salma.gargar@aurak.ac.ae
  → Created Advisor profile
...
Setup complete! 8 advisors created/updated.
```

---

### Step 6 — Load prerequisites & corequisites

> ⚠️ **Requires `COURSE DESCRIPTIONS.docx`** in `_streamlit_prototypes/data/` (see above).
>
> ⚠️ Run this **after** uploading schedule files (Step 8), otherwise the script
> will create placeholder course rows that schedule courses will later link against.
> If you run it before, just re-run it again after uploading schedules.

```powershell
# Run from backend/ directory
# Type "yes" when prompted
python load_all_prereqs_coreqs.py
```

This script:
1. Reads every course description from the DOCX
2. Keeps existing schedule courses intact
3. Deletes all old prerequisite/corequisite records
4. Re-creates `CoursePrerequisite` and `CourseCorequisite` for every course
   instance in the DB (one per schedule, so both CS and CE flowcharts get arrows)

**Expected final output:**
```
✅ COMPLETE!
   • CoursePrerequisite records: 490
   • CourseCorequisite records: 141
```

> **Note:** Every time you re-upload a schedule DOCX file you must re-run this
> script, because re-uploading deletes and recreates course rows (which cascade-
> deletes their prereq/coreq records).

---

### Step 7 — Seed degree requirements (CS and CE)

```powershell
python manage.py seed_degree_requirements
```

This populates the degree progress bars on the Dashboard and Graduation Timeline.
To update an already-seeded major:

```powershell
python manage.py seed_degree_requirements --major CS --update
python manage.py seed_degree_requirements --major CE --update
```

**Expected output:**
```
Created degree requirements for CS – Computer Science (127 cr)
Created degree requirements for CE – Computer Engineering (132 cr)
```

---

### Step 8 — Upload academic schedule files (DOCX)

These must be uploaded through the **Django Admin panel** or the **Manager Dashboard**.

#### Via Django Admin (`http://localhost:8000/admin/`)

1. Log in with your superuser account
2. Go to **Flowchart → Schedules → Add Schedule**
3. Fill in:
   - **Academic Year:** e.g. `2022-2023`
   - **Major:** CS or CE
   - **DOCX File:** upload the schedule DOCX
4. Click **Save** — Django auto-parses the file and creates all `Course` rows

Upload one schedule per major per academic year. Students are automatically
matched to the correct schedule based on their enrolment year and major.

> After uploading, re-run **Step 6** so the prereq/coreq arrows are restored.

---

### Step 9 — Populate term configurations

```powershell
python manage.py populate_terms
```

Or using the standalone script:

```powershell
python setup_terms.py
```

Creates `TermConfiguration` records (semester code, name, AURAK schedule URL,
active/inactive flag) used by the Seat Availability feature.

---

## Summary — Ordered Command List

```powershell
# 1. Install dependencies
pip install -r requirements.txt
pip install python-docx drf-spectacular

# 2. Migrate
python manage.py migrate

# 3. Superuser
python manage.py createsuperuser

# 4. Programs
python setup_programs.py

# 5. Advisors
python setup_advisors.py

# 6. Degree requirements
python manage.py seed_degree_requirements

# 7. Upload schedule DOCX files via Django Admin (manual step)
#    → http://localhost:8000/admin/  →  Flowchart → Schedules → Add

# 8. Prerequisites & corequisites  (needs COURSE DESCRIPTIONS.docx)
python load_all_prereqs_coreqs.py    # type "yes" when prompted

# 9. Terms
python manage.py populate_terms
```

---

## Script Reference Table

| Script / Command | What it populates | Must re-run if… |
|---|---|---|
| `python manage.py migrate` | DB schema (tables) | You pull new migration files |
| `python setup_programs.py` | CS / CE / SE programs | Never (idempotent) |
| `python setup_advisors.py` | 8 advisor accounts | Advisor list changes |
| `python manage.py seed_degree_requirements` | Degree requirement bars | Catalog credits change |
| Upload via Admin → Schedules | Course rows per major/year | New academic year or updated schedule |
| `python load_all_prereqs_coreqs.py` | Pre/corequisite arrows | After every schedule re-upload |
| `python manage.py populate_terms` | Term configs for seat availability | New semester added |

---

## Troubleshooting

### `ModuleNotFoundError: No module named 'docx'`
```powershell
pip install python-docx
```

### `ModuleNotFoundError: No module named 'drf_spectacular'`
```powershell
pip install drf-spectacular
```

### `❌ File not found: ..._streamlit_prototypes/data/COURSE DESCRIPTIONS.docx`
The DOCX file is missing. Place it at exactly:
```
transcript-map/_streamlit_prototypes/data/COURSE DESCRIPTIONS.docx
```

### Prereq arrows disappear after re-uploading a schedule
Re-run:
```powershell
python load_all_prereqs_coreqs.py
```

### Degree progress shows wrong numbers after catalog change
Re-run:
```powershell
python manage.py seed_degree_requirements --major CE --update
python manage.py seed_degree_requirements --major CS --update
```
