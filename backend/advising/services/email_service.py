"""
Advising Email & Calendar Notification Service
───────────────────────────────────────────────
• send_appointment_notification_to_advisor  — new request → advisor (ICS REQUEST)
• send_appointment_request_received         — ack to student that request submitted
• send_appointment_confirmation             — approved → student + colleagues (ICS REQUEST)
• send_advisor_booked_appointment           — advisor-booked → student + advisor (ICS REQUEST)
• send_appointment_rejection                — rejected → student
• send_appointment_cancellation             — cancelled → student + advisor (ICS CANCEL)
• send_reschedule_notification              — reschedule request → advisor (ICS REQUEST)
• send_appointment_reminder                 — 24-hour reminder → student + advisor
• send_all_pending_reminders               — batch function; called on app load
• sync_rsvp_from_inbox                     — IMAP poll for Accept/Decline replies
"""
import smtplib
import imaplib
import email as email_lib
import datetime
import re
from email.utils import parseaddr
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.base import MIMEBase

# ── SMTP / IMAP credentials ────────────────────────────────────────────────
SMTP_SERVER    = "smtp.gmail.com"
SMTP_PORT      = 587
IMAP_SERVER    = "imap.gmail.com"
IMAP_PORT      = 993
EMAIL_SENDER   = "autoadvise6@gmail.com"
EMAIL_PASSWORD = "kqgj fvmp ebcx onud"


# ═══════════════════════════════════════════════════════════════════════════
# CORE SEND HELPER
# ═══════════════════════════════════════════════════════════════════════════

def _send(to_emails, subject, body_text, ics_content=None, ics_method="REQUEST"):
    """Send plain-text email with optional ICS calendar part via raw SMTP.

    MIME structure when ics_content is present (Outlook-compatible):
      multipart/mixed
        ├─ text/plain                    ← body
        └─ text/calendar; method=…      ← ICS attachment, base64, triggers Add-to-Calendar in Outlook
    """
    import base64
    if isinstance(to_emails, str):
        to_emails = [to_emails]
    recipients = [e.strip() for e in to_emails if e and e.strip()]
    if not recipients:
        print("[EMAIL] No recipients — skipping.")
        return False
    try:
        msg = MIMEMultipart("mixed")
        msg["From"]    = f"AURAK Advising <{EMAIL_SENDER}>"
        msg["To"]      = ", ".join(recipients)
        msg["Subject"] = subject

        # Plain-text body always goes first as a direct child
        msg.attach(MIMEText(body_text, "plain", "utf-8"))

        if ics_content:
            # Outlook requires the ICS to be a direct child of multipart/mixed
            # (NOT wrapped in multipart/alternative) and base64-encoded.
            # Wrapping in multipart/alternative causes Gmail's SMTP relay to
            # re-encode the part, stripping the calendar processing headers.
            fname = "cancellation.ics" if ics_method == "CANCEL" else "invite.ics"
            ics_b64 = base64.b64encode(ics_content.encode("utf-8")).decode("ascii")
            ics_part = MIMEBase("text", "calendar", method=ics_method, charset="UTF-8",
                                name=fname)
            ics_part.set_payload(ics_b64)
            ics_part.add_header("Content-Transfer-Encoding", "base64")
            ics_part.add_header("Content-Disposition", "attachment", filename=fname)
            msg.attach(ics_part)

        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT, timeout=20) as srv:
            srv.ehlo()
            srv.starttls()
            srv.login(EMAIL_SENDER, EMAIL_PASSWORD)
            srv.sendmail(EMAIL_SENDER, recipients, msg.as_string())
        print(f"[EMAIL] ✓ '{subject}' → {recipients}")
        return True
    except Exception as exc:
        print(f"[EMAIL] ✗ '{subject}': {exc}")
        return False


