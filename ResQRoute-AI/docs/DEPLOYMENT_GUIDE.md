# ResQRoute AI
## Deployment Guide

### 1. Introduction

This document describes the deployment architecture and setup process for the ResQRoute AI prototype.

The project uses:

- GitHub for source-code management.
- Vercel for frontend hosting.
- Render for backend hosting.
- Neon for PostgreSQL database hosting.

### 2. Repository

GitHub repository:

https://github.com/MohammadBilalShaikh9922/resqroute-ai

Main project directory:

```text
ResQRoute-AI/
├── frontend/
├── backend/
├── docs/
└── README.md
```

### 3. Production Services

| Component | Platform | Address |
|---|---|---|
| Frontend | Vercel | https://resqroute-ai.vercel.app/ |
| Backend | Render | https://resqroute-ai-backend.onrender.com |
| API documentation | FastAPI Swagger | https://resqroute-ai-backend.onrender.com/docs |
| Database | Neon | PostgreSQL |

### 4. Database Configuration

The backend uses PostgreSQL through Neon.

Configure the database connection using:

```env
DATABASE_URL=your_postgresql_connection_string
```

The connection string must remain private.

Use SSL configuration appropriate for the hosted database provider.

The database must have the schema and demonstration records required by the backend before the application can operate correctly.

### 5. Backend Deployment on Render

The backend source directory is:

```text
ResQRoute-AI/backend
```

Deployment configuration:

| Setting | Value |
|---|---|
| Runtime | Python |
| Root directory | `ResQRoute-AI/backend` |
| Dependency file | `requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |

Configure the following environment variables in Render:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection |
| `FRONTEND_ORIGIN` | Frontend origin allowed by CORS |
| `TRACKING_ADMIN_SECRET` | Tracking administration protection |
| `DRIVER_AUTH_SECRET` | Driver authentication configuration |
| `DRIVER_ADMIN_SECRET` | Driver administration protection |

Use the actual generated secret values in the hosting dashboard. Never include them in GitHub documentation or source files.

After deployment, verify:

```text
https://resqroute-ai-backend.onrender.com/
```

And:

```text
https://resqroute-ai-backend.onrender.com/health
```

Then open the Swagger documentation.

### 6. Frontend Deployment on Vercel

The frontend source directory is:

```text
ResQRoute-AI/frontend
```

Configure the Vercel project with:

| Setting | Value |
|---|---|
| Framework | Next.js |
| Root directory | `ResQRoute-AI/frontend` |
| Build command | `npm run build` |
| Production domain | `resqroute-ai.vercel.app` |

Configure the frontend environment variable:

```env
NEXT_PUBLIC_API_BASE_URL=https://resqroute-ai-backend.onrender.com
```

This value identifies the backend API base URL.

Do not store private administrator credentials, database passwords or secret keys in `NEXT_PUBLIC_` variables.

Deploy the application and verify that the frontend can communicate with the backend.

### 7. Local Development Setup

#### Backend

Open a terminal in:

```text
ResQRoute-AI/backend
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the required environment variables.

Start the backend:

```bash
uvicorn app.main:app --reload
```

Local backend address:

```text
http://127.0.0.1:8000
```

#### Frontend

Open another terminal in:

```text
ResQRoute-AI/frontend
```

Install dependencies:

```bash
npm install
```

Create `.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

Local frontend address:

```text
http://localhost:3000
```

### 8. Deployment Verification Checklist

After deployment, verify the following:

- [ ] Frontend website opens.
- [ ] Backend root endpoint responds.
- [ ] Backend health endpoint responds.
- [ ] Database connection succeeds.
- [ ] Dashboard overview loads.
- [ ] Ambulance records load.
- [ ] Hospital records load.
- [ ] Emergency requests load.
- [ ] Matching endpoint responds.
- [ ] Driver dashboard opens.
- [ ] Driver assignment workflow functions.
- [ ] GPS tracking works when permission is granted.
- [ ] Navigation map displays correctly.
- [ ] Mobile layout is usable.

These checks should use demonstration data only.

### 9. Troubleshooting

**Frontend cannot connect to backend**

Check:

- `NEXT_PUBLIC_API_BASE_URL` in Vercel.
- Backend deployment status.
- Browser console errors.
- Backend CORS configuration.

**Database connection failure**

Check:

- `DATABASE_URL` in Render.
- Neon database availability.
- Database SSL requirements.
- Database schema and permissions.

**Backend deployment failure**

Check:

- `requirements.txt`.
- Render build logs.
- Python dependency compatibility.
- Render start command.

**Map not displaying**

Check:

- Browser internet connectivity.
- OpenStreetMap tile availability.
- Browser console errors.
- Leaflet component loading.

**GPS not updating**

Check:

- Browser location permission.
- Device location settings.
- Active tracking session.
- Internet connectivity.
- Browser foreground/background behaviour.

### 10. Deployment Security

- Keep database credentials private.
- Keep administrator secrets in hosting environment settings.
- Never commit `.env` or `.env.local` files.
- Do not publish driver access tokens.
- Do not expose server-side credentials through frontend variables.
- Restrict production access before any future real-world integration.
- Use demonstration records for testing.

### 11. Important Deployment Limitations

A successful deployment does not mean the system is ready for real emergency dispatch.

The current application does not provide official emergency-service connectivity, live traffic information, verified hospital capacity or guaranteed background GPS tracking.

The prototype has not undergone complete independent security, safety, load or operational validation.

### 12. Conclusion

The ResQRoute AI prototype is deployed using Vercel, Render and Neon.

This architecture provides a cloud-hosted environment for demonstrating the frontend, backend, database integration, driver workflows and map-based navigation.
