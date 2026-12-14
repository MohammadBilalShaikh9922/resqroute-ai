# ResQRoute AI — Backend

The backend of **ResQRoute AI** is built with FastAPI and PostgreSQL. It provides API services for the administrative dashboard, ambulance and hospital records, emergency request management, driver workflows, and demonstration GPS tracking.

> **Project status:** Academic/research simulation prototype. This backend is not intended for real emergency dispatch or clinical use.

## 1. Technology Stack

- **Python** — Backend programming language
- **FastAPI** — REST API framework
- **Uvicorn** — ASGI server
- **PostgreSQL** — Relational database
- **psycopg2-binary** — PostgreSQL database driver
- **Pydantic** — Data validation
- **Neon** — Hosted PostgreSQL database
- **Render** — Backend deployment platform

## 2. Project Structure

```text
backend/
├── app/
│   ├── main.py
│   ├── db.py
│   ├── tracking.py
│   ├── auth.py
│   └── driver.py
├── requirements.txt
└── README.md
```

### Main modules

| Module | Responsibility |
|---|---|
| `main.py` | FastAPI application, dashboard data, ambulance, hospital and emergency-request APIs |
| `db.py` | PostgreSQL connection and database query helpers |
| `tracking.py` | Demonstration ambulance GPS-location submission and tracking administration |
| `auth.py` | Driver demo authentication |
| `driver.py` | Driver assignments, assignment lifecycle and GPS updates |

## 3. Installation

Make sure Python and Git are installed.

Open a terminal in the backend directory:

```bash
cd ResQRoute-AI/backend
```

Install the dependencies:

```bash
pip install -r requirements.txt
```

## 4. Environment Variables

Configure the following variables in your local environment or Render dashboard.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `FRONTEND_ORIGIN` | Allowed frontend origin for CORS |
| `TRACKING_ADMIN_SECRET` | Protects tracking administration endpoints |
| `DRIVER_AUTH_SECRET` | Supports driver authentication |
| `DRIVER_ADMIN_SECRET` | Protects driver administration operations |

Use private, randomly generated values for secrets. Never commit secret values, database credentials, or access tokens to GitHub.

The PostgreSQL connection must support SSL when required by the hosted database provider.

## 5. Run Locally

After installing dependencies and configuring environment variables, run:

```bash
uvicorn app.main:app --reload
```

The backend should be available at:

```text
http://127.0.0.1:8000
```

## 6. API Documentation

FastAPI automatically generates interactive API documentation.

When running locally:

- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

Deployed API documentation:

https://resqroute-ai-backend.onrender.com/docs

The API includes services for:

- Application health and dashboard overview
- Ambulance fleet management
- Hospital and healthcare-facility records
- Emergency request management
- Nearest-ambulance matching simulation
- Driver demo authentication
- Driver assignment management
- Assignment lifecycle updates
- Demonstration GPS location tracking
- Tracking and driver administration

For exact request parameters and response schemas, refer to the interactive API documentation.

## 7. Database

The backend uses PostgreSQL hosted on Neon.

The database contains the following main tables:

1. `ambulances`
2. `hospitals`
3. `emergency_requests`
4. `ambulance_locations`
5. `dispatch_assignments`
6. `route_logs`
7. `drivers`
8. `ambulance_tracking_credentials`

The project uses demonstration records. Hospital capacity values and ambulance coordinates are stored sample data, not live operational information.

## 8. Assignment Lifecycle

The driver workflow supports the following demonstration lifecycle:

```text
Assigned
   ↓
En Route
   ↓
Arrived
   ↓
Transporting
   ↓
Completed
```

The backend updates assignment and related request information during this workflow. On completion, the demonstration ambulance is released back to the available state.

## 9. Routing and Location Limitations

- Ambulance-to-request matching uses straight-line Haversine distance.
- Driver navigation uses road-route information from OSRM.
- Map tiles are provided by OpenStreetMap.
- The prototype does not provide live traffic information.
- GPS updates depend on device permission, connectivity and an active tracking session.
- Mobile browsers may suspend location updates in the background.
- Hospital capacity information is not connected to live hospital systems.

A displayed route or estimated travel time must not be interpreted as a guaranteed emergency response time.

## 10. Deployment

The backend is deployed on Render.

**Backend URL:**

https://resqroute-ai-backend.onrender.com

**API documentation:**

https://resqroute-ai-backend.onrender.com/docs

Deployment requires:

1. Connecting the GitHub repository to Render.
2. Configuring the backend service and its start command.
3. Installing dependencies from `requirements.txt`.
4. Configuring the required environment variables.
5. Connecting the Neon PostgreSQL database.
6. Deploying and checking the health endpoint and API documentation.

Keep all production secrets in Render environment settings, not in source files.

## 11. Testing

The backend has been exercised as part of the project's manual prototype workflow, including:

- API health checks
- Database-backed dashboard data
- Ambulance and hospital records
- Emergency request creation and management
- Nearest-ambulance matching
- Driver login and assignment retrieval
- Assignment lifecycle transitions
- GPS location updates
- Ambulance availability after assignment completion

These checks demonstrate the reported prototype workflow. They are not a substitute for formal security, performance, clinical or emergency-service validation.

## 12. Important Disclaimer

ResQRoute AI is an academic and research-oriented simulation prototype.

It is not connected to official emergency services, live ambulance fleets, live hospital capacity systems or emergency dispatch authorities. Do not use it to coordinate real emergencies or submit real patient information.