# Keep old name as alias so existing callers don't break
def send_email_with_ics(to_emails, subject, body_text, ics_content=None, method='REQUEST'):
    """Backward-compatible alias → delegates to _send."""
    return _send(to_emails, subject, body_text, ics_content, ics_method=method)


# ═══════════════════════════════════════════════════════════════════════════
# ICS BUILD HELPER
# ═══════════════════════════════════════════════════════════════════════════

def _make_ics(appointment, method="REQUEST", sequence=0):
    # CANCEL must carry a sequence number higher than the original REQUEST so
    # Outlook/Teams replaces the existing event instead of ignoring the update.
    if method == "CANCEL" and sequence == 0:
        sequence = 1
    from .calendar_service import create_ics_content, generate_appointment_uid
    start_dt = datetime.datetime.combine(appointment.date, appointment.time)
    end_dt   = start_dt + datetime.timedelta(minutes=appointment.duration)
    all_emails = list(
        {appointment.student.email, appointment.advisor.user.email}
        | set(appointment.colleague_emails or [])
    )
    # Use the stored calendar_uid so that CANCEL/UPDATE ICS events share the
    # exact same UID as the original REQUEST — Outlook/Teams uses the UID to
    # match and remove the event from the recipient's calendar.
    uid = appointment.calendar_uid or generate_appointment_uid(appointment)
    if not appointment.calendar_uid:
        appointment.calendar_uid = uid
        appointment.save(update_fields=["calendar_uid"])
    return create_ics_content(
        {
            "start_dt":    start_dt,
            "end_dt":      end_dt,
            "summary":     f"Advising Appointment — {appointment.advisor.user.get_full_name()}",
            "description": f"Reason: {appointment.reason}\nLocation: {appointment.location}",
            "location":    appointment.location,
            "uid":         uid,
            "sequence":    sequence,
        },
        all_emails,
        method=method,
    )

def _fmt_date(d): return d.strftime("%A, %B %d, %Y")
def _fmt_time(t): return t.strftime("%I:%M %p")
def _advisor_name(apt): return apt.advisor.user.get_full_name()
def _student_name(apt): return apt.student.get_full_name()


# ═══════════════════════════════════════════════════════════════════════════
# PUBLIC NOTIFICATION FUNCTIONS
# ═══════════════════════════════════════════════════════════════════════════

def send_appointment_notification_to_advisor(appointment):
    """New student request → notify advisor with ICS REQUEST."""
    ics = _make_ics(appointment, method="REQUEST")
    subject = f"[New Request] Advising Request from {_student_name(appointment)}"
    body = f"""Dear {_advisor_name(appointment)},

A new advising appointment request has been submitted and is awaiting your approval.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Student : {_student_name(appointment)}
Email   : {appointment.student.email}
ID      : {getattr(appointment.student, 'student_id', 'N/A')}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Date    : {_fmt_date(appointment.date)}
Time    : {_fmt_time(appointment.time)}
Duration: {appointment.duration} minutes
Location: {appointment.location}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Reason  : {appointment.reason}

Please log in to the Advisor Portal to approve or reject this request.

Best regards,
AURAK Advising System
"""
    return _send([appointment.advisor.user.email], subject, body, ics, ics_method="REQUEST")


def send_advisor_booked_appointment(appointment):
    """Advisor booked directly on behalf of student — send confirmed ICS to BOTH parties."""
    ics = _make_ics(appointment, method="REQUEST", sequence=1)
    all_emails = list(
        {appointment.student.email, appointment.advisor.user.email}
        | set(appointment.colleague_emails or [])
    )
    subject = f"Advising Appointment Scheduled — {_fmt_date(appointment.date)}"
    body = f"""Dear {_student_name(appointment)},

Your advisor {_advisor_name(appointment)} has scheduled an advising appointment for you.
The appointment is confirmed — a calendar invite is attached.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Advisor : {_advisor_name(appointment)}
Date    : {_fmt_date(appointment.date)}
Time    : {_fmt_time(appointment.time)}
Duration: {appointment.duration} minutes
Location: {appointment.location}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Reason  : {appointment.reason}

Please accept the calendar invite to add this to your Teams/Outlook calendar.
If you have any questions, please contact your advisor.

Best regards,
AURAK Advising System
"""
    return _send(all_emails, subject, body, ics, ics_method="REQUEST")


