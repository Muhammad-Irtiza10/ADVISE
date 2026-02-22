"""
Email Notification Service for Seat Availability
"""
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from django.conf import settings


# Email Configuration
SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587
EMAIL_SENDER = "autoadvise6@gmail.com"
EMAIL_PASSWORD = "kqgj fvmp ebcx onud"


def send_seat_opened_notification(student_email: str, term_name: str, section_data: dict) -> bool:
    """
    Send email notification when a seat opens in a watched section.
    
    Args:
        student_email: Recipient email
        term_name: Term name (e.g., "Spring 2026")
        section_data: Dictionary containing section details
    
    Returns:
        bool: True if email sent successfully, False otherwise
    """
    try:
        course_code = section_data.get('course_code', 'Unknown')
        section_number = section_data.get('section_number', 'Unknown')
        course_title = section_data.get('course_title', '')
        available_seats = section_data.get('available_seats', 0)
        teacher = section_data.get('teacher', 'TBA')
        day_time_raw = section_data.get('day_time_raw', 'TBA')
        
        subject = f"[AURAK Seat Alert] Seat opened: {course_code}-{section_number} ({term_name})"
        
        body = f"""Hello,

✅ A seat has opened for a course in your watchlist!

Term: {term_name}
Course: {course_code} - {course_title}
Section: {section_number}
Available Seats: {available_seats}
Instructor: {teacher}
Schedule: {day_time_raw}

⚡ Please log in to the AURAK registration system as soon as possible to register.
Seats can fill quickly, so don't wait!

This is an automated notification from ADVISE - Your Academic Advisor.
Recipient: {student_email}
Timestamp: {datetime.now().strftime("%Y-%m-%d %I:%M:%S %p")}

Best regards,
ADVISE Team
American University of Ras Al Khaimah
"""
        
        msg = MIMEMultipart()
        msg["From"] = EMAIL_SENDER
        msg["To"] = student_email
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "plain"))
        
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT, timeout=30) as server:
            server.starttls()
            server.login(EMAIL_SENDER, EMAIL_PASSWORD)
            server.send_message(msg)
        
        return True
        
    except Exception as e:
        print(f"Failed to send email to {student_email}: {e}")
        return False


def send_test_notification(student_email: str) -> bool:
    """
    Send a test notification to verify email configuration.
    
    Args:
        student_email: Recipient email
    
    Returns:
        bool: True if email sent successfully, False otherwise
    """
    try:
        subject = "[TEST] AURAK Seat Availability Notification"
        
        body = f"""Hello,

✅ This is a TEST email from ADVISE Seat Availability Tracker.

If you received this message, it means:
- Email notifications are working correctly
- You will receive alerts when watched sections have available seats

Next steps:
1. Add courses to your watchlist in the Seat Availability page
2. You'll receive an email notification when seats open
3. Act quickly - seats fill fast!

This is an automated notification from ADVISE - Your Academic Advisor.
Recipient: {student_email}
Timestamp: {datetime.now().strftime("%Y-%m-%d %I:%M:%S %p")}

Best regards,
ADVISE Team
American University of Ras Al Khaimah
"""
        
        msg = MIMEMultipart()
        msg["From"] = EMAIL_SENDER
        msg["To"] = student_email
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "plain"))
        
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT, timeout=30) as server:
            server.starttls()
            server.login(EMAIL_SENDER, EMAIL_PASSWORD)
            server.send_message(msg)
        
        return True
        
    except Exception as e:
        print(f"Failed to send test email to {student_email}: {e}")
        return False
