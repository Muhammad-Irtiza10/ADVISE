"""
Calendar Service - Generate ICS (iCalendar) content for Outlook/Teams integration
"""
import datetime
import uuid


def create_ics_content(meeting_data, recipients, method='REQUEST'):
    """
    Generates iCalendar (ICS) content compatible with Outlook/Teams.
    Converts local UAE time (UTC+4) to UTC for proper calendar display.

    Args:
        meeting_data (dict): {
            'start_dt'   : datetime,
            'end_dt'     : datetime,
            'summary'    : str,
            'description': str,
            'location'   : str,
            'uid'        : str  (optional),
            'sequence'   : int  (optional, default 0 — increment on updates)
        }
        recipients (list): List of attendee email addresses
        method (str): 'REQUEST' | 'CANCEL' | 'REPLY'

    Returns:
        str: ICS file content
    """
    # UAE is UTC+4
    uae_offset = datetime.timedelta(hours=4)
    
    start_utc = meeting_data['start_dt'] - uae_offset
    end_utc = meeting_data['end_dt'] - uae_offset
    
    dt_start = start_utc.strftime('%Y%m%dT%H%M%SZ')
    dt_end = end_utc.strftime('%Y%m%dT%H%M%SZ')
    dt_stamp = datetime.datetime.utcnow().strftime('%Y%m%dT%H%M%SZ')
    
    uid = meeting_data.get('uid', f"{uuid.uuid4()}@aurak.advising")
    sequence = int(meeting_data.get('sequence', 0))
    
    def escape_ics(text):
        """Escape special characters for ICS format"""
        return text.replace('\\', '\\\\').replace(',', '\\,').replace(';', '\\;').replace('\n', '\\n')
    
    summary = escape_ics(meeting_data.get('summary', 'Advising Appointment'))
    description = escape_ics(meeting_data.get('description', ''))
    location = escape_ics(meeting_data.get('location', 'Online'))
    
    # Organizer email MUST match the actual SMTP From: address (autoadvise6@gmail.com).
    # If this differs from DEFAULT_FROM_EMAIL, Outlook silently drops the calendar invite.
    organizer_email = "autoadvise6@gmail.com"
    
    attendee_lines = []
    for recipient in recipients:
        attendee_lines.append(
            f"ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:{recipient}"
        )
    
    attendee_block = "\r\n".join(attendee_lines)
    
    # VEVENT status
    vevent_status = "CANCELLED" if method == "CANCEL" else "CONFIRMED"

    ics_body = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//AURAK//Advising System v1.0//EN",
        f"METHOD:{method}",
        "BEGIN:VEVENT",
        f"UID:{uid}",
        f"DTSTAMP:{dt_stamp}",
        f"DTSTART:{dt_start}",
        f"DTEND:{dt_end}",
        f"SUMMARY:{summary}",
        f"DESCRIPTION:{description}",
        f"LOCATION:{location}",
        f"ORGANIZER;CN=AURAK Advising:mailto:{organizer_email}",
        attendee_block,
        f"STATUS:{vevent_status}",
        f"SEQUENCE:{sequence}",
        "TRANSP:OPAQUE",
        "END:VEVENT",
        "END:VCALENDAR"
    ]

    raw = "\r\n".join([line for line in ics_body if line]) + "\r\n"

    # RFC 5545 §3.1 — fold lines longer than 75 octets so Outlook/Teams can
    # parse them correctly (continuation lines start with a single SPACE)
    def fold_line(line):
        if len(line.encode("utf-8")) <= 75:
            return line
        chunks = []
        while len(line.encode("utf-8")) > 75:
            # Slice at 75 byte boundary (safe for ASCII-heavy ICS content)
            chunks.append(line[:75])
            line = " " + line[75:]
        chunks.append(line)
        return "\r\n".join(chunks)

    folded_lines = []
    for line in raw.split("\r\n"):
        folded_lines.append(fold_line(line))
    return "\r\n".join(folded_lines)


def generate_appointment_uid(appointment):
    """Generate a stable unique ID for an appointment's calendar event.
    Falls back to appointment.student.id if student_id is not set."""
    student_ref = getattr(appointment.student, 'student_id', None) or appointment.student.id
    return f"{appointment.id}-{student_ref}-{appointment.date}@aurak.advising"