def send_appointment_request_received(appointment):
    """Acknowledge to student that their request was submitted — with a tentative ICS invite."""
    ics = _make_ics(appointment, method="REQUEST")
    subject = "Appointment Request Received — AURAK Advising"
    body = f"""Dear {_student_name(appointment)},

Your advising appointment request has been submitted and is awaiting advisor approval.
A tentative calendar invite is attached — you can add it to your calendar now.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Advisor : {_advisor_name(appointment)}
Date    : {_fmt_date(appointment.date)}
Time    : {_fmt_time(appointment.time)}
Duration: {appointment.duration} minutes
Location: {appointment.location}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Reason  : {appointment.reason}

You will receive a confirmed calendar invite once the advisor approves your request.

Best regards,
AURAK Advising System
"""
    return _send([appointment.student.email], subject, body, ics, ics_method="REQUEST")


def send_appointment_confirmation(appointment):
    """Approved → student, advisor (+ additional attendees) with confirmed ICS REQUEST."""
    ics = _make_ics(appointment, method="REQUEST", sequence=1)
    # Include advisor so they also receive the confirmed calendar event
    all_emails = list(
        {appointment.student.email, appointment.advisor.user.email}
        | set(appointment.colleague_emails or [])
    )
    subject = f"Appointment Confirmed — {_fmt_date(appointment.date)}"
    body = f"""Dear {_student_name(appointment)},

Great news! Your advising appointment has been confirmed.
A confirmed calendar invite is attached for both you and your advisor.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Advisor : {_advisor_name(appointment)}
Date    : {_fmt_date(appointment.date)}
Time    : {_fmt_time(appointment.time)}
Duration: {appointment.duration} minutes
Location: {appointment.location}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Reason  : {appointment.reason}

A calendar invite is attached — please accept it to add the event to your calendar.
If you need to cancel, please do so at least 15 minutes before the appointment time.

Best regards,
AURAK Advising System
"""
    return _send(all_emails, subject, body, ics, ics_method="REQUEST")


def send_advisor_booked_appointment(appointment):
    """
    Advisor booked directly → student receives a personalised email explaining
    that their advisor has scheduled the session, with a confirmed ICS / Teams
    calendar invite attached so the event lands straight in their calendar.
    The advisor also receives a brief copy for their own records.
    """
    ics = _make_ics(appointment, method="REQUEST", sequence=1)

    # ── Student email ─────────────────────────────────────────────────────
    location_note = (
        "A Microsoft Teams meeting link will be shared by your advisor prior to the session."
        if "teams" in appointment.location.lower()
        else f"Please attend in person at: {appointment.location}"
    )
    student_subject = f"Advising Appointment Scheduled — {_fmt_date(appointment.date)}"
    student_body = f"""Dear {_student_name(appointment)},

Your advisor has scheduled an advising appointment for you. A confirmed calendar
invite is attached — please accept it to add the event to your calendar.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Advisor : {_advisor_name(appointment)}
Date    : {_fmt_date(appointment.date)}
Time    : {_fmt_time(appointment.time)}
Duration: {appointment.duration} minutes
Location: {appointment.location}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Reason  : {appointment.reason}

{location_note}

If you are unable to attend, please log in to the AURAK Advising Portal and
cancell the appointment as early as possible so your advisor can free the slot.

Best regards,
AURAK Advising System
"""
    _send(
        [appointment.student.email] + list(appointment.colleague_emails or []),
        student_subject,
        student_body,
        ics,
        ics_method="REQUEST",
    )

    # ── Advisor copy ──────────────────────────────────────────────────────
    advisor_subject = f"[Booking Confirmed] Appointment with {_student_name(appointment)} — {_fmt_date(appointment.date)}"
    advisor_body = f"""Dear {_advisor_name(appointment)},

This is a confirmation that you have successfully booked an advising appointment
with the following student. A calendar invite has been sent to them.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Student : {_student_name(appointment)}
Email   : {appointment.student.email}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Date    : {_fmt_date(appointment.date)}
Time    : {_fmt_time(appointment.time)}
Duration: {appointment.duration} minutes
Location: {appointment.location}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Reason  : {appointment.reason}

Best regards,
AURAK Advising System
"""
    _send(
        [appointment.advisor.user.email],
        advisor_subject,
        advisor_body,
        ics,
        ics_method="REQUEST",
    )


