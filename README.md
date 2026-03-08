# ADVISE â€” Academic Advising & Visualization System

A full-stack academic advising platform built for **AURAK (American University of Ras Al Khaimah)**.  
ADVISE brings together course planning, transcript analysis, advisor booking, and institutional management under one modern web application.

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [User Roles](#user-roles)
- [Features](#features)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Environment & Configuration](#environment--configuration)
- [API Overview](#api-overview)
- [Django Admin](#django-admin)
- [Contributors](#contributors)

---

## Overview

ADVISE replaces disconnected spreadsheets and email chains with a centralised platform where:

- **Students** can visualise their course flowchart, track graduation progress, calculate GPA, book advisor appointments, and check seat availability.
- **Advisors** can manage appointment requests, log meeting notes, set leave, and monitor their schedule.
- **Managers** have a dedicated portal to oversee all advising operations, generate reports, manage public holidays, create advisor accounts, and upload course schedule files.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS + shadcn/ui |
| Charts | Recharts |
| Backend | Django 5 + Django REST Framework |
| Auth | JWT (SimpleJWT) |
| Database | SQLite (dev) â€” swappable to PostgreSQL |
| File parsing | python-docx, pandas |
| Email | Django SMTP |

---

## User Roles

| Role | Entry Point | Description |
|---|---|---|
| **Student** | `/` (Login page) | Self-registers, books appointments, manages academic journey |
| **Advisor** | `/` (Login page) | Created by Manager â€” manages appointments and student meetings |
| **Manager** | `/manager` | Separate login portal â€” full institutional oversight |

> **Note:** Advisor accounts can no longer be self-registered. They must be created by a Manager from the Manager Dashboard.

---

## Features

### Student Dashboard (`/dashboard/*`)

| Page | Route | Description |
|---|---|---|
| Profile | `/dashboard/profile` | View and edit personal info |
| Transcript | `/dashboard/transcript` | Upload CSV transcript â€” auto-parsed into course records |
| Course Flow | `/dashboard/course-flow` | Interactive prerequisite flowchart powered by Cytoscape.js |
| Graduation Timeline | `/dashboard/timeline` | Visual graduation progress tracker |
| GPA Calculator | `/dashboard/gpa-calculator` | Cumulative and semester GPA calculator |
| Seat Availability | `/dashboard/seat-availability` | Live course seat checker with watchlist & email alerts |
| Schedule Results | `/dashboard/schedule-results` | Browse available course sections |
| Advisor Booking | `/dashboard/appointments` | Book, reschedule, and cancel advisor appointments |
| Feedback | `/dashboard/feedback` | Rate and review completed appointments |
| AI Assistant | `/dashboard/assistant` | AI chat for academic queries |
| Tutor Services | `/dashboard/tutors` | Locate tutoring resources |

### Advisor Dashboard (`/dashboard/booking-management`)

- View and manage all appointment requests (approve / reject / cancel)
- Add meeting notes and upload meeting documents
- Set recurring weekly availability schedules
- Mark one-off busy slots
- Apply for leave (with substitute advisor)
- Book appointments directly on behalf of students

### Manager Portal (`/manager/dashboard`)

Six-tab dashboard at `/manager/dashboard`:

| Tab | What it shows |
|---|---|
| **Dashboard Overview** | Stats (sessions, completion rate), top performers chart, active leaves, feedback ratings |
| **Meeting Notes** | Filter and browse all meeting note records across all advisors |
| **Reports** | Overall summary report, semester comparison, per-student and per-advisor reports â€” all exportable as CSV |
| **Public Holidays** | Add / delete public holidays that block appointment slots globally |
| **Raw Data** | Full searchable appointments table with CSV export |
| **Manage** | â‘  Create advisor accounts directly &nbsp; â‘¡ Upload course schedule DOCX files |

---

## Project Structure

```
ADVISE/
â”œâ”€â”€ backend/                        # Django project
â”‚   â”œâ”€â”€ accounts/                   # Custom User model, auth (register/login/OTP), JWT
â”‚   â”œâ”€â”€ advising/                   # Advisor profiles, appointments, leaves, schedules
â”‚   â”‚   â”œâ”€â”€ views_manager.py        # All Manager API endpoints
â”‚   â”‚   â””â”€â”€ ...
â”‚   â”œâ”€â”€ flowchart/                  # Schedule DOCX parsing, Course/Prereq/Coreq models
â”‚   â”œâ”€â”€ transcript/                 # Transcript CSV parsing & storage
â”‚   â”œâ”€â”€ graduation/                 # Degree requirements & graduation progress
â”‚   â”œâ”€â”€ gpa_calculator/             # GPA calculation logic
â”‚   â”œâ”€â”€ schedule/                   # Term configurations, seat watchlist, seat snapshots
â”‚   â”œâ”€â”€ feedback/                   # Appointment feedback/rating system
â”‚   â”œâ”€â”€ advise_project/             # Django settings, root URL config
â”‚   â”œâ”€â”€ manage.py
â”‚   â””â”€â”€ requirements.txt
â”‚
â”œâ”€â”€ frontend/                       # React + Vite app
â”‚   â””â”€â”€ src/
â”‚       â”œâ”€â”€ pages/
â”‚       â”‚   â”œâ”€â”€ Login.tsx           # Student/Advisor login
â”‚       â”‚   â”œâ”€â”€ ManagerLogin.tsx    # Separate Manager login (/manager)
â”‚       â”‚   â”œâ”€â”€ manager/
â”‚       â”‚   â”‚   â””â”€â”€ ManagerDashboard.tsx   # 6-tab Manager dashboard
â”‚       â”‚   â””â”€â”€ dashboard/          # All student-facing pages
â”‚       â”œâ”€â”€ components/
â”‚       â”‚   â”œâ”€â”€ layout/
â”‚       â”‚   â”‚   â”œâ”€â”€ DashboardLayout.tsx    # Student/Advisor sidebar layout
â”‚       â”‚   â”‚   â””â”€â”€ ManagerLayout.tsx      # Manager top-nav layout
â”‚       â”‚   â””â”€â”€ RegisterModal.tsx          # Student-only self-registration modal
â”‚       â””â”€â”€ App.tsx                 # Route definitions
â”‚
â”œâ”€â”€ _streamlit_prototypes/          # Early Streamlit prototypes (reference only)
â”œâ”€â”€ .venv/                          # Python virtual environment
â””â”€â”€ README.md
```

---

## Quick Start

### Prerequisites

- Python 3.10+
- Node.js 18+
- Git

---

### 1. Clone the repository

```bash
git clone https://github.com/Muhammad-Irtiza10/ADVISE.git
cd ADVISE
```

### 2. Python virtual environment

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Mac/Linux
source .venv/bin/activate
```

### 3. Install backend dependencies

```bash
pip install -r backend/requirements.txt
```

> If `python-docx` is not in `requirements.txt`, also run:
> ```bash
> pip install python-docx
> ```

### 4. Database setup

```bash
cd backend
python manage.py makemigrations
python manage.py migrate
```

### 5. Create a superuser (Django Admin access)

```bash
python manage.py createsuperuser
```

### 6. (Optional) Seed initial data

```bash
# Add degree programs (CS, CE, SE)
python setup_programs.py

# Seed CS degree requirements
python manage.py seed_degree_requirements --major CS
```

### 7. Run the backend

```bash
python manage.py runserver
```

API available at: `http://localhost:8000`  
Django Admin at: `http://localhost:8000/admin`

### 8. Install and run the frontend

```bash
cd ../frontend
npm install
npm run dev
```

Frontend available at: `http://localhost:8080` (or as shown in terminal)

---

## Environment & Configuration

The backend uses standard Django settings in `backend/advise_project/settings.py`.  
For email (OTP verification, seat alerts), configure your SMTP credentials there:

```python
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST = 'smtp.gmail.com'
EMAIL_PORT = 587
EMAIL_USE_TLS = True
EMAIL_HOST_USER = 'your@email.com'
EMAIL_HOST_PASSWORD = 'your-app-password'
```

CORS is configured to allow `http://localhost:8080` by default. Add your production domain to `CORS_ALLOWED_ORIGINS` when deploying.

---

## API Overview

All API endpoints are prefixed with `/api/`.

| Prefix | Description |
|---|---|
| `/api/auth/` | Register, login, OTP verify, token refresh |
| `/api/advising/` | Appointments, advisor schedules, leaves, public holidays |
| `/api/advising/manager/` | Manager-only endpoints (overview, reports, create advisor, upload schedule) |
| `/api/flowchart/` | Course flowchart data, prerequisites, schedule DOCX |
| `/api/transcript/` | Transcript upload & parsing |
| `/api/graduation/` | Degree progress & graduation timeline |
| `/api/gpa/` | GPA calculation |
| `/api/schedule/` | Term config, seat availability, watchlist |
| `/api/feedback/` | Appointment feedback |

All protected endpoints require a `Bearer <access_token>` header (JWT).

---

## Django Admin

The Django Admin at `/admin` has a fully customised User management interface:

- **User Type** dropdown shown first when adding/editing a user (Student / Advisor / Manager)
- **Dynamic fields**: selecting a type shows only the relevant fields (student ID & program for students, advisor profile fields for advisors, etc.)
- **Auto-setup on save**:
  - Saving as **Advisor** â†’ automatically creates the linked `Advisor` profile and sets `is_advisor = True`
  - Saving as **Manager** â†’ automatically sets `is_email_verified = True` and `is_active = True`
- **Color-coded type badge** in the user list (blue = Student, green = Advisor, red = Manager)

---

## Contributors

| Name | Role |
|---|---|
| Muhammad Irtiza | Full-stack Developer / Project Lead |
| *(add team members)* | |

---

## License

This project was developed as part of the Senior Design Project (SDP) at the American University of Ras Al Khaimah (AURAK). All rights reserved.
