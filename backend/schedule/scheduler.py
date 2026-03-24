"""
Background scheduler for seat availability checks.

Uses APScheduler to automatically check for seat openings every 5 minutes
and send notifications to watching students.
"""
import logging
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from django.utils import timezone

logger = logging.getLogger(__name__)

# Global scheduler instance
scheduler = None


def run_seat_check():
    """
    Execute seat availability check for all active terms.
    Called automatically by scheduler.
    """
    try:
        from django.db import connections
        from .models import TermConfiguration
        from .seat_checker import check_seat_openings_for_term
        from .views import fetch_schedule_from_aurak
        
        # Ensure database connection is fresh
        connections.close_all()
        
        # Get all active terms
        active_terms = TermConfiguration.objects.filter(is_active=True)
        
        if not active_terms.exists():
            logger.warning("[SCHEDULER] No active terms found. Skipping seat check.")
            return
        
        total_results = {
            'terms_checked': 0,
            'total_snapshots': 0,
            'total_opened': 0,
            'total_notifications': 0,
            'total_failures': 0,
        }
        
        timestamp = timezone.now().strftime("%Y-%m-%d %H:%M:%S")
        logger.info(f"[SCHEDULER] {timestamp} - Starting seat availability check for {active_terms.count()} terms")
        
        for term in active_terms:
            try:
                results = check_seat_openings_for_term(
                    term_code=term.term_code,
                    fetch_schedule_func=fetch_schedule_from_aurak
                )
                
                total_results['terms_checked'] += 1
                total_results['total_snapshots'] += results['snapshots_created']
                total_results['total_opened'] += results['opened_sections']
                total_results['total_notifications'] += results['notifications_sent']
                total_results['total_failures'] += results['notifications_failed']
                
                logger.info(
                    f"[SCHEDULER] {term.term_name} ({term.term_code}): "
                    f"Snapshots={results['snapshots_created']}, "
                    f"Opened={results['opened_sections']}, "
                    f"Sent={results['notifications_sent']}, "
                    f"Failed={results['notifications_failed']}"
                )
                
            except Exception as e:
                logger.error(f"[SCHEDULER] Error checking {term.term_name}: {str(e)}")
        
        # Log summary
        logger.info(
            f"[SCHEDULER] Completed: Terms={total_results['terms_checked']}, "
            f"Snapshots={total_results['total_snapshots']}, "
            f"Opened={total_results['total_opened']}, "
            f"Notified={total_results['total_notifications']}, "
            f"Failed={total_results['total_failures']}"
        )
        
    except Exception as e:
        logger.error(f"[SCHEDULER] Fatal error in run_seat_check: {str(e)}", exc_info=True)


def start_scheduler():
    """
    Start the background scheduler for seat checks.
    Called automatically when Django app is ready.
    
    Checks run every 5 minutes (can be adjusted by changing interval_minutes).
    """
    global scheduler
    
    # Avoid starting scheduler multiple times during development (runserver reloads)
    if scheduler is not None and scheduler.running:
        logger.info("[SCHEDULER] Scheduler already running, skipping restart")
        return
    
    try:
        scheduler = BackgroundScheduler()
        
        # Add job: run seat check every 5 minutes
        scheduler.add_job(
            run_seat_check,
            trigger=IntervalTrigger(minutes=5),
            id='seat_check_job',
            name='Seat Availability Checker',
            replace_existing=True,  # Replace if job already exists
            max_instances=1,  # Prevent overlapping runs
        )
        
        scheduler.start()
        
        logger.info(
            "[SCHEDULER] ✅ Background scheduler started successfully!\n"
            "           📅 Job: Seat Availability Checker\n"
            "           ⏱️  Interval: Every 5 minutes\n"
            "           🔍 Check active terms for seat openings"
        )
        
    except Exception as e:
        logger.error(f"[SCHEDULER] ❌ Failed to start scheduler: {str(e)}", exc_info=True)


def stop_scheduler():
    """
    Stop the background scheduler gracefully.
    Called during Django shutdown.
    """
    global scheduler
    
    if scheduler is not None and scheduler.running:
        try:
            scheduler.shutdown(wait=False)
            logger.info("[SCHEDULER] ✅ Scheduler stopped")
        except Exception as e:
            logger.error(f"[SCHEDULER] Error stopping scheduler: {str(e)}")
