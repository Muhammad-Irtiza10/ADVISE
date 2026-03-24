from django.apps import AppConfig
import logging

logger = logging.getLogger(__name__)


class ScheduleConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'schedule'
    
    def ready(self):
        """Initialize scheduler when app is ready."""
        import os
        
        # Only start scheduler in the main process
        # On Windows, runserver reloads cause issues, so we check RUN_MAIN env var
        if os.environ.get('RUN_MAIN') == 'true' or os.name != 'nt':
            from .scheduler import start_scheduler
            start_scheduler()
