# Teaser Feature Handoff

## Scope Covered
This document summarizes the files involved for the teaser flow around:
- Seat Availability page
- My Schedule (Schedule Results) page
- Public watchlist for teaser users
- Production deployment fixes related to teaser access and API calls

## New Files Added For Teaser Work

### Frontend
- frontend/src/components/layout/TeaserLayout.tsx
  - Added teaser-specific page shell and notice banner.
  - Used by the teaser routes under /teaser.

- frontend/vercel.json
  - Added SPA rewrite so direct links like /teaser and /teaser/schedule-results do not return 404 on Vercel.

### Backend
- backend/schedule/migrations/0003_publicseatwatchlist.py
  - Added DB migration for PublicSeatWatchlist used by unauthenticated teaser users.

## Existing Files Edited For Teaser Work

### Frontend Routing and Pages
- frontend/src/App.tsx
  - Added teaser route group:
    - /teaser/seat-availability
    - /teaser/schedule-results
  - Wired TeaserLayout into routing.

- frontend/src/pages/SeatAvailability.tsx
  - Added teaser mode detection from URL.
  - Added teaser watchlist dialog (email capture) and submit action.
  - Connected teaser watchlist action to backend public endpoint.
  - Added teaser-aware navigation to schedule results.
  - Added advisor and teaser handling logic for schedule generation flow.

- frontend/src/pages/ScheduleResults.tsx
  - Added teaser mode detection.
  - Added teaser-aware back navigation to seat availability.
  - Enabled clear schedules behavior for teaser mode.

### Frontend Services and Data Loading
- frontend/src/services/scheduleService.ts
  - Replaced localhost assumptions with VITE_API_URL-based API base.
  - Switched terms and courses fetch to backend endpoints used in production.
  - Added retry and exponential backoff to reduce Render cold-start failures.
  - Kept mock fallback behavior limited to development mode only.

- frontend/src/contexts/ScheduleContext.tsx
  - Updated fetch error messaging to reflect backend wake-up delay.
  - Keeps user feedback clearer when backend is sleeping/cold.

### Backend Public Watchlist API
- backend/schedule/models.py
  - Added PublicSeatWatchlist model for teaser/public email-based tracking.

- backend/schedule/serializers.py
  - Added serializer for PublicSeatWatchlist.

- backend/schedule/views.py
  - Added public_add_to_watchlist view for unauthenticated teaser submissions.

- backend/schedule/urls.py
  - Added route:
    - /api/schedule/public/watchlist/add/

## Related Production/Deployment Files Touched During Teaser Rollout
These are not teaser UI files, but they were required so teaser works correctly in deployed environments.

- backend/advise_project/settings.py
  - Added STATIC_ROOT.
  - Added WhiteNoise middleware and static storage config.
  - Fixed STATIC_URL to /static/.

- backend/requirements.txt
  - Added whitenoise dependency.

## API Endpoints Used By Teaser Flow
- GET /api/schedule/terms/
- GET /api/schedule/courses/?term=<term_code>
- POST /api/schedule/public/watchlist/add/

## High-Level Flow
1. User opens /teaser/seat-availability.
2. Terms and courses are fetched from backend APIs.
3. User can generate schedules and navigate to /teaser/schedule-results.
4. If user clicks Notify Me on a section, teaser asks for email and submits to public watchlist endpoint.
5. Backend stores teaser watchlist entry without requiring login.

## Commits That Introduced Core Teaser Pieces
- Deployment files of teaser is now pushed
- Fix Vercel SPA routing for teaser paths
- Use VITE_API_URL for schedule and watchlist in production
- Production fixes
- Frontend Fixes for Vercel