def send_appointment_rejection(appointment):
    """Rejected request → notify student with ICS CANCEL (removes tentative calendar event)."""
    # The student received a tentative ICS REQUEST when they booked.
    # Sending a CANCEL with the same UID removes that event from their calendar.
    ics = _make_ics(appointment, method="CANCEL")
    reason = appointment.rejection_reason or "No reason provided."
    subject = f"Appointment Request Rejected — {_fmt_date(appointment.date)}"
    body = f"""Dear {_student_name(appointment)},

Unfortunately, your advising appointment request has been rejected.
The calendar invite has been automatically removed from your calendar.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Advisor  : {_advisor_name(appointment)}
Date     : {_fmt_date(appointment.date)}
Time     : {_fmt_time(appointment.time)}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Rejection Reason: {reason}

Please log in to the AURAK Advising Portal to submit a new request.

Best regards,
AURAK Advising System
"""
    return _send([appointment.student.email], subject, body, ics, ics_method="CANCEL")


def send_appointment_cancellation(appointment, reason=""):
    """Cancelled appointment → student + advisor with ICS CANCEL (removes calendar event)."""
    ics = _make_ics(appointment, method="CANCEL")
    all_emails = list(
        {appointment.student.email, appointment.advisor.user.email}
        | set(appointment.colleague_emails or [])
    )
    cancelled_by = "advisor" if "Advisor" in (appointment.rejection_reason or "") else "student"
    subject = f"Appointment Cancelled — {_fmt_date(appointment.date)}"
    body = f"""Dear Participant,

The advising appointment listed below has been cancelled (cancelled by {cancelled_by}).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Student : {_student_name(appointment)}
Advisor : {_advisor_name(appointment)}
Date    : {_fmt_date(appointment.date)}
Time    : {_fmt_time(appointment.time)}
Duration: {appointment.duration} minutes
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
{f"Reason: {reason}" if reason else ""}

The attached ICS file will automatically remove this event from your calendar.
{"Please book a new appointment via the AURAK Advising Portal." if cancelled_by == "advisor" else ""}

Best regards,
AURAK Advising System
"""
    return _send(all_emails, subject, body, ics, ics_method="CANCEL")


