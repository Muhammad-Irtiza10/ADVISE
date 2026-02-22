"""
Schedule Admin Configuration
"""
from django.contrib import admin
from .models import TermConfiguration, SeatWatchlist, SeatSnapshot


@admin.register(TermConfiguration)
class TermConfigurationAdmin(admin.ModelAdmin):
    list_display = ('term_code', 'term_name', 'is_active', 'start_date', 'end_date', 'created_at')
    list_filter = ('is_active', 'created_at')
    search_fields = ('term_code', 'term_name')
    readonly_fields = ('created_at', 'updated_at')
    
    fieldsets = (
        ('Term Details', {
            'fields': ('term_code', 'term_name', 'is_active')
        }),
        ('Schedule Configuration', {
            'fields': ('schedule_url',),
            'description': 'URL to fetch schedule data from AURAK system'
        }),
        ('Term Dates', {
            'fields': ('start_date', 'end_date'),
            'classes': ('collapse',)
        }),
        ('Metadata', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(SeatWatchlist)
class SeatWatchlistAdmin(admin.ModelAdmin):
    list_display = ('user', 'course_code', 'section_number', 'term', 'is_notified', 'created_at')
    list_filter = ('term', 'is_notified', 'created_at')
    search_fields = ('user__email', 'course_code', 'section_number', 'section_key')
    readonly_fields = ('created_at', 'updated_at')
    date_hierarchy = 'created_at'
    
    fieldsets = (
        ('Section Details', {
            'fields': ('user', 'term', 'course_code', 'section_number', 'section_key')
        }),
        ('Notification Status', {
            'fields': ('is_notified', 'last_notified_at')
        }),
        ('Metadata', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(SeatSnapshot)
class SeatSnapshotAdmin(admin.ModelAdmin):
    list_display = ('term', 'section_key', 'available_seats', 'is_full', 'snapshot_time')
    list_filter = ('term', 'is_full', 'snapshot_time')
    search_fields = ('section_key',)
    readonly_fields = ('snapshot_time',)
    date_hierarchy = 'snapshot_time'
