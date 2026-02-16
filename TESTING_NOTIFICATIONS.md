# Testing Email Notifications - Step by Step Guide

## Prerequisites
- Backend server running (`python manage.py runserver`)
- Frontend running (`npm run dev`)
- Logged in with a valid user account

---

## 🚀 EASIEST WAY: Use the Test Page UI (No Console Needed!)

1. **Log in to your account**
2. **Click "Test Notifications"** in the sidebar (flask icon 🧪)
3. **Test 1: Click "Send Test Email"** - Check your inbox!
4. **Test 2: Click "Load Courses"** - This fetches real Spring 2026 courses
5. **Select any course from the dropdown** - All courses shown have available seats
6. **Click "Run Full Test"** - This simulates a notification
7. **Check your email** - You should receive a notification!

That's it! No developer console needed, no typing course codes! 

---

## Alternative: Browser Developer Console Method

If you prefer using the browser console:

---

## 💻 How to Open Browser Developer Console (Optional)

If you want to use the console instead of the UI:

**Chrome/Edge:**
- Press `F12` on your keyboard
- OR Right-click anywhere → "Inspect" → Click "Console" tab
- OR Press `Ctrl + Shift + J` (Windows) / `Cmd + Option + J` (Mac)

**Firefox:**
- Press `F12` on your keyboard
- OR Right-click anywhere → "Inspect Element" → Click "Console" tab
- OR Press `Ctrl + Shift + K` (Windows) / `Cmd + Option + K` (Mac)

**Safari:**
- First enable Developer menu: Safari → Settings → Advanced → Show Develop menu 
- Press `Cmd + Option + C`
- OR Develop menu → Show JavaScript Console

---

## Test 1: Basic Email Configuration Test

This tests if emails can be sent successfully.

**Steps:**
1. Open your browser developer tools (F12) → Console tab
2. In the console, run:
```javascript
fetch('http://localhost:8000/api/flowchart/watchlist/test-email/', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
    'Content-Type': 'application/json'
  }
})
.then(r => r.json())
.then(data => console.log(data))
```

3. **Expected Result:** 
   - Console shows: `{message: "Test email sent to your@email.com"}`
   - Check your email inbox for a test notification

---

## Test 2: Watchlist Notification (Simulated Seat Opening)

This simulates a seat opening and sends real notifications.

### Step 2.1: Add a Course to Watchlist

1. Go to **Seat Availability** page
2. Find a course that **has available seats** (not full)
3. Note the course code (e.g., `CSC311` section `01`)
4. The section_key format is: `2026SP|CSC311|01`

### Step 2.2: Add to Watchlist via Browser Console

Since the UI only shows "Notify Me" for FULL courses, we'll add it manually:

```javascript
// Replace with your actual course details
const courseData = {
  term: "2026SP",
  course_code: "CSC311",
  section_number: "01",
  section_key: "2026SP|CSC311|01"
};

fetch('http://localhost:8000/api/flowchart/watchlist/add/', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(courseData)
})
.then(r => r.json())
.then(data => console.log('Added to watchlist:', data))
```

### Step 2.3: Simulate Seat Opening

Now simulate that a seat opened up in this course:

```javascript
fetch('http://localhost:8000/api/flowchart/watchlist/simulate-opening/', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    section_key: "2026SP|CSC311|01",  // Use your section_key
    term: "2026SP"
  })
})
.then(r => r.json())
.then(data => console.log('Simulation result:', data))
```

### Expected Result:
```json
{
  "message": "Simulation completed successfully",
  "section": "CSC311 01",
  "available_seats": 5,
  "notifications_sent": 1,
  "notifications_failed": 0,
  "notified_users": ["your@email.com"]
}
```

4. **Check your email** - You should receive an email notification about the seat opening!

---

## Test 3: Testing with a FULL Course (Real Scenario)

### Step 3.1: Find a Full Course

1. Go to **Seat Availability** page
2. Enable "Show full sections" toggle
3. Find a course that shows "0/30" (completely full)
4. Click the **"Notify Me"** bell icon
5. It should change to **"Watching"** with a BellOff icon

### Step 3.2: Wait for Real Seat Opening

**Option A: Automatic (Requires Cron Setup)**
- Set up a periodic task to call `/api/flowchart/watchlist/check/` every hour
- When a seat opens, you'll automatically get notified

**Option B: Manual Check**
```javascript
fetch('http://localhost:8000/api/flowchart/watchlist/check/', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ term: "2026SP" })
})
.then(r => r.json())
.then(data => console.log('Seat check result:', data))
```

---

## Quick Testing Script (Copy & Paste)

Replace the section details with an actual course that has seats:

```javascript
// === COMPLETE TEST SCRIPT ===

const TEST_SECTION = {
  term: "2026SP",
  course_code: "CSC311",  // Change this
  section_number: "01",    // Change this
  section_key: "2026SP|CSC311|01"  // Change this
};

const token = localStorage.getItem('access_token');

async function runNotificationTest() {
  console.log('🧪 Starting notification test...\n');
  
  // Step 1: Test email configuration
  console.log('📧 Step 1: Testing email configuration...');
  const emailTest = await fetch('http://localhost:8000/api/flowchart/watchlist/test-email/', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
  }).then(r => r.json());
  console.log('✅ Email test:', emailTest);
  
  // Step 2: Add to watchlist
  console.log('\n👁️ Step 2: Adding section to watchlist...');
  const addResult = await fetch('http://localhost:8000/api/flowchart/watchlist/add/', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(TEST_SECTION)
  }).then(r => r.json());
  console.log('✅ Added to watchlist:', addResult);
  
  // Step 3: Simulate seat opening
  console.log('\n🎭 Step 3: Simulating seat opening...');
  const simResult = await fetch('http://localhost:8000/api/flowchart/watchlist/simulate-opening/', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ section_key: TEST_SECTION.section_key, term: TEST_SECTION.term })
  }).then(r => r.json());
  console.log('✅ Simulation result:', simResult);
  
  console.log('\n✨ Test complete! Check your email inbox.');
}

runNotificationTest();
```

---

## Troubleshooting

### No email received?

1. **Check spam folder** - Gmail might filter it
2. **Verify email in database:**
   ```python
   python manage.py shell
   from django.contrib.auth import get_user_model
   User = get_user_model()
   user = User.objects.get(username='your_username')
   print(f"Email: {user.email}")
   ```

3. **Check backend logs** for SMTP errors

### "Cannot simulate opening - section is currently FULL"?

- You need to use a section that **has available seats**
- Find a course with "5/30" or similar (not "0/30")

### Authentication errors?

- Make sure you're logged in
- Check if token exists: `localStorage.getItem('access_token')`

---

## Email Configuration Details

The system uses Gmail SMTP:
- **Email:** autoadvise6@gmail.com
- **Service:** Gmail SMTP (smtp.gmail.com:587)
- **Security:** TLS encryption

The email template includes:
- Course code and section number
- Number of available seats
- Direct link to course registration (placeholder)
- Advise system branding