def send_reschedule_notification(old_appointment, new_appointment):
    """Student reschedule request — notify advisor AND student about the new slot with ICS REQUEST."""
    ics = _make_ics(new_appointment, method="REQUEST")

    # ── Advisor notification ──────────────────────────────────────────────
    advisor_subject = (
        f"[Reschedule Request] {_student_name(new_appointment)} — "
        f"{_fmt_date(new_appointment.date)}"
    )
    advisor_body = f"""Dear {_advisor_name(new_appointment)},

{_student_name(new_appointment)} has requested to reschedule their advising appointment.

PREVIOUS SLOT
  Date    : {_fmt_date(old_appointment.date)}
  Time    : {_fmt_time(old_appointment.time)}
  Duration: {old_appointment.duration} minutes

NEW REQUESTED SLOT
  Date    : {_fmt_date(new_appointment.date)}
  Time    : {_fmt_time(new_appointment.time)}
  Duration: {new_appointment.duration} minutes
  Location: {new_appointment.location}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Reschedule Reason: {new_appointment.reason}

A new tentative calendar invite is attached. Please log in to the Advisor Portal
to approve or reject this reschedule.

Best regards,
AURAK Advising System
"""
    ok1 = _send([new_appointment.advisor.user.email], advisor_subject, advisor_body, ics, ics_method="REQUEST")

    # ── Student confirmation ──────────────────────────────────────────────
    student_subject = f"Reschedule Request Sent — {_fmt_date(new_appointment.date)}"
    student_body = f"""Dear {_student_name(new_appointment)},

Your reschedule request has been submitted and is awaiting advisor approval.
A tentative calendar invite for the new slot is attached.

PREVIOUS SLOT
  Date    : {_fmt_date(old_appointment.date)}
  Time    : {_fmt_time(old_appointment.time)}

NEW REQUESTED SLOT
  Advisor : {_advisor_name(new_appointment)}
  Date    : {_fmt_date(new_appointment.date)}
  Time    : {_fmt_time(new_appointment.time)}
  Duration: {new_appointment.duration} minutes
  Location: {new_appointment.location}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Reschedule Reason: {new_appointment.reason}

You will receive a confirmed calendar invite once the advisor approves the new slot.

Best regards,
AURAK Advising System
"""
    ok2 = _send([new_appointment.student.email], student_subject, student_body, ics, ics_method="REQUEST")

    return ok1 or ok2


# ─────────────────────────────────────────────────────────────────────────
# Reminder email (single appointment)
# ─────────────────────────────────────────────────────────────────────────

def send_reminder_email(appointment):
    """24-hour reminder to student. Kept for backward compatibility."""
    return send_appointment_reminder(appointment)


def send_appointment_reminder(appointment):
    """Send 24-hour reminder to both student and advisor; marks reminder_sent=True."""
    subject_student = (
        f"Reminder: Advising Appointment Tomorrow at {_fmt_time(appointment.time)}"
    )
    student_body = f"""Dear {_student_name(appointment)},

This is a friendly reminder about your upcoming advising appointment tomorrow.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Advisor : {_advisor_name(appointment)}
Date    : {_fmt_date(appointment.date)}
Time    : {_fmt_time(appointment.time)}
Duration: {appointment.duration} minutes
Location: {appointment.location}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Please arrive on time or join the Teams link if the meeting is online.
If you need to cancel, please do so as soon as possible via the Advising Portal.

Best regards,
AURAK Advising System
"""
    advisor_body = f"""Dear {_advisor_name(appointment)},

Reminder: you have a student advising session scheduled for tomorrow.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Student : {_student_name(appointment)}
Date    : {_fmt_date(appointment.date)}
Time    : {_fmt_time(appointment.time)}
Duration: {appointment.duration} minutes
Location: {appointment.location}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Best regards,
AURAK Advising System
"""
    ok1 = _send([appointment.student.email], subject_student, student_body)
    ok2 = _send(
        [appointment.advisor.user.email],
        f"Reminder: Session with {_student_name(appointment)} tomorrow",
        advisor_body,
    )
    if ok1 or ok2:
        appointment.reminder_sent = True
        appointment.save(update_fields=["reminder_sent"])
    return ok1 or ok2


def send_all_pending_reminders():
    """
    Batch reminder sender — called on app load.
    Finds all confirmed appointments within the next 24 hours
    that have not yet received a reminder, and emails them.
    Returns number of reminders sent.
    """
    try:
        from ..models import Appointment
        now      = datetime.datetime.now()
        cutoff   = now + datetime.timedelta(hours=24)
        pending  = Appointment.objects.filter(
            status="confirmed",
            reminder_sent=False,
        ).select_related("student", "advisor__user")
        sent = 0
        for apt in pending:
            apt_dt = datetime.datetime.combine(apt.date, apt.time)
            if now <= apt_dt <= cutoff:
                if send_appointment_reminder(apt):
                    sent += 1
        print(f"[REMINDERS] {sent} reminder(s) sent.")
        return sent
    except Exception as exc:
        print(f"[REMINDERS] Error: {exc}")
        return 0


