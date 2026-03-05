"""
Graduation / Degree Requirements Models
"""

from django.db import models


class DegreeRequirements(models.Model):
    """
    Stores the degree requirement breakdown for each major.
    Used to calculate Degree Progress bar percentages.

    Four categories (matching the 4 progress bars in the UI):
      1. gen_ed       – University General Education Requirements
      2. school_req   – School / College Requirements (e.g. School of Engineering)
      3. major_core   – Program Core Courses
      4. free_elective – Free Electives (any course; detected from transcript)

    Technical electives are part of the major_core category:
      - major_tech_elective_courses  = pool of eligible courses to choose from
      - major_tech_elective_credits  = how many credits the student must earn from that pool
      These are combined with major_core_courses to form the "Major Courses" bar.

    Gen Ed placeholder credits:
      Some Gen Ed slots are open (e.g. "any Social Sciences course").
      gen_ed_placeholder_credits captures those credits.
      They are satisfied by any completed course not claimed by school_req or major categories.
    """

    major = models.CharField(
        max_length=10,
        unique=True,
        help_text="Program code: CS, CE, SE, etc."
    )
    major_display = models.CharField(
        max_length=100,
        blank=True,
        help_text="Full program name, e.g. Computer Science"
    )

    # ── Category 1: General Education ──────────────────────────────────────────
    gen_ed_label = models.CharField(
        max_length=80,
        default="General Education",
        help_text="Label shown on the progress bar"
    )
    gen_ed_credits_required = models.IntegerField(
        default=0,
        help_text="Total Gen Ed credits required"
    )
    gen_ed_courses = models.JSONField(
        default=list,
        help_text=(
            "List of specific course codes that satisfy Gen Ed. "
            "Use OR alternatives as a nested list: ['ARAB 101', ['PHIL 100', 'ENGL 200']]"
        )
    )
    gen_ed_placeholder_credits = models.IntegerField(
        default=0,
        help_text=(
            "Credits in Gen Ed filled by open-category courses "
            "(e.g. 'any Social Sciences course'). "
            "These count toward Gen Ed when a completed course is not in the other lists."
        )
    )

    # ── Category 2: School / College Requirements ───────────────────────────────
    school_req_label = models.CharField(
        max_length=80,
        default="School Requirements",
        help_text="Label shown on the progress bar"
    )
    school_req_credits_required = models.IntegerField(default=0)
    school_req_courses = models.JSONField(
        default=list,
        help_text="List of course codes for school/college requirements"
    )

    # ── Category 3: Major / Program Courses ────────────────────────────────────
    major_label = models.CharField(
        max_length=80,
        default="Major Courses",
        help_text="Label shown on the progress bar"
    )
    major_credits_required = models.IntegerField(
        default=0,
        help_text="Total Major credits required (core + tech electives)"
    )
    major_core_courses = models.JSONField(
        default=list,
        help_text="List of required core course codes for the major/program"
    )
    major_tech_elective_courses = models.JSONField(
        default=list,
        help_text="Pool of eligible technical elective course codes"
    )
    major_tech_elective_credits = models.IntegerField(
        default=0,
        help_text="How many credits from the tech elective pool are required"
    )

    # ── Category 4: Free Electives ─────────────────────────────────────────────
    elective_label = models.CharField(
        max_length=80,
        default="Electives",
        help_text="Label shown on the progress bar"
    )
    free_elective_credits_required = models.IntegerField(
        default=0,
        help_text="Total free elective credits required (any course)"
    )

    # ── Totals ──────────────────────────────────────────────────────────────────
    total_credits_required = models.IntegerField(
        default=0,
        help_text="Total degree credits (sum of all four categories)"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Degree Requirements"
        verbose_name_plural = "Degree Requirements"
        ordering = ["major"]

    def __str__(self):
        return f"{self.major} – {self.major_display} ({self.total_credits_required} cr)"
