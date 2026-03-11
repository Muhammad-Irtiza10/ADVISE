"""
Manager PDF Report Generation Views
-------------------------------------
Generates downloadable PDF reports for the Manager Dashboard, matching
the AURAK Advising Center branding style.

Endpoints:
  GET /manager/reports/summary/pdf/   ?period=YYYY-MM
  GET /manager/reports/semester/pdf/
  GET /manager/reports/student/pdf/   ?student_id=<User.id>
  GET /manager/reports/advisor/pdf/   ?advisor_id=<Advisor.id>
"""

import datetime
import io

from django.db.models import Count, Avg
from django.http import HttpResponse
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from fpdf import FPDF

from .models import Advisor, Appointment
from .views_manager import IsManagerPermission
from accounts.models import User


# ─────────────────────────────────────────────────────────────────────────────
# Shared PDF builder helpers
# ─────────────────────────────────────────────────────────────────────────────

class ReportPDF(FPDF):
    """Base PDF class with AURAK branding."""

    TITLE_COLOR   = (30, 30, 30)    # near-black
    HEADER_BG     = (230, 230, 230) # light gray section headers
    ROW_ALT_BG    = (248, 248, 248) # alternating row tint
    ACCENT_COLOR  = (180, 0, 0)     # AURAK red

    def __init__(self):
        super().__init__()
        self.set_margins(15, 15, 15)
        self.set_auto_page_break(auto=True, margin=20)

    # ── Page footer ──────────────────────────────────────────────────────────
    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(130, 130, 130)
        self.cell(0, 10, "AURAK Advising Center - Confidential", align="C")

    # ── Report header block ──────────────────────────────────────────────────
    def report_header(self, title: str, subtitle: str, period: str):
        self.add_page()
        # Organisation name
        self.set_font("Helvetica", "B", 20)
        self.set_text_color(*self.TITLE_COLOR)
        self.cell(0, 10, "AURAK Advising Center", ln=True)

        # Report type
        self.set_font("Helvetica", "", 12)
        self.set_text_color(60, 60, 60)
        self.cell(0, 8, title, ln=True)

        # Period
        self.set_font("Helvetica", "B", 10)
        self.set_text_color(*self.TITLE_COLOR)
        self.cell(0, 6, f"Period: {period}", ln=True)

        # Generated date
        today = datetime.date.today().strftime("%m/%d/%Y")
        self.set_font("Helvetica", "I", 9)
        self.set_text_color(100, 100, 100)
        self.cell(0, 6, f"Generated: {today}", ln=True)

        # Separator line
        self.ln(2)
        self.set_draw_color(*self.ACCENT_COLOR)
        self.set_line_width(0.5)
        self.line(15, self.get_y(), 195, self.get_y())
        self.ln(6)

    # ── Section heading ──────────────────────────────────────────────────────
    def section_heading(self, text: str):
        self.set_fill_color(*self.HEADER_BG)
        self.set_font("Helvetica", "B", 10)
        self.set_text_color(*self.TITLE_COLOR)
        self.cell(0, 8, f"  {text}", ln=True, fill=True)
        self.ln(2)

    # ── Key-value row ────────────────────────────────────────────────────────
    def kv_row(self, key: str, value: str, alt: bool = False):
        if alt:
            self.set_fill_color(*self.ROW_ALT_BG)
        else:
            self.set_fill_color(255, 255, 255)
        self.set_font("Helvetica", "B", 10)
        self.set_text_color(50, 50, 50)
        self.cell(80, 7, f"  {key}", fill=True)
        self.set_font("Helvetica", "", 10)
        self.set_text_color(30, 30, 30)
        self.cell(0, 7, str(value), ln=True, fill=True)

    # ── Table header row ─────────────────────────────────────────────────────
    def table_header(self, cols: list[tuple[str, float]]):
        """cols = list of (label, width_mm)"""
        self.set_fill_color(*self.HEADER_BG)
        self.set_font("Helvetica", "B", 9)
        self.set_text_color(*self.TITLE_COLOR)
        for label, w in cols:
            self.cell(w, 7, f"  {label}", border=0, fill=True)
        self.ln()

    # ── Table data row ───────────────────────────────────────────────────────
    def table_row(self, values: list[tuple[str, float]], alt: bool = False):
        if alt:
            self.set_fill_color(*self.ROW_ALT_BG)
        else:
            self.set_fill_color(255, 255, 255)
        self.set_font("Helvetica", "", 9)
        self.set_text_color(30, 30, 30)
        for val, w in values:
            self.cell(w, 7, f"  {str(val)}", border=0, fill=True)
        self.ln()


