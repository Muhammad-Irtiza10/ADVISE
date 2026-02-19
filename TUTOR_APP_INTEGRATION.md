# Tutor Services Integration Guide

## Overview

The ADVISE system integrates with your separate Tutor App to provide tutoring services to students. The integration fetches real-time stats and featured tutors from the Tutor App's backend.

---

## How It Works

### ADVISE Tutor Services Tab:
1. **Displays real stats** (active tutors, sessions completed) from Tutor App API
2. **Shows featured tutors** (top-rated tutors) from Tutor App database
3. **Redirects students** to Tutor App for booking sessions

### APIs Used:
- `GET /api/catalog/stats/` - Fetch tutor/session statistics
- `GET /api/catalog/tutors/` - Fetch list of tutors with ratings

### Authentication:
- **No shared login** - Students use separate credentials for each app
- ADVISE → Tutor App: Read-only public data (no authentication required)
- Students redirected to Tutor App login page for booking

---

## Setup Instructions

### Step 1: Enable CORS in Tutor App Backend (For Production Only)

**Current Status:** ✅ Not needed for local development since tutor app is deployed on Render.

**When ADVISE is deployed to production**, you'll need to add ADVISE's URL to tutor backend CORS:

**On Render Dashboard:**
1. Go to tutor backend service
2. Environment → Add/Update `CORS_ALLOWED_ORIGINS`
3. Add ADVISE production URL (e.g., `https://advise-app.onrender.com`)

**OR if running tutor app locally for testing:**

**File:** `aurak-tutoring-center/config/settings.py`

```python
# CORS Configuration
CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8080",  # Add ADVISE frontend
    "http://127.0.0.1:8080",  # Add ADVISE frontend
]
```

### Step 2: Restart Tutor App Backend

**Not needed!** The integration now uses the deployed Render URLs, so you don't need to run the tutor app locally.

### Step 3: Test the Integration

1. **Only start ADVISE** (tutor app is already live on Render):
   ```bash
   # Terminal 1 - ADVISE Backend
   cd transcript-map/backend
   python manage.py runserver
   
   # Terminal 2 - ADVISE Frontend
   cd transcript-map/frontend
   npm run dev
   ```

2. Open ADVISE: http://localhost:8080
3. Navigate to **Tutor Services** tab
4. You should see:
   - Real tutor/session stats from production
   - Featured tutors from production database
   - "Book a Session" buttons opening: https://aurak-tutoring-frontend.onrender.com

---

## Configuration

### Current Setup (Using Render Deployment)

**ADVISE TutorServices.tsx:**
```typescript
const TUTOR_APP_URL = "https://aurak-tutoring-frontend.onrender.com";         // Tutor frontend
const TUTOR_API_URL = "https://aurak-tutoring-backend.onrender.com";          // Tutor backend
```

**Advantages:**
- ✅ No need to run tutor app locally
- ✅ Fetches real production data
- ✅ Students can immediately book sessions

### For Local Development (Optional)

If you want to test with local tutor app:

```typescript
const TUTOR_APP_URL = "http://localhost:5173";
const TUTOR_API_URL = "http://127.0.0.1:8000";
```

### For University Domain (Future)

When you deploy both apps, update these URLs:

**File:** `transcript-map/frontend/src/pages/TutorServices.tsx`

```typescript
// Update to production URLs
const TUTOR_APP_URL = "https://aurak-tutoring-frontend.onrender.com";
const TUTOR_API_URL = "https://aurak-tutoring-backend.onrender.com";
```

**Don't forget:** Update CORS in Tutor App backend with ADVISE production URL.

---

## API Reference

### 1. Get Statistics

**Endpoint:** `GET /api/catalog/stats/`

**Response:**
```json
{
  "tutors": 48,
  "sessions": 1280,
  "subjects": 36
}
```

**Used for:** Displaying tutor count, sessions completed stats

---

### 2. Get Tutors List

**Endpoint:** `GET /api/catalog/tutors/`

**Response:**
```json
[
  {
    "id": 101,
    "name": "Omar Nassar",
    "email": "omar@aurak.edu",
    "bio": "Calculus specialist and exam coach.",
    "avg_rating": "4.80",
    "experience_years": 3
  }
]
```

**Used for:** Displaying featured (top-rated) tutors

**Notes:** 
- ADVISE sorts by `avg_rating` descending
- Displays top 4 tutors as "Featured"

---

## Troubleshooting

### Issue: Stats/Tutors Not Loading

**Symptoms:**
- Tutor Services tab shows "No featured tutors available"
- Stats show default values (500+, 10,000+)

**Solutions:**
1. Check if Tutor App is accessible:
   - Visit: https://aurak-tutoring-frontend.onrender.com
   - If shows "503 Service Unavailable", wait 60 seconds (Render free tier wakes from sleep)
2. Check browser console for errors
3. Test APIs directly:
   - Visit: https://aurak-tutoring-backend.onrender.com/api/catalog/stats/
   - Visit: https://aurak-tutoring-backend.onrender.com/api/catalog/tutors/
4. Check Render deployment status at: https://dashboard.render.com

---

### Issue: CORS Error in Browser Console

**Error Message:**
```
Access to fetch at 'https://aurak-tutoring-backend.onrender.com/api/catalog/stats/' 
from origin 'http://localhost:8080' has been blocked by CORS policy
```

**Solution:**
1. **For local ADVISE development:** Render deployment should accept requests from any origin
2. **When ADVISE is deployed:** Add ADVISE production URL to tutor backend's CORS settings on Render
3. **Check Render logs:** Go to tutor backend dashboard → Logs tab for CORS errors

---

### Issue: Buttons Don't Open Tutor App

**Symptoms:**
- Clicking "Book a Session" does nothing
- Or opens wrong page

**Solution:**
1. Check if Tutor App is accessible: https://aurak-tutoring-frontend.onrender.com
2. Wait 60 seconds if you see "503" (Render wakes from sleep)
3. Check browser's popup blocker (may be blocking new tabs)
4. Verify URLs in TutorServices.tsx are correct

---

## Future Enhancements

### Shared Authentication (Optional)

If you want students to use the same login for both apps:

**Option 1: JWT Token Sharing**
- ADVISE passes token to Tutor App via URL parameter
- Tutor App validates token against ADVISE backend
- Requires backend coordination

**Option 2: OAuth/SSO**
- Implement university-wide single sign-on
- Both apps authenticate against same identity provider
- More complex but professional solution

**Current Approach:** Separate logins (simpler, independent systems)

---

## Summary

✅ **What ADVISE does:**
- Fetches public stats/tutors from Tutor App API
- Displays featured tutors to students
- Redirects to Tutor App for booking

✅ **What you need to do:**
1. Enable CORS in Tutor App backend (add ADVISE URLs)
2. Keep both apps running during development
3. Update URLs when deploying to production

✅ **No shared data:**
- Each app has its own database
- Each app has its own authentication
- ADVISE only reads public tutor information

---

**Integration Status:** ✅ Implemented  
**Last Updated:** February 19, 2026
