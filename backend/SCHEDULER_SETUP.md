# Automatic Seat Availability Checker - APScheduler Setup

## What Was Implemented

You now have **automatic, background seat checking** running every **5 minutes** without any manual intervention.

### Changes Made

1. **Added APScheduler dependency**
   - `requirements.txt`: Added `apscheduler==3.10.4`
   - Already installed in your venv

2. **Created scheduler module** (`backend/schedule/scheduler.py`)
   - `run_seat_check()`: Executes the check for all active terms
   - `start_scheduler()`: Initializes APScheduler with 5-minute interval
   - Includes comprehensive logging for debugging

3. **Integrated into Django startup** (`backend/schedule/apps.py`)
   - Scheduler auto-starts when Django boots
   - Handles Windows dev-mode reload issues
   - Graceful shutdown on process termination

---

## How It Works

### Timeline

```
🚀 Django Start
    ↓
📡 ScheduleConfig.ready() is called
    ↓
🔄 APScheduler initializes
    ↓
⏱️  Job created: "Seat Availability Checker"
    ↓
📅 Runs automatically every 5 minutes
```

### Each Run (Every 5 Minutes)

1. **Fetch** all active terms from database
2. **For each term:**
   - Download current schedule from AURAK
   - Compare with snapshots from last 2 hours
   - Detect seat openings (FULL → AVAILABLE)
   - Send emails to watching students
   - Log results
3. **Cleanup** old snapshots (>30 days)

---

## How to Verify It's Running

### Option 1: Check Django Console (Best)

When you run the backend, look for initialization message:

```
[SCHEDULER] ✅ Background scheduler started successfully!
           📅 Job: Seat Availability Checker
           ⏱️  Interval: Every 5 minutes
           🔍 Check active terms for seat openings
```

Look for periodic logs every 5 minutes:
```
[SCHEDULER] 2026-03-24 14:35:15 - Starting seat availability check for 1 terms
[SCHEDULER] Spring 2026 (2026SP): Snapshots=3, Opened=0, Sent=0, Failed=0
[SCHEDULER] Completed: Terms=1, Snapshots=3, Opened=0, Notified=0, Failed=0
```

### Option 2: Django Admin - Watch SeatSnapshot Growth

1. Go to `http://localhost:8000/admin/`
2. Login with superuser
3. Go to **Schedule → Seat Snapshots**
4. Every 5 minutes, new snapshots will appear (if availability changed)

### Option 3: Database Query

```bash
# From Django shell
python manage.py shell

>>> from schedule.models import SeatSnapshot
>>> from django.utils import timezone
>>> from datetime import timedelta
>>> 
>>> # Check for snapshots from last 5 minutes
>>> now = timezone.now()
>>> recent = SeatSnapshot.objects.filter(snapshot_time__gte=now - timedelta(minutes=5))
>>> recent.count()
# Should increase every 5 minutes if there are changes
```

---

## Configuration

### Change Check Interval

Edit `backend/schedule/scheduler.py`, line ~91:

```python
scheduler.add_job(
    run_seat_check,
    trigger=IntervalTrigger(minutes=5),  # ← Change this number
    ...
)
```

**Recommended intervals:**
- **3 minutes**: Very responsive, higher server load
- **5 minutes**: (current) Good balance
- **10 minutes**: Lower load, less responsive
- **15 minutes**: Minimal load, slower detection

### Disable Scheduler (Keep Manual Only)

Edit `backend/schedule/apps.py`:

```python
def ready(self):
    """Initialize scheduler when app is ready."""
    # from .scheduler import start_scheduler  # Comment this out
    # start_scheduler()
    pass
```

---

## Under The Hood

### Scheduler Details

| Property | Value |
|----------|-------|
| **Type** | BackgroundScheduler (in-process) |
| **Trigger** | IntervalTrigger (5 minutes) |
| **Max Instances** | 1 (prevents overlapping runs) |
| **On Startup** | Immediate first run after initialization |
| **On Django Shutdown** | Auto-stops gracefully |

### Database Connections

- Each run opens fresh DB connection via `connections.close_all()`
- Prevents connection pool exhaustion on long-running servers

### Error Handling

- Errors in individual terms are logged but don't stop other terms from checking
- Fatal errors are logged with full traceback
- Scheduler continues running even if one check fails

---

## Logging

Enable detailed scheduler logging in `backend/advise_project/settings.py`:

```python
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
        },
    },
    'loggers': {
        'schedule': {
            'handlers': ['console'],
            'level': 'DEBUG',
        },
    },
}
```

---

## Advantages Now That It's Automatic

✅ **No manual cron setup needed** - Works on Windows, Mac, Linux  
✅ **5-minute latency** - Students notified within ~5 min of seat opening  
✅ **Runs on every server boot** - Automatically restarts if server crashes  
✅ **Graceful shutdown** - Cleans up when Django stops  
✅ **Comprehensive logging** - Easy to debug and monitor  
✅ **Zero infrastructure** - No Redis, RabbitMQ, or external services needed  

---

## Potential Issues & Solutions

| Issue | Solution |
|-------|----------|
| Scheduler stops after `runserver` crash | Restart Django, scheduler will auto-start |
| Multiple scheduler instances on Windows | Already handled by `RUN_MAIN` check in apps.py |
| High database load from frequent checks | Reduce interval from 5 to 10+ minutes |
| Gmail rate limits (500 emails/day free) | Upgrade to workspace Gmail or use different email service |
| AURAK site changes table structure | HTML parser breaks, must update `fetch_schedule_from_aurak()` |
| Missing active terms | Add terms in Django Admin → Schedule → Term Configurations |

---

## Production Deployment

When deploying to Render.com:

1. APScheduler included in `requirements.txt` ✅
2. Runs automatically in production ✅
3. No extra configuration needed ✅

**Note:** For high-traffic production:
- Consider switching to **Celery + Redis** for better scalability
- APScheduler is perfect for small/medium deployments (<10k users)

---

## Next Steps

1. ✅ **Verify scheduler started** (check console output)
2. **Wait 5 minutes** and observe snapshot creation in database
3. **Test email flow:**
   - Manually add a course to watchlist: `python manage.py shell`
   - Create a `SeatWatchlist` entry
   - Next scheduler run will check and send email
4. **Optional:** Adjust interval based on server load

---

## Manual Override: Run Right Now

```bash
# To run seat check immediately
python manage.py check_seats --all
```

This bypasses the scheduler and runs once.