# ─────────────────────────────────────────────────────────────────────────────
# Helper: build and return PDF HttpResponse
# ─────────────────────────────────────────────────────────────────────────────

def _pdf_response(pdf: ReportPDF, filename: str) -> HttpResponse:
    buf = io.BytesIO(bytes(pdf.output()))
    response = HttpResponse(buf.getvalue(), content_type="application/pdf")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response


# ─────────────────────────────────────────────────────────────────────────────
# 1. Overall Summary PDF
# ─────────────────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_reports_summary_pdf(request):
    period = request.GET.get("period", "").strip()

    qs = Appointment.objects.all()
    if period:
        try:
            year, month = period.split("-")
            qs = qs.filter(date__year=int(year), date__month=int(month))
        except (ValueError, AttributeError):
            period = ""

    total            = qs.count()
    completed        = qs.filter(status="completed").count()
    confirmed        = qs.filter(status="confirmed").count()
    cancelled        = qs.filter(status__in=["cancelled", "rejected"]).count()
    n_advisors       = Advisor.objects.filter(is_active=True).count()
    completion_rate  = round(completed / total * 100, 1) if total > 0 else 0.0

    top_qs = (
        qs.filter(status="completed")
        .values("advisor__user__first_name", "advisor__user__last_name")
        .annotate(count=Count("id"))
        .order_by("-count")[:5]
    )
    top_performers = [
        {
            "name": f"{r['advisor__user__first_name']} {r['advisor__user__last_name']}",
            "count": r["count"],
        }
        for r in top_qs
    ]

    period_label = period or "All Time"

    pdf = ReportPDF()
    pdf.report_header("Overall Analytics Report", "", period_label)

    # Overall Statistics section
    pdf.section_heading("Overall Statistics")
    stats = [
        ("Total Sessions:", str(total)),
        ("Completed:", str(completed)),
        ("Confirmed:", str(confirmed)),
        ("Cancelled:", str(cancelled)),
        ("Active Advisors:", str(n_advisors)),
        ("Completion Rate:", f"{completion_rate}%"),
    ]
    for i, (k, v) in enumerate(stats):
        pdf.kv_row(k, v, alt=(i % 2 == 1))
    pdf.ln(4)

    # Top Performing Advisors section
    if top_performers:
        pdf.section_heading("Top Performing Advisors")
        for i, p in enumerate(top_performers):
            pdf.kv_row(f"{i + 1}.  {p['name']}", f"{p['count']} bookings", alt=(i % 2 == 1))
        pdf.ln(4)

    safe_period = period_label.replace(" ", "_")
    return _pdf_response(pdf, f"Overall_Summary_{safe_period}.pdf")


