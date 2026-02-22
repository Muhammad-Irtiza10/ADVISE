from django.contrib import admin
from .models import Feedback


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ('email', 'category', 'rating', 'timestamp', 'email_sent')
    list_filter = ('category', 'rating', 'timestamp', 'email_sent')
    search_fields = ('email', 'feedback', 'category')
    readonly_fields = ('timestamp', 'email_sent')
    ordering = ('-timestamp',)
    
    fieldsets = (
        ('User Information', {
            'fields': ('email',)
        }),
        ('Feedback Details', {
            'fields': ('category', 'rating', 'feedback')
        }),
        ('System Information', {
            'fields': ('timestamp', 'email_sent'),
            'classes': ('collapse',)
        }),
    )