# ═══════════════════════════════════════════════════════════════════════════
# RSVP INBOX SYNC  — polls Gmail via IMAP for Accept/Decline replies
# ═══════════════════════════════════════════════════════════════════════════

def sync_rsvp_from_inbox():
    """
    Scan the advising inbox for unread calendar-reply emails (METHOD:REPLY).

    • ACCEPTED → if advisor accepted and appointment is pending, mark confirmed and email confirmation
    • DECLINED → cancel appointment + send ICS CANCEL to all parties
                 + if advisor declined, also send a plain notice to student

    Returns { "processed": int, "accepted": int, "declined": int, "errors": int }
    """
    stats = {"processed": 0, "accepted": 0, "declined": 0, "errors": 0}
    try:
        from ..models import Appointment

        mail = imaplib.IMAP4_SSL(IMAP_SERVER, IMAP_PORT)
        mail.login(EMAIL_SENDER, EMAIL_PASSWORD)
        mail.select("INBOX")

        _, msg_ids = mail.search(None, "UNSEEN")
        ids = msg_ids[0].split() if msg_ids[0] else []

        for uid_bytes in ids:
            try:
                _, msg_data = mail.fetch(uid_bytes, "(RFC822)")
                raw = msg_data[0][1]
                msg = email_lib.message_from_bytes(raw)

                ics_payload = None
                for part in msg.walk():
                    if "calendar" in part.get_content_type():
                        payload = part.get_payload(decode=True)
                        if payload:
                            text = payload.decode("utf-8", errors="ignore")
                            if "METHOD:REPLY" in text.upper():
                                ics_payload = text
                                break

                if not ics_payload:
                    continue

                event_uid = _parse_ics_field(ics_payload, "UID")
                sender_email = parseaddr(msg.get("From", ""))[1].strip().lower()

                attendee_partstats = _parse_ics_attendee_partstats(ics_payload)
                attendee_email = None
                partstat = None

                # Prefer the RSVP status belonging to the actual sender.
                if sender_email:
                    for email_addr, status_val in attendee_partstats:
                        if email_addr and email_addr.lower() == sender_email:
                            attendee_email = email_addr
                            partstat = status_val
                            break

                # Fallback: pick the first actionable ATTENDEE status.
                if not partstat:
                    for email_addr, status_val in attendee_partstats:
                        if status_val in ("ACCEPTED", "DECLINED"):
                            attendee_email = email_addr
                            partstat = status_val
                            break

                if not attendee_email and sender_email:
                    attendee_email = sender_email

                if not event_uid or not partstat:
                    continue

                try:
                    appointment = Appointment.objects.select_related(
                        "student", "advisor__user"
                    ).get(calendar_uid=event_uid)
                except Appointment.DoesNotExist:
                    mail.store(uid_bytes, "+FLAGS", "\\Seen")
                    continue

                stats["processed"] += 1

                if partstat.upper() == "ACCEPTED":
                    stats["accepted"] += 1
                    is_advisor = (
                        attendee_email
                        and attendee_email.lower() == appointment.advisor.user.email.lower()
                    )

                    if is_advisor and appointment.status in ("pending", "reschedule_pending"):
                        appointment.status = "confirmed"
                        appointment.save(update_fields=["status"])
                        try:
                            send_appointment_confirmation(appointment)
                        except Exception as e:
                            print(
                                f"[RSVP] Confirmed apt #{appointment.id} but failed to send "
                                f"confirmation email: {e}"
                            )
                        print(
                            f"[RSVP] ✓ Accepted — apt #{appointment.id} by advisor "
                            f"{attendee_email}; status set to confirmed"
                        )
                    else:
                        print(f"[RSVP] ✓ Accepted — apt #{appointment.id} by {attendee_email}")

                elif partstat.upper() == "DECLINED":
                    stats["declined"] += 1
                    print(f"[RSVP] ✗ Declined — apt #{appointment.id} by {attendee_email}")

                    if appointment.status in ("confirmed", "pending", "reschedule_pending"):
                        is_student = (
                            attendee_email
                            and attendee_email.lower() == appointment.student.email.lower()
                        )
                        if is_student:
                            appointment.status = "cancelled"
                            appointment.rejection_reason = (
                                f"Calendar invite declined by student ({attendee_email})"
                            )
                            appointment.save(update_fields=["status", "rejection_reason"])

                            # Student declined: cancel meeting for all participants.
                            send_appointment_cancellation(
                                appointment,
                                reason=f"Calendar invite declined by student ({attendee_email}).",
                            )
                        else:
                            appointment.status = "rejected"
                            appointment.rejection_reason = (
                                f"Calendar invite declined by advisor ({attendee_email})"
                            )
                            appointment.save(update_fields=["status", "rejection_reason"])

                            # Advisor declined: send student rejection email + ICS cancel.
                            try:
                                send_appointment_rejection(appointment)
                            except Exception as e:
                                print(
                                    f"[RSVP] Rejected apt #{appointment.id} but failed to send "
                                    f"rejection email: {e}"
                                )

                mail.store(uid_bytes, "+FLAGS", "\\Seen")

            except Exception as loop_err:
                stats["errors"] += 1
                print(f"[RSVP] Error processing message {uid_bytes}: {loop_err}")

        mail.logout()

    except imaplib.IMAP4.error as imap_err:
        print(f"[RSVP] IMAP error: {imap_err}")
        stats["errors"] += 1
    except Exception as exc:
        print(f"[RSVP] Unexpected error: {exc}")
        stats["errors"] += 1

    return stats