# ─────────────────────────────────────────────────────────────────────────────
# 2. Semester Comparison PDF
# ─────────────────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_reports_semester_pdf(request):
    period = request.GET.get("period", "").strip()

    advisors = Advisor.objects.filter(is_active=True).select_related("user")
    rows = []
    for advisor in advisors:
        apts = Appointment.objects.filter(advisor=advisor)
        if period:
            try:
                year, month = period.split("-")
                apts = apts.filter(date__year=int(year), date__month=int(month))
            except (ValueError, AttributeError):
                pass
        total       = apts.count()
        comp        = apts.filter(status="completed").count()
        avg_r       = apts.filter(feedback_rating__gt=0).aggregate(avg=Avg("feedback_rating"))["avg"] or 0
        comp_rate   = round(comp / total * 100, 1) if total > 0 else 0.0
        rows.append({
            "name": advisor.user.get_full_name(),
            "total": total,
            "completed": comp,
            "avg_rating": round(avg_r, 2),
            "rate": comp_rate,
        })
    rows.sort(key=lambda x: x["total"], reverse=True)

    period_label = period or "All Time"
    today_str = datetime.date.today().strftime("%Y-%m-%d")

    pdf = ReportPDF()
    pdf.report_header("Semester Comparison Report", "", period_label)

    pdf.section_heading("Advisor Performance Comparison")

    cols = [("Advisor", 70), ("Total Sessions", 30), ("Completed", 28), ("Avg Rating", 28), ("Rate %", 24)]
    pdf.table_header(cols)
    for i, r in enumerate(rows):
        pdf.table_row(
            [
                (r["name"], 70),
                (str(r["total"]), 30),
                (str(r["completed"]), 28),
                (str(r["avg_rating"]), 28),
                (f"{r['rate']}%", 24),
            ],
            alt=(i % 2 == 1),
        )
    pdf.ln(4)

    safe_period = period_label.replace(" ", "_")
    return _pdf_response(pdf, f"Semester_Comparison_{safe_period}_{today_str}.pdf")


# ─────────────────────────────────────────────────────────────────────────────
# 3. Student Report PDF
# ─────────────────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_reports_student_pdf(request):
    from rest_framework import status as drf_status
    from rest_framework.response import Response as DRFResponse

    student_id = request.GET.get("student_id", "").strip()
    period     = request.GET.get("period", "").strip()

    if not student_id:
        return DRFResponse({"error": "student_id is required."}, status=drf_status.HTTP_400_BAD_REQUEST)

    try:
        student = User.objects.get(id=student_id)
    except User.DoesNotExist:
        return DRFResponse({"error": "Student not found."}, status=drf_status.HTTP_404_NOT_FOUND)

    apts = Appointment.objects.filter(student=student)
    if period:
        try:
            year, month = period.split("-")
            apts = apts.filter(date__year=int(year), date__month=int(month))
        except (ValueError, AttributeError):
            period = ""

    total             = apts.count()
    completed         = apts.filter(status="completed").count()
    attendance_rate   = round(completed / total * 100, 1) if total > 0 else 0.0
    student_cancels   = apts.filter(status="cancelled", booked_by="Student Portal").count()
    advisor_cancels   = apts.filter(status="cancelled", booked_by="Advisor Portal").count()

    top_advisors = (
        apts.values("advisor__user__first_name", "advisor__user__last_name")
        .annotate(count=Count("id"))
        .order_by("-count")[:5]
    )

    reviews_qs = (
        apts.filter(feedback_rating__gt=0)
        .select_related("advisor__user")
        .order_by("-date")[:10]
    )

    period_label   = period or "All Time"
    student_uid    = getattr(student, "student_id", "") or str(student.id)
    program_name   = student.program.name if student.program else "N/A"

    pdf = ReportPDF()
    pdf.report_header("Student Report", "", period_label)

    # Student info
    pdf.section_heading("Student Information")
    pdf.kv_row("Name:", student.get_full_name(), alt=False)
    pdf.kv_row("Student ID:", student_uid, alt=True)
    pdf.kv_row("Email:", student.email, alt=False)
    pdf.kv_row("Program:", program_name, alt=True)
    pdf.ln(4)

    # Stats
    pdf.section_heading("Session Statistics")
    stats = [
        ("Total Bookings:", str(total)),
        ("Completed:", str(completed)),
        ("Attendance Rate:", f"{attendance_rate}%"),
        ("Student Cancellations:", str(student_cancels)),
        ("Advisor Cancellations:", str(advisor_cancels)),
    ]
    for i, (k, v) in enumerate(stats):
        pdf.kv_row(k, v, alt=(i % 2 == 1))
    pdf.ln(4)

    # Top advisors
    top_list = list(top_advisors)
    if top_list:
        pdf.section_heading("Most Booked Advisors")
        for i, row in enumerate(top_list):
            name = f"{row['advisor__user__first_name']} {row['advisor__user__last_name']}"
            pdf.kv_row(f"{i + 1}.  {name}", f"{row['count']} sessions", alt=(i % 2 == 1))
        pdf.ln(4)

    # Reviews
    reviews = list(reviews_qs)
    if reviews:
        pdf.section_heading("Feedback Written by Student")
        cols = [("Date", 30), ("Advisor", 65), ("Rating", 20), ("Comment", 65)]
        pdf.table_header(cols)
        for i, apt in enumerate(reviews):
            comment = (apt.feedback_comment or "")[:60]
            pdf.table_row(
                [
                    (str(apt.date), 30),
                    (apt.advisor.user.get_full_name(), 65),
                    (f"{apt.feedback_rating} / 5", 20),
                    (comment, 65),
                ],
                alt=(i % 2 == 1),
            )
        pdf.ln(4)

    safe_period = period_label.replace(" ", "_")
    return _pdf_response(pdf, f"Student_Report_{student_uid}_{safe_period}.pdf")


