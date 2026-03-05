from django.contrib import admin
from .models import DegreeRequirements


@admin.register(DegreeRequirements)
class DegreeRequirementsAdmin(admin.ModelAdmin):
    list_display = [
        "major", "major_display", "gen_ed_credits_required",
        "school_req_credits_required", "major_credits_required",
        "free_elective_credits_required", "total_credits_required"
    ]
    list_display_links = ["major", "major_display"]
    search_fields = ["major", "major_display"]
    fieldsets = (
        ("Program", {
            "fields": ("major", "major_display", "total_credits_required")
        }),
        ("1 – General Education", {
            "fields": (
                "gen_ed_label", "gen_ed_credits_required",
                "gen_ed_courses", "gen_ed_placeholder_credits"
            )
        }),
        ("2 – School / College Requirements", {
            "fields": ("school_req_label", "school_req_credits_required", "school_req_courses")
        }),
        ("3 – Major / Program Courses", {
            "fields": (
                "major_label", "major_credits_required",
                "major_core_courses",
                "major_tech_elective_courses", "major_tech_elective_credits"
            )
        }),
        ("4 – Electives", {
            "fields": ("elective_label", "free_elective_credits_required")
        }),
    )
