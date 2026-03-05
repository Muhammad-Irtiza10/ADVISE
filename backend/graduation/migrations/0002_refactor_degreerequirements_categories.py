"""
Migration: Refactor DegreeRequirements to use a single `categories` JSONField
instead of the previous 14 fixed category-specific fields.

This supports any number of categories per major (e.g. CS has 4, CE has 3).
"""

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("graduation", "0001_initial"),
    ]

    operations = [
        # Remove all old fixed-category fields
        migrations.RemoveField(model_name="degreerequirements", name="gen_ed_label"),
        migrations.RemoveField(model_name="degreerequirements", name="gen_ed_credits_required"),
        migrations.RemoveField(model_name="degreerequirements", name="gen_ed_courses"),
        migrations.RemoveField(model_name="degreerequirements", name="gen_ed_placeholder_credits"),
        migrations.RemoveField(model_name="degreerequirements", name="school_req_label"),
        migrations.RemoveField(model_name="degreerequirements", name="school_req_credits_required"),
        migrations.RemoveField(model_name="degreerequirements", name="school_req_courses"),
        migrations.RemoveField(model_name="degreerequirements", name="major_label"),
        migrations.RemoveField(model_name="degreerequirements", name="major_credits_required"),
        migrations.RemoveField(model_name="degreerequirements", name="major_core_courses"),
        migrations.RemoveField(model_name="degreerequirements", name="major_tech_elective_courses"),
        migrations.RemoveField(model_name="degreerequirements", name="major_tech_elective_credits"),
        migrations.RemoveField(model_name="degreerequirements", name="elective_label"),
        migrations.RemoveField(model_name="degreerequirements", name="free_elective_credits_required"),
        # Add the new flexible JSON field
        migrations.AddField(
            model_name="degreerequirements",
            name="categories",
            field=models.JSONField(
                default=list,
                help_text="Ordered list of category dicts. See DegreeRequirements docstring for structure.",
            ),
        ),
    ]
