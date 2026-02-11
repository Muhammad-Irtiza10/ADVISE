# ADVISE - Setup Instructions

## Prerequisites

1. **Python 3.10+** installed
2. **Node.js 18+** installed
3. **PostgreSQL** installed and running

---

## PostgreSQL Database Setup

### Install PostgreSQL (if not installed)
Download from: https://www.postgresql.org/download/windows/

### Create Database

1. Open **pgAdmin** or use **psql** command line:

```bash
# Using psql
psql -U postgres
```

2. Create the database:
```sql
CREATE DATABASE advise_db;
```

3. Create a user (optional, or use postgres user):
```sql
CREATE USER advise_user WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE advise_db TO advise_user;
```

4. Exit psql:
```sql
\q
```

### Update Django Settings

Edit `backend/advise_project/settings.py`:
```python
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'advise_db',
        'USER': 'postgres',  # or 'advise_user'
        'PASSWORD': 'your_password',  # ← CHANGE THIS!
        'HOST': 'localhost',
        'PORT': '5432',
    }
}
```

---

## Backend Setup

1. **Activate virtual environment:**
```powershell
.venv\Scripts\activate
```

2. **Install dependencies:**
```powershell
pip install -r backend\requirements.txt
```

3. **Run migrations:**
```powershell
cd backend
python manage.py makemigrations
python manage.py migrate
```

4. **Create initial programs:**
```powershell
python setup_programs.py
```

5. **Create superuser (admin):**
```powershell
python manage.py createsuperuser
```

6. **Run backend server:**
```powershell
python manage.py runserver
```

Backend will run at: **http://localhost:8000**

---

## Frontend Setup

1. **Install dependencies:**
```powershell
cd frontend
npm install
```

2. **Run development server:**
```powershell
npm run dev
```

Frontend will run at: **http://localhost:5173**

---

## Testing Login & Registration

### 1. Start Both Servers

**Terminal 1 - Backend:**
```powershell
cd backend
python manage.py runserver
```

**Terminal 2 - Frontend:**
```powershell
cd frontend
npm run dev
```

### 2. Test Registration Flow

1. Open browser: http://localhost:5173
2. Click "Register here" on login page
3. Fill in the form:
   - First Name, Last Name
   - Email (university email)
   - Student ID
   - Password (8+ characters)
   - Select Program (dropdown)
   - Select Year of Study
4. Click "Send Verification Code"
5. **Check terminal running backend** - OTP will be displayed there (console backend)
6. Enter the 6-digit OTP
7. Click "Verify & Complete Registration"
8. Success! Now you can login

### 3. Test Login

1. Enter your registered email and password
2. Click "Sign In"
3. You should be redirected to dashboard with JWT token

---

## API Endpoints

- **Register:** `POST http://localhost:8000/api/auth/register/`
- **Verify OTP:** `POST http://localhost:8000/api/auth/verify-otp/`
- **Login:** `POST http://localhost:8000/api/auth/login/`
- **Get Programs:** `GET http://localhost:8000/api/auth/programs/`
- **Admin Panel:** http://localhost:8000/admin/

---

## Troubleshooting

### Database Connection Error
- Make sure PostgreSQL is running
- Check username/password in settings.py
- Verify database exists: `psql -U postgres -c "\l"`

### Migration Errors
```powershell
# Delete migrations and database, start fresh
python manage.py migrate --fake accounts zero
python manage.py makemigrations accounts
python manage.py migrate
```

### OTP Not Showing
- Check terminal running `python manage.py runserver`
- OTP appears in console (not email yet)
- For production, configure real email in settings.py

### Frontend Can't Connect to Backend
- Ensure backend is running on port 8000
- Check CORS settings in backend/advise_project/settings.py
- Frontend is configured for http://localhost:8000

---

## Production Email Setup (Later)

To send real emails instead of console:

1. Update `backend/advise_project/settings.py`:
```python
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST = 'smtp.gmail.com'
EMAIL_PORT = 587
EMAIL_USE_TLS = True
EMAIL_HOST_USER = 'your-email@gmail.com'
EMAIL_HOST_PASSWORD = 'your-app-password'  # Generate from Google Account
DEFAULT_FROM_EMAIL = 'noreply@advise.edu'
```

2. For Gmail, enable 2FA and create App Password:
   - Google Account → Security → 2-Step Verification → App passwords

---

## Git Workflow

### Initial Commit (Clean Structure)
```bash
git add .
git commit -m "feat: Complete auth system with PostgreSQL"
git push origin main
```

### Team Collaboration
```bash
# Pull latest changes
git pull origin main

# Create feature branch
git checkout -b feature/your-feature

# Make changes, then
git add .
git commit -m "feat: your feature description"
git push origin feature/your-feature
```

---

## Next Steps

- [ ] Set up PostgreSQL database
- [ ] Run migrations
- [ ] Test registration with OTP
- [ ] Test login with JWT
- [ ] Add teammates to GitHub repo
- [ ] Start integrating Streamlit logic into new structure
