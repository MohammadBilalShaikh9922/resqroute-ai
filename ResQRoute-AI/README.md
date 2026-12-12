# ResQRoute AI — Phase 1

A beginner-friendly web/mobile-responsive prototype for emergency ambulance coordination, starting with Pune, India.

## What works in this version
- Next.js responsive dashboard.
- FastAPI backend.
- Neon PostgreSQL connection.
- Database health check.
- Read ambulance and hospital records.
- Create and list emergency requests.
- Dashboard counts are read from the database.

## Important limitation
This is a development prototype, not an operational emergency dispatch system. It does not yet connect to real ambulance fleets, hospitals, GPS devices, traffic feeds, or emergency services. Do not use it to request or coordinate real emergency care. Demo seed records are fictional.

## Technology
- Frontend: Next.js 14, React 18, TypeScript
- Backend: Python 3.11+, FastAPI, psycopg2
- Database: Neon PostgreSQL
- Hosting: Vercel (frontend), Render (backend)

## Repository structure
```text
ResQRoute-AI/
  frontend/
  backend/
  database/
```

## 1. Create Neon database
1. Visit https://neon.com/ and create/sign in to an account.
2. Create a project named `resqroute-ai`.
3. Choose a region close to India if available.
4. Open the project's SQL Editor.
5. Open `database/schema.sql` from this repository, copy all its contents, paste into Neon SQL Editor, and run it.
6. Open the Connect panel in Neon and copy the connection string. It should start with `postgresql://` and include SSL settings. Keep it private.

## 2. Create GitHub repository and upload files
1. Create a new empty GitHub repository named `resqroute-ai`.
2. Extract the ZIP file on your computer.
3. Open the extracted `ResQRoute-AI` folder.
4. Upload the contents of that folder (the `frontend`, `backend`, `database` folders and README) to the root of your GitHub repository. Do not upload an extra wrapper folder.
5. Commit the upload.

## 3. Deploy backend on Render
1. Visit https://render.com/ and sign in with GitHub.
2. Select **New +** → **Web Service**.
3. Connect your `resqroute-ai` repository.
4. Set **Root Directory** to `backend`.
5. Runtime: Python.
6. Build Command: `pip install -r requirements.txt`
7. Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
8. Add environment variables:
   - `DATABASE_URL` = your Neon connection string
   - `FRONTEND_ORIGIN` = `https://YOUR-VERCEL-PROJECT.vercel.app` (temporarily you can use `*` for initial testing; replace it with your exact Vercel URL after deployment)
   - `APP_ENV` = `production`
9. Create the Web Service and wait until it is Live.
10. Copy the Render URL, e.g. `https://your-service-name.onrender.com`.
11. Open `https://YOUR-RENDER-URL/health`. It should return JSON with `"status":"ok"` and `"database":"connected"`.

## 4. Deploy frontend on Vercel
1. Visit https://vercel.com/ and sign in with GitHub.
2. Select **Add New** → **Project** and import `resqroute-ai`.
3. Set **Root Directory** to `frontend`.
4. Framework should be detected as Next.js.
5. Add environment variable:
   - `NEXT_PUBLIC_API_BASE_URL` = your Render URL, without a trailing slash.
6. Deploy.
7. Copy your Vercel URL.
8. Return to Render → your service → Environment. Set `FRONTEND_ORIGIN` to the exact Vercel URL (no trailing slash), save, and redeploy if prompted.

## 5. Verify deployment
- Open your Vercel website.
- The API indicator should show Connected.
- The dashboard should load counts from Neon.
- Use the New emergency request form to create a test request.
- Check that the new request appears in Recent requests.
- Never enter real patient details in this prototype.

## Local development (optional)
Backend:
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
# Set DATABASE_URL and FRONTEND_ORIGIN in your environment.
uvicorn app.main:app --reload --port 8000
```

Frontend in a second terminal:
```bash
cd frontend
npm install
```
Create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```
Then run:
```bash
npm run dev
```
Open http://localhost:3000.

## Security checklist
- Never commit `.env`, `.env.local`, database passwords, or API secrets.
- Never put the Neon connection string in a `NEXT_PUBLIC_` variable.
- Use the Neon connection string only as the Render `DATABASE_URL` secret.
- This starter intentionally has no public database credentials or unrestricted database access.
- Before any real-world pilot, add authentication and role-based access, audit logs, validation, rate limiting, privacy controls, monitoring, tested dispatch logic, and agreements with participating ambulance operators and hospitals.
