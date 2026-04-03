# Deployment Checklist: Teaser Mode Now, Full App on Presentation Day

This document explains exactly what to configure now and what to change before presentation day.

## 1) Important Clarification

The code changes are already implemented, but environment values are **not** automatically set on Vercel/Render by code edits.

- I have already added support for these switches in code.
- You still need to set the values in your deployment platforms (Vercel + Render) and redeploy.

## 2) Boolean Variables and Where They Are Defined

### Frontend toggle
- Variable name: `VITE_TEASER_ONLY_MODE`
- Used in code: `frontend/src/lib/api.ts`
- Route lock usage: `frontend/src/App.tsx`
- Env template file: `frontend/.env.example`

### Backend toggle
- Variable name: `TEASER_HARDLOCK_ENABLED`
- Read from settings: `backend/advise_project/settings.py`
- Hard lock middleware: `backend/advise_project/middleware.py`
- Env template file: `backend/.env.example`

## 3) What to Set Right Now (Public Teaser Period)

Set these values in deployment environment variables:

### Vercel (Frontend)
- `VITE_API_URL=https://<your-render-backend-domain>`
- `VITE_TEASER_ONLY_MODE=true`

### Render (Backend)
- `TEASER_HARDLOCK_ENABLED=true`

Then redeploy:
1. Redeploy frontend on Vercel.
2. Redeploy backend on Render.

## 4) What to Change Before Presentation Day (Enable Full App)

Flip both booleans to false:

### Vercel (Frontend)
- `VITE_TEASER_ONLY_MODE=false`
- Keep `VITE_API_URL` pointing to your backend domain.

### Render (Backend)
- `TEASER_HARDLOCK_ENABLED=false`

Then redeploy again:
1. Redeploy backend on Render.
2. Redeploy frontend on Vercel.

## 5) Do You Need To Edit Files Before Presentation Day?

Usually for cloud deployment, **no file edits are required**.

You can change variables directly in:
- Vercel Project Settings -> Environment Variables
- Render Service -> Environment

The `.env.example` files are references only:
- `frontend/.env.example`
- `backend/.env.example`

If you run locally and want to simulate cloud behavior, create local `.env` files in:
- `frontend/.env`
- `backend/.env`

## 6) Quick Smoke Test After Each Redeploy

### During teaser mode (`true/true`)
- Teaser pages load.
- Main login/dashboard routes are redirected away from public access.
- Register/login API attempts are blocked by backend hard lock.

### During full mode (`false/false`)
- Login page opens normally.
- Student registration and OTP flow work.
- Dashboard features load from backend.

## 7) One More Requirement for Full Launch

For student registration to fully work on presentation day, backend email settings must be valid (OTP email sending):
- `EMAIL_BACKEND`
- `EMAIL_HOST`
- `EMAIL_PORT`
- `EMAIL_USE_TLS`
- `EMAIL_HOST_USER`
- `EMAIL_HOST_PASSWORD`
- `DEFAULT_FROM_EMAIL`

If SMTP is not configured correctly, registration may fail even when locks are turned off.
