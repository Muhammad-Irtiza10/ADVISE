"""
Email Service - Send notifications with calendar invites
"""
from django.core.mail import EmailMultiAlternatives
from django.conf import settings
from email.mime.base import MIMEBase
from email import encoders


def send_email_with_ics(to_emails, subject, body_text, ics_content=None, method='REQUEST'):
    """
    Send email notification with optional ICS calendar attachment.
    
    Args:
        to_emails (list or str): Recipient email(s)
        subject (str): Email subject
        body_text (str): Plain text email body
        ics_content (str, optional): ICS file content
        method (str): 'REQUEST' or 'CANCEL'
    
    Returns:
        bool: True if sent successfully
    """
    if isinstance(to_emails, str):
        to_emails = [to_emails]
    
    recipients = [email.strip() for email in to_emails if email and email.strip()]
    
    if not recipients:
        print("[EMAIL] No valid recipients")
        return False
    
    try:
        # Create email message
        from_email = settings.DEFAULT_FROM_EMAIL or 'advising@aurak.ac.ae'
        
        msg = EmailMultiAlternatives(
            subject=subject,
            body=body_text,
            from_email=from_email,
            to=recipients
        )
        
        # Attach ICS file if provided
        if ics_content:
            filename = "invite.ics" if method == 'REQUEST' else "cancellation.ics"
            
            # Create MIME attachment
            part = MIMEBase('text', 'calendar')
            part.set_payload(ics_content.encode('utf-8'))
            part.add_header('Content-Disposition', f'attachment; filename="{filename}"')
            part.add_header('Content-Class', 'urn:content-classes:calendarmessage')
            
            # For Outlook/Teams to recognize it
            if method == 'REQUEST':
                part.add_header('Content-Type', 'text/calendar; method=REQUEST; charset=UTF-8')
            else:
                part.add_header('Content-Type', 'text/calendar; method=CANCEL; charset=UTF-8')
            
            msg.attach(part)
        
        # Send email
        msg.send(fail_silently=False)
        print(f"[EMAIL] Sent to: {', '.join(recipients)}")
        return True
        
    except Exception as e:
        print(f"[EMAIL] Failed to send: {e}")
        return False


def send_appointment_confirmation(appointment):
    """Send confirmation email to student with calendar invite"""
    from .calendar_service import create_ics_content, generate_appointment_uid
    import datetime
    
    # Prepare meeting data
    appt_datetime = datetime.datetime.combine(appointment.date, appointment.time)
    end_datetime = appt_datetime + datetime.timedelta(minutes=appointment.duration)
    
    meeting_data = {
        'start_dt': appt_datetime,
        'end_dt': end_datetime,
        'summary': f'Advising Appointment with {appointment.advisor.user.get_full_name()}',
        'description': f'Reason: {appointment.reason}\n\nLocation: {appointment.location}',
        'location': appointment.location,
        'uid': generate_appointment_uid(appointment)
    }
    
    # Generate ICS
    recipients = [appointment.student.email, appointment.advisor.user.email] + appointment.colleague_emails
    ics_content = create_ics_content(meeting_data, recipients, method='REQUEST')
    
    # Email body
    subject = f"Advising Appointment Confirmed - {appointment.date}"
    body = f"""
Dear {appointment.student.get_full_name()},

Your advising appointment has been confirmed!

Advisor: {appointment.advisor.user.get_full_name()}
Date: {appointment.date.strftime('%A, %B %d, %Y')}
Time: {appointment.time.strftime('%I:%M %p')}
Duration: {appointment.duration} minutes
Location: {appointment.location}

Reason: {appointment.reason}

Please accept the calendar invite attached to this email.

If you need to cancel or reschedule, please log in to the AURAK Advising Portal.

Best regards,
AURAK Advising System
"""
    
    return send_email_with_ics(recipients, subject, body, ics_content, method='REQUEST')


def send_appointment_notification_to_advisor(appointment):
    """Send notification to advisor for pending appointment request"""
    from .calendar_service import create_ics_content, generate_appointment_uid
    import datetime
    
    appt_datetime = datetime.datetime.combine(appointment.date, appointment.time)
    end_datetime = appt_datetime + datetime.timedelta(minutes=appointment.duration)
    
    meeting_data = {
        'start_dt': appt_datetime,
        'end_dt': end_datetime,
        'summary': f'Advising Request from {appointment.student.get_full_name()}',
        'description': f'Student: {appointment.student.get_full_name()} ({appointment.student.student_id})\nReason: {appointment.reason}',
        'location': appointment.location,
        'uid': generate_appointment_uid(appointment)
    }
    
    recipients = [appointment.advisor.user.email]
    ics_content = create_ics_content(meeting_data, recipients, method='REQUEST')
    
    subject = f"New Advising Appointment Request - {appointment.student.get_full_name()}"
    body = f"""
Dear {appointment.advisor.user.get_full_name()},

You have received a new advising appointment request:

Student: {appointment.student.get_full_name()}
Email: {appointment.student.email}
ID: {appointment.student.student_id}

Date: {appointment.date.strftime('%A, %B %d, %Y')}
Time: {appointment.time.strftime('%I:%M %p')}
Duration: {appointment.duration} minutes
Location: {appointment.location}

Reason: {appointment.reason}

Please log in to the Advisor Portal to approve or reject this request.

Or accept this calendar invite if you approve it directly.

Best regards,
AURAK Advising System
"""
    
    return send_email_with_ics(recipients, subject, body, ics_content, method='REQUEST')


def send_appointment_cancellation(appointment, reason=""):
    """Send cancellation email with calendar update"""
    from .calendar_service import create_ics_content, generate_appointment_uid
    import datetime
    
    appt_datetime = datetime.datetime.combine(appointment.date, appointment.time)
    end_datetime = appt_datetime + datetime.timedelta(minutes=appointment.duration)
    
    meeting_data = {
        'start_dt': appt_datetime,
        'end_dt': end_datetime,
        'summary': f'CANCELLED - Advising Appointment',
        'description': f'This appointment has been cancelled.\n\nReason: {reason}',
        'location': appointment.location,
        'uid': generate_appointment_uid(appointment)
    }
    
    recipients = [appointment.student.email, appointment.advisor.user.email] + appointment.colleague_emails
    ics_content = create_ics_content(meeting_data, recipients, method='CANCEL')
    
    subject = f"Appointment Cancelled - {appointment.date}"
    body = f"""
Dear {appointment.student.get_full_name()},

Your advising appointment has been cancelled:

Advisor: {appointment.advisor.user.get_full_name()}
Date: {appointment.date.strftime('%A, %B %d, %Y')}
Time: {appointment.time.strftime('%I:%M %p')}

{f"Reason: {reason}" if reason else ""}

If you need to reschedule, please log in to the AURAK Advising Portal.

Best regards,
AURAK Advising System
"""
    
    return send_email_with_ics(recipients, subject, body, ics_content, method='CANCEL')


def send_reminder_email(appointment):
    """Send reminder 24 hours before appointment"""
    subject = f"Reminder: Advising Appointment Tomorrow"
    body = f"""
Dear {appointment.student.get_full_name()},

This is a reminder about your upcoming advising appointment:

Advisor: {appointment.advisor.user.get_full_name()}
Date: {appointment.date.strftime('%A, %B %d, %Y')}
Time: {appointment.time.strftime('%I:%M %p')}
Duration: {appointment.duration} minutes
Location: {appointment.location}

Please ensure you arrive on time or join the Teams meeting if online.

Best regards,
AURAK Advising System
"""
    
    return send_email_with_ics([appointment.student.email], subject, body)