# ─────────────────────────────────────────────────────────────────────────
# ICS text parsing helpers
# ─────────────────────────────────────────────────────────────────────────

def _parse_ics_field(ics_text, field_name):
    """Extract plain value from 'FIELD:value' line."""
    for line in _unfold_ics_lines(ics_text):
        m = re.match(rf"^{field_name}[^:]*:(.+)$", line.strip(), re.IGNORECASE)
        if m:
            return m.group(1).strip()
    return None


def _parse_ics_partstat(ics_text):
    """Extract PARTSTAT= from any ATTENDEE line."""
    attendees = _parse_ics_attendee_partstats(ics_text)
    if attendees:
        return attendees[0][1]
    return None


def _parse_ics_attendee_email(ics_text):
    """Extract mailto: address from ATTENDEE line."""
    attendees = _parse_ics_attendee_partstats(ics_text)
    if attendees:
        return attendees[0][0]
    return None


def _parse_ics_attendee_partstats(ics_text):
    """Extract [(email, PARTSTAT)] from ATTENDEE lines."""
    results = []
    for line in _unfold_ics_lines(ics_text):
        line_stripped = line.strip()
        if not line_stripped.upper().startswith("ATTENDEE"):
            continue
        status_match = re.search(r"PARTSTAT=([A-Z\-]+)", line_stripped, re.IGNORECASE)
        email_match = re.search(r"mailto:([^;\s]+)", line_stripped, re.IGNORECASE)
        if status_match:
            results.append(
                (
                    email_match.group(1).strip().lower() if email_match else None,
                    status_match.group(1).upper(),
                )
            )
    return results


def _unfold_ics_lines(ics_text):
    """Unfold RFC5545 folded lines (continuation starts with space or tab)."""
    unfolded = []
    for raw_line in ics_text.splitlines():
        if (raw_line.startswith(" ") or raw_line.startswith("\t")) and unfolded:
            unfolded[-1] += raw_line[1:]
        else:
            unfolded.append(raw_line)
    return unfolded

