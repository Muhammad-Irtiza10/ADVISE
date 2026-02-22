# Schedule & Seat Availability - Admin Guide

## ✅ What Was Implemented

### Option 1 + 2: Smart Snapshot Storage
- **Only saves snapshots when availability changes** (prevents duplicate records)
- **Auto-cleanup**: Removes snapshots older than 30 days
- **Result**: Efficient database usage, no bloat

### Admin-Configurable Terms
Admins can add new terms (Fall 2027, Spring 2028, etc.) through Django Admin without touching code.

---

## 📝 How to Add a New Term (e.g., Fall 2027)

### Option 1: Django Admin Interface (Recommended)

1. **Access Django Admin**
   ```
   http://localhost:8000/admin/
   ```

2. **Navigate to Term Configurations**
   - Click on **"Schedule"** section
   - Click on **"Term Configurations"**

3. **Add New Term**
   - Click **"ADD TERM CONFIGURATION"** button
   - Fill in the form:
     ```
     Term Code: 2027FA
     Term Name: Fall 2027
     Schedule URL: https://banner.aurak.ac.ae/PROD/ar_ara_web_full_pr.p_view_web_page
     Is Active: ✓ (checked)
     Start Date: 2027-09-01 (optional)
     End Date: 2027-12-31 (optional)
     ```

4. **Save**
   - Click **"SAVE"**
   - The new term will immediately appear in the frontend

### Option 2: Management Command

Create a custom management command or use Django shell:

```bash
python manage.py shell
```

```python
from schedule.models import TermConfiguration
from datetime import date

TermConfiguration.objects.create(
    term_code='2027FA',
    term_name='Fall 2027',
    schedule_url='https://banner.aurak.ac.ae/PROD/ar_ara_web_full_pr.p_view_web_page',
    is_active=True,
    start_date=date(2027, 9, 1),
    end_date=date(2027, 12, 31)
)
```

---

## 🔄 How Seat Checking Works

### Smart Snapshot Creation
1. **Fetch latest schedule** from AURAK URL
2. **Compare with previous snapshots** (last 2 hours)
3. **Only save if availability changed** ✅
4. **Detect seat openings**: Full → Available
5. **Send email notifications** to watching students
6. **Auto-cleanup**: Delete snapshots older than 30 days

### Example Flow
```
Hour 1: CSC 201-001 has 0/30 seats → Snapshot created
Hour 2: CSC 201-001 has 0/30 seats → No snapshot (no change)
Hour 3: CSC 201-001 has 1/30 seats → Snapshot created + Email sent
Hour 4: CSC 201-001 has 1/30 seats → No snapshot (no change)
```

**Result**: Only 2 snapshots instead of 4 ✅

---

## 📊 Database Models

### TermConfiguration
- Stores term details and schedule URLs
- Admins can add/edit through Django admin
- Active terms appear in frontend dropdown

### SeatWatchlist
- Students' watched sections
- Tracks notification status

### SeatSnapshot
- Historical seat availability
- Only created when availability changes
- Auto-deleted after 30 days

---

## 🎯 API Endpoints

### Get Active Terms
```
GET /api/schedule/terms/
```

### Watchlist Management
```
POST   /api/schedule/watchlist/add/
DELETE /api/schedule/watchlist/remove/<section_key>/
GET    /api/schedule/watchlist/
```

### Seat History
```
GET /api/schedule/seat-history/<section_key>/?hours=24
```

---

## 🚀 Quick Start for Admins

1. **Add a new term** (Django Admin or shell)
2. **Students select the term** in Seat Availability page
3. **Students add courses to watchlist**
4. **System checks for seat openings** (scheduled task)
5. **Students get email notifications** when seats open

---

## 📋 Checklist for Adding New Term

- [ ] Get the schedule URL from AURAK IT department
- [ ] Add term via Django Admin
- [ ] Set `is_active = True`
- [ ] Verify term appears in frontend dropdown
- [ ] Test seat checking for the new term
- [ ] Monitor snapshot creation (should only save changes)

---

## 💡 Tips

- **URL Format**: Make sure the schedule URL is correct for the specific term
- **Term Code**: Use consistent format (YYYYTT where TT = SP/FA/SU)
- **Active Status**: Only active terms appear in frontend
- **Cleanup**: Runs automatically with each seat check
- **Storage**: Efficient - only stores changes, not duplicates

---

## 🔧 Maintenance

### Check Database Size
```sql
SELECT term, COUNT(*) as snapshot_count 
FROM schedule_seatsnapshot 
GROUP BY term;
```

### Manual Cleanup (if needed)
```python
from schedule.seat_checker import cleanup_old_snapshots
deleted = cleanup_old_snapshots(days=30)
print(f"Deleted {deleted} old snapshots")
```
