# Email Configuration Guide for ADVISE

## Overview
The ADVISE system uses email to send OTP verification codes during registration and other notifications to students. This guide explains how to configure email settings.

## Current Setup
- **OTP in Terminal**: Currently, OTPs are displayed in the terminal because we're using the console email backend for development.
- **Production Setup**: For real email sending, you need to configure SMTP settings.

## Email Provider Options

### Option 1: Gmail (Recommended for Testing)
1. **Create/Use a Gmail account** (preferably your no-reply email)
2. **Enable 2-Factor Authentication** on your Gmail account
3. **Generate an App Password**:
   - Go to Google Account → Security → 2-Step Verification
   - Scroll to "App passwords" at the bottom
   - Select "Mail" and your device
   - Copy the 16-character password generated
4. **Update .env file** (see below)

### Option 2: Other SMTP Providers
You can use:
- **Outlook/Office365**: `smtp.office365.com` (Port 587)
- **Yahoo**: `smtp.mail.yahoo.com` (Port 587)
- **Custom SMTP**: Your organization's email server

## Configuration Steps

### 1. Create .env file
In the `backend/` directory, create a `.env` file (copy from `.env.example`):

\`\`\`bash
cp .env.example .env
\`\`\`

### 2. Edit .env file
Open `backend/.env` and update the email settings:

\`\`\`env
# Email Configuration
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your-noreply@gmail.com
EMAIL_HOST_PASSWORD=your-16-char-app-password
DEFAULT_FROM_EMAIL=ADVISE <your-noreply@gmail.com>
\`\`\`

**Replace**:
- `your-noreply@gmail.com` with your actual no-reply email
- `your-16-char-app-password` with the app password from step 3 above

### 3. Test Email Configuration
After updating the .env file, restart the Django server:

\`\`\`bash
# Stop the server (Ctrl+C)
# Restart it
python manage.py runserver
\`\`\`

Then try registering a new user. The OTP should now be sent to the email instead of appearing in the terminal.

## For Development/Testing Only
If you want to continue seeing OTPs in the terminal (for testing without real emails):

\`\`\`env
EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
\`\`\`

This will print emails to the console instead of sending them.

## Security Notes
- ✅ Never commit `.env` file to Git (already in `.gitignore`)
- ✅ Never share app passwords publicly
- ✅ Use app-specific passwords, not your main email password
- ✅ For production, consider using dedicated email services (SendGrid, AWS SES, etc.)

## Common Email Uses in ADVISE
1. **OTP Verification** - During user registration
2. **Password Reset** - Forgot password functionality
3. **Notifications** - Course deadlines, tutor bookings, etc.
4. **Student Alerts** - System-wide announcements

## Troubleshooting

### "Failed to send verification email"
- Check your email credentials in `.env`
- Ensure 2FA is enabled and app password is generated
- Check if port 587 is open on your network

### "SMTPAuthenticationError"
- App password might be incorrect
- Make sure you're using an app password, not your regular password

### Emails going to spam
- Add a proper `DEFAULT_FROM_EMAIL` name (e.g., "ADVISE System")
- Consider using SPF/DKIM records for production

## Need Help?
Contact your team lead or check Django email documentation:
https://docs.djangoproject.com/en/5.0/topics/email/
