"""
Graduation / Degree Requirements Models
"""

from django.db import models


class DegreeRequirements(models.Model):
    """
    Stores the degree requirement breakdown for each major as a dynamic
    list of categories. Supports any number of categories per major.

    Each category in `categories` is a dict with at minimum:
        {
            "label": str,           # displayed in the UI
            "type": str,            # gen_ed | school_req | major_core | free_elective
            "required_credits": int,
            "courses": [str, ...],  # specific course codes (optional for free_elective)
        }

    Optional per-type keys:
        gen_ed:      "placeholder_credits" (int)  – open-slot credits counted from
                                                    any course not claimed by other categories
        major_core:  "tech_elective_pool"  (list) – pool of eligible tech elective codes
                     "tech_elective_cap"   (int)  – max credits from pool that count

    Assignment priority follows the order of categories in the list.
    The `free_elective` type is a catch-all for any remaining credits.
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
    total_credits_required = models.IntegerField(
        default=0,
        help_text="Total degree credits (sum of all categories)"
    )
    categories = models.JSONField(
        default=list,
        help_text="Ordered list of category dicts. See class docstring for structure.",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Degree Requirements"
        verbose_name_plural = "Degree Requirements"
        ordering = ["major"]

    def __str__(self):
        return f"{self.major} – {self.major_display} ({self.total_credits_required} cr)"
