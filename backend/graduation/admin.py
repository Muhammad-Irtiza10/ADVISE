from django.contrib import admin
from .models import DegreeRequirements


@admin.register(DegreeRequirements)
class DegreeRequirementsAdmin(admin.ModelAdmin):
    list_display = ["major", "major_display", "total_credits_required", "num_categories"]
    list_display_links = ["major", "major_display"]
    search_fields = ["major", "major_display"]
    fields = ("major", "major_display", "total_credits_required", "categories")

    def num_categories(self, obj):
        return len(obj.categories) if obj.categories else 0
    num_categories.short_description = "# Categories"