# ─────────────────────────────────────────────────────────────────────────────
# 4. Advisor Performance Report PDF
# ─────────────────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAuthenticated, IsManagerPermission])
def manager_reports_advisor_pdf(request):
    from rest_framework import status as drf_status
    from rest_framework.response import Response as DRFResponse

    advisor_id = request.GET.get("advisor_id", "").strip()
    period     = request.GET.get("period", "").strip()

    if not advisor_id:
        return DRFResponse({"error": "advisor_id is required."}, status=drf_status.HTTP_400_BAD_REQUEST)

    try:
        advisor = Advisor.objects.get(id=advisor_id)
    except Advisor.DoesNotExist:
        return DRFResponse({"error": "Advisor not found."}, status=drf_status.HTTP_404_NOT_FOUND)

    apts = Appointment.objects.filter(advisor=advisor)
    if period:
        try:
            year, month = period.split("-")
            apts = apts.filter(date__year=int(year), date__month=int(month))
        except (ValueError, AttributeError):
            period = ""

    total            = apts.count()
    completed        = apts.filter(status="completed").count()
    unique_students  = apts.values("student").distinct().count()
    avg_r            = apts.filter(feedback_rating__gt=0).aggregate(avg=Avg("feedback_rating"))["avg"] or 0
    completion_rate  = round(completed / total * 100, 1) if total > 0 else 0.0

    reviews_qs = (
        apts.filter(feedback_rating__gt=0)
        .select_related("student")
        .order_by("-date")[:10]
    )

    period_label = period or "All Time"

    pdf = ReportPDF()
    pdf.report_header("Advisor Performance Report", "", period_label)

    # Advisor info
    pdf.section_heading("Advisor Information")
    pdf.kv_row("Name:", advisor.user.get_full_name(), alt=False)
    pdf.kv_row("Email:", advisor.user.email, alt=True)
    if advisor.department:
        pdf.kv_row("Department:", advisor.department, alt=False)
    pdf.ln(4)

    # Stats
    pdf.section_heading("Performance Statistics")
    stats = [
        ("Total Sessions:", str(total)),
        ("Completed:", str(completed)),
        ("Unique Students Seen:", str(unique_students)),
        ("Average Rating:", f"{round(avg_r, 2)} / 5"),
        ("Completion Rate:", f"{completion_rate}%"),
    ]
    for i, (k, v) in enumerate(stats):
        pdf.kv_row(k, v, alt=(i % 2 == 1))
    pdf.ln(4)

    # Reviews received
    reviews = list(reviews_qs)
    if reviews:
        pdf.section_heading("Recent Reviews Received")
        cols = [("Date", 30), ("Student", 65), ("Rating", 20), ("Comment", 65)]
        pdf.table_header(cols)
        for i, apt in enumerate(reviews):
            comment = (apt.feedback_comment or "")[:60]
            pdf.table_row(
                [
                    (str(apt.date), 30),
                    (apt.student.get_full_name(), 65),
                    (f"{apt.feedback_rating} / 5", 20),
                    (comment, 65),
                ],
                alt=(i % 2 == 1),
            )
        pdf.ln(4)

    safe_name   = advisor.user.get_full_name().replace(" ", "_")
    safe_period = period_label.replace(" ", "_")
    return _pdf_response(pdf, f"Advisor_Report_{safe_name}_{safe_period}.pdf")
