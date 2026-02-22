"""
Feedback Email Service

Handles sending confirmation emails when feedback is submitted.
"""

import smtplib
from email.message import EmailMessage
from django.conf import settings


def send_thank_you_email(receiver_email, category, rating, comments):
    """
    Send a thank you email to the user after submitting feedback.
    
    Args:
        receiver_email: Email address to send to
        category: Feedback category
        rating: Rating value (1-5)
        comments: Feedback comments
    
    Returns:
        True if email sent successfully, False otherwise
    """
    try:
        # Get email config from settings
        sender_email = getattr(settings, 'FEEDBACK_SENDER_EMAIL', 'advise.aurak@gmail.com')
        app_password = getattr(settings, 'FEEDBACK_EMAIL_PASSWORD', 'lpycxhpugovuxftu')
        
        msg = EmailMessage()
        msg["Subject"] = "Thank You for Your Feedback - ADVISE"
        msg["From"] = sender_email
        msg["To"] = receiver_email

        body = f"""
Hi there,

Thank you for taking the time to provide feedback on ADVISE!

Feedback Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Category: {category}
Rating: {rating}/5 ⭐
Comments: {comments if comments.strip() else 'No additional comments'}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Your input is invaluable in helping us improve the ADVISE system and provide better academic support for all students.

If you have any additional feedback or questions, please don't hesitate to reach out.

Best regards,
The ADVISE Team
American University of Ras Al Khaimah
"""
        msg.set_content(body)

        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(sender_email, app_password)
            server.send_message(msg)
        
        return True
    
    except Exception as e:
        print(f"Error sending email: {e}")
        return False
