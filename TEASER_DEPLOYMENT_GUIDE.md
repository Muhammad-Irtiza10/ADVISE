# ADVISE Teaser - Testing & Deployment Guide

## Phase 1: How to Test Locally

Before generating your final public links, let's make sure the sandbox is working perfectly on your machine.

1. **Start the Backend:**
   Open a terminal in the `backend` folder and run:
   ```bash
   python manage.py runserver
   ```

2. **Start the Frontend:**
   Open another terminal in the `frontend` folder and run:
   ```bash
   npm run dev
   ```

3. **Test the Teaser Route:**
   * Open your browser and go to: **[http://localhost:8080/teaser](http://localhost:8080/teaser)**
   * **What to expect:** You should see a clean "Teaser Mode" layout with a notice banner, and no sidebar or navigation header. 
   * **Test Notification:** Click the "Notify Me" (bell) icon on a full class. Instead of telling you to log in, it will open a custom modal asking for your email address to add you to the `PublicSeatWatchlist`.
   * **Test Generation:** Select some courses and click "Generate Schedules". It should smoothly take you to `/teaser/schedule-results` and allow PDF generation without ever hitting an authentication wall.

---

## Phase 2: Step-by-Step Free Deployment Guide

Once you confirm the local test is working precisely as you and your professor expect, here is exactly how to get this onto the internet for **$0/month**.

### **Step 1: Your Database (Neon.tech)**
Since SQLite doesn't work well on free cloud servers (it resets the file system every deploy), we will use Neon for a free Postgres database.
1. Go to [Neon.tech](https://neon.tech/) and sign up.
2. Click **Create Project**, name it `advise-db`, and choose a region close to you.
3. Once created, it will give you a **Connection String** (it looks like `postgresql://username:password@ep-cool-butterfly.region.aws.neon.tech/dbname?sslmode=require`). **Copy this link.**

### **Step 2: The Backend (Render.com)**
Render allows you to host Django completely for free.
1. Make sure all these recent code changes are pushed to your GitHub repository `ADVISE`.
2. Go to [Render.com](https://render.com/) and sign up (using GitHub is easiest).
3. Click **New +** and select **Web Service**.
4. Connect your `ADVISE` GitHub repository.
5. Fill in the settings:
   - **Name:** `advise-backend`
   - **Root Directory:** `backend`
   - **Environment:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt && python manage.py migrate`
   - **Start Command:** `gunicorn advise_project.wsgi:application` *(Note: ensure your package has `gunicorn` in `requirements.txt` / `pip install gunicorn` was run)*
6. **Environment Variables** (Scroll down to "Environment"):
   - Add `DATABASE_URL` and paste your Neon Connection String from Step 1.
   - Add `DJANGO_SECRET_KEY` and type any random long string.
   - Add `DEBUG` and set it to `False`.
   - Add `CORS_ALLOW_ALL_ORIGINS` and set it to `True`.
7. Click **Create Web Service**. It will take ~3-4 minutes to deploy. Once it's green/live, copy the generated Render URL (e.g., `https://advise-backend.onrender.com`).

### **Step 3: The Frontend (Vercel.com)**
Vercel handles React apps beautifully for free.
1. Go to [Vercel.com](https://vercel.com/) and sign in with GitHub.
2. Click **Add New Project** and select your `ADVISE` repository.
3. In the Configuration settings:
   - **Framework Preset:** Vite
   - **Root Directory:** `frontend`
4. Expand **Environment Variables** and add:
   - **Name:** `VITE_API_URL`
   - **Value:** `https://advise-backend.onrender.com` *(Paste the exact Render URL from Step 2)*.
5. Click **Deploy**.

Once Vercel finishes building (usually <1 minute), it will give you a public web link. Take that link, add `/teaser` to the end of it (e.g., `https://advise-frontend.vercel.app/teaser`), and share it directly with your professor!

---

## Frequently Asked Questions

### What happens when the next semester's schedule comes out?
You **do not** need to change the code or re-deploy when a new schedule comes out! 

Your app has a built-in `TermConfiguration` logic. Whenever the new schedule is published:
1. Log into your Django Admin panel using your superuser account (even on the live Render deployment).
2. Go to **Term Configurations**.
3. Create a new term (e.g., `2026 Fall`), and paste the new URL from the AURAK EUMS schedule page.
4. Set it as "Active". The app will automatically start fetching and showing the new semester's courses on the frontend in real-time.