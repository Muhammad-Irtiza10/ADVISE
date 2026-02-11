# ADVISE Backend Setup

## Installation

1. Make sure you're in the project root with virtual environment activated:
```bash
cd "C:\Users\Win 10\OneDrive - American University of Ras Al Khaimah\Fall 2025\SDP\transcript-map"
.venv\Scripts\activate
```

2. Install backend dependencies (already done):
```bash
pip install -r backend/requirements.txt
```

## Database Setup

1. Create migrations:
```bash
python backend/manage.py makemigrations
python backend/manage.py migrate
```

2. Create a superuser (admin):
```bash
python backend/manage.py createsuperuser
```

3. Add some programs to the database:
```bash
python backend/manage.py shell
```
Then in the shell:
```python
from accounts.models import Program
Program.objects.create(code='CS', name='Computer Science')
Program.objects.create(code='CE', name='Computer Engineering')
Program.objects.create(code='SE', name='Software Engineering')
exit()
```

## Running the Server

```bash
python backend/manage.py runserver
```

The API will be available at `http://localhost:8000`

## API Endpoints

### Authentication
- `POST /api/auth/register/` - Register new user (sends OTP to email)
- `POST /api/auth/verify-otp/` - Verify OTP and activate account
- `POST /api/auth/login/` - Login (returns JWT tokens)
- `GET /api/auth/programs/` - Get list of programs for dropdown

### Request/Response Examples

**Register:**
```json
POST /api/auth/register/
{
  "email": "student@university.edu",
  "password": "SecurePass123!",
  "first_name": "John",
  "last_name": "Doe",
  "student_id": "2021-CS-123",
  "program": 1,  // Program ID
  "year_of_study": 2
}
```

**Verify OTP:**
```json
POST /api/auth/verify-otp/
{
  "email": "student@university.edu",
  "otp": "123456"
}
```

**Login:**
```json
POST /api/auth/login/
{
  "email": "student@university.edu",
  "password": "SecurePass123!"
}

Response:
{
  "refresh": "eyJ0eXAiOiJKV1QiLCJhbGc...",
  "access": "eyJ0eXAiOiJKV1QiLCJhbGc...",
  "user": {
    "id": 1,
    "email": "student@university.edu",
    "first_name": "John",
    "last_name": "Doe",
    "student_id": "2021-CS-123",
    "program": {
      "id": 1,
      "code": "CS",
      "name": "Computer Science"
    },
    "year_of_study": 2,
    "is_email_verified": true
  }
}
```

## Email Configuration

Currently using console backend (OTP will appear in terminal).

To use real email (Gmail):
1. Update `settings.py`:
```python
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST = 'smtp.gmail.com'
EMAIL_PORT = 587
EMAIL_USE_TLS = True
EMAIL_HOST_USER = 'your-email@gmail.com'
EMAIL_HOST_PASSWORD = 'your-app-password'  # Generate from Google Account settings
```

## Frontend Integration

Frontend is configured to call `http://localhost:8000/api/auth/` endpoints.
Make sure backend is running before testing the frontend.
