# ResQRoute AI 🚑
### Smart Emergency Ambulance Routing and Coordination System

# LIVE LINK :::::
https://resqroute-ai.vercel.app/


# DRIVER ACCOUNT CREATION PAGE LINK:::::
https://resqroute-ai.vercel.app/admin/drivers

# QR GENERATION LIVE LINK:::::
https://resqroute-ai.vercel.app/qr-generator.html

# MOBILE APPLICATION LINK:::::::
https://resqroute-ai-mobile.vercel.app/

ResQRoute AI is a web-based research and simulation prototype designed to demonstrate how technology can support emergency ambulance coordination through ambulance availability management, emergency request handling, location tracking, route visualization, and hospital destination selection.

The project provides separate interfaces for administrators and ambulance drivers, supported by a FastAPI backend and a PostgreSQL database.

> **Important:** ResQRoute AI is an academic/research prototype. It is not a certified emergency dispatch system and must not be used to coordinate real medical emergencies.

---

## 1. Project Overview

Emergency response coordination involves several important activities:

- Receiving and managing emergency requests.
- Identifying available ambulances.
- Assigning ambulances to requests.
- Sharing pickup and hospital destinations with drivers.
- Monitoring driver-reported GPS locations.
- Visualizing routes between locations.
- Tracking assignment progress.

ResQRoute AI brings these activities together in one web application to demonstrate a structured digital coordination workflow.

## 2. Main Objectives

1. Develop a centralized ambulance management dashboard.
2. Maintain ambulance and hospital records.
3. Support emergency request creation and management.
4. Demonstrate ambulance-to-request matching.
5. Provide a dedicated driver dashboard.
6. Demonstrate GPS-based location updates.
7. Visualize pickup and hospital navigation routes.
8. Track the complete assignment lifecycle.
9. Provide a responsive interface for desktop and mobile devices.

## 3. Key Features

### Administrator Dashboard

- Dashboard overview and operational metrics.
- Ambulance fleet management.
- Hospital and healthcare facility management.
- Emergency request management.
- Nearest ambulance matching prototype.
- Map visualization.
- Driver management.
- Assignment monitoring.

### Driver Dashboard

- Demo driver login.
- View available and assigned requests.
- Accept assignments.
- Start and stop GPS tracking.
- View current location on the map.
- View pickup and hospital destinations.
- Update assignment status.

### Assignment Lifecycle

The prototype demonstrates the following workflow:

`Assigned → En Route → Arrived → Transporting → Completed`

When the driver reaches the transporting stage, the navigation destination changes from the pickup location to the assigned hospital destination.

After completion, the ambulance is released back to the available state.

### Map and Navigation

- OpenStreetMap street map tiles.
- Driver location marker.
- Pickup and hospital markers.
- Road-route visualization using OSRM.
- Route distance and baseline ETA display.
- Manual map recentering.

**Routing limitations:** The prototype does not provide live traffic information, emergency traffic-signal priority, or guaranteed arrival times.

## 4. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 |
| UI Library | React 18 |
| Programming Languages | TypeScript, Python |
| Backend | FastAPI |
| Database | Neon PostgreSQL |
| Map | Leaflet, React Leaflet |
| Map Data | OpenStreetMap |
| Route Service | OSRM |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | GitHub |

## 5. System Architecture

The application follows a client-server architecture.

```text
                ADMIN / DRIVER
                      |
                      v
             NEXT.JS FRONTEND
                      |
                 HTTPS API
                      |
                      v
                FASTAPI BACKEND
                      |
          +-----------+-----------+
          |           |           |
          v           v           v
      Ambulance   Emergency    Driver &
      Management  Requests     Tracking
          |           |           |
          +-----------+-----------+
                      |
                      v
               NEON POSTGRESQL
                      |
                      v
             STORED DEMO DATA
```

The frontend communicates with the backend through API requests. The backend validates requests and interacts with PostgreSQL to store and retrieve application data.

OpenStreetMap supplies map tiles, while OSRM provides road-route calculations.

## 6. Database Modules

The database contains the following main tables:

| Table | Purpose |
|---|---|
| `ambulances` | Ambulance and vehicle records |
| `hospitals` | Hospital and healthcare facility records |
| `emergency_requests` | Emergency request information |
| `ambulance_locations` | Recorded ambulance location updates |
| `dispatch_assignments` | Ambulance-to-request assignments |
| `route_logs` | Route-related records |
| `drivers` | Driver demo accounts |
| `ambulance_tracking_credentials` | Tracking credential records |

The current project uses demonstration records. Hospital capacity values are stored sample data and do not represent live hospital availability.

## 7. Repository Structure

The main application code is organized under `ResQRoute-AI/`.

```text
ResQRoute-AI/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── public/
│   ├── package.json
│   └── ...
│
└── backend/
    ├── app/
    │   ├── main.py
    │   ├── db.py
    │   ├── auth.py
    │   ├── driver.py
    │   └── tracking.py
    ├── requirements.txt
    └── ...
```

This is a high-level structure; additional files and modules may exist in the repository.

## 8. Live Demonstration

| Component | URL |
|---|---|
| Web Application | https://resqroute-ai.vercel.app/ |
| Backend API | https://resqroute-ai-backend.onrender.com |
| API Documentation | https://resqroute-ai-backend.onrender.com/docs |
| GitHub Repository | https://github.com/MohammadBilalShaikh9922/resqroute-ai |

## 9. Local Development Setup

### Prerequisites

- Node.js and npm
- Python 3.10 or a compatible version supported by the backend dependencies
- PostgreSQL database
- Git

### Clone the Repository

```bash
git clone https://github.com/MohammadBilalShaikh9922/resqroute-ai.git
cd resqroute-ai
```

### Backend Setup

Navigate to the backend directory:

```bash
cd ResQRoute-AI/backend
```

Create and activate a Python virtual environment:

```bash
python -m venv venv
```

Windows:

```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the required backend environment variables using the project's deployment configuration and environment-variable names.

Start the FastAPI development server:

```bash
uvicorn app.main:app --reload
```

The local API documentation should be available at:

```text
http://127.0.0.1:8000/docs
```

### Frontend Setup

Open another terminal:

```bash
cd ResQRoute-AI/frontend
```

Install dependencies:

```bash
npm install
```

Configure the frontend environment variable:

```env
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
```

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

**Note:** Local setup requires a correctly configured backend database and the required environment variables. Do not commit real credentials or secret values to GitHub.

## 10. Deployment

The current hosted prototype uses:

- **Vercel:** Next.js frontend hosting.
- **Render:** FastAPI backend hosting.
- **Neon:** PostgreSQL database hosting.

The frontend uses `NEXT_PUBLIC_API_BASE_URL` to connect to the backend.

The backend uses `FRONTEND_ORIGIN` and the required database and security environment variables.

Production credentials must be configured through the hosting providers' environment-variable settings, not stored in source code.

## 11. Security and Privacy

The prototype includes administrative and driver-related access controls and tracking credential mechanisms.

However:

- Username-only driver demo access is not secure production authentication.
- Demonstration accounts must not be treated as verified ambulance operators.
- Tracking requires location permission and an active connected driver session.
- Browser and mobile operating-system restrictions may interrupt background GPS updates.
- Secret keys and database credentials must remain private.
- Real patient information must not be entered into the prototype.

A full security audit and independent validation would be required before any real-world operational use.

## 12. Testing

The prototype has been manually tested for:

- Main dashboard navigation.
- Mobile responsiveness.
- Ambulance fleet and hospital sections.
- Emergency request creation.
- Ambulance matching and assignment.
- Driver assignment acceptance.
- GPS location updates.
- Pickup and hospital route visualization.
- Assignment lifecycle transitions.
- Final assignment completion.
- Ambulance availability restoration.

These are reported prototype tests, not formal clinical, field, load, penetration, or safety certification tests.

## 13. Current Limitations

The current implementation has the following limitations:

1. Application records are demonstration data.
2. Ambulance coordinates are not guaranteed to represent real vehicle locations.
3. GPS updates depend on device permission, connectivity, and active tracking.
4. OSRM routing does not provide live traffic-aware emergency ETAs.
5. No emergency traffic-signal control or priority integration exists.
6. Hospital capacity is not connected to live hospital systems.
7. Facility records require independent verification before operational use.
8. The prototype is not integrated with official emergency response services.

## 14. Future Scope

Potential future improvements include:

- Secure production-grade driver authentication.
- Verified ambulance fleet integrations.
- Live traffic-aware route optimization.
- Integration with authorized hospital systems.
- Verified real-time hospital emergency capacity.
- Emergency vehicle priority coordination, subject to official approvals.
- Improved location reliability and monitoring.
- Automated dispatch recommendations.
- Independent security and operational testing.
- Controlled pilot deployment with authorized emergency service partners.

## 15. Project Status

**ResQRoute AI — Prototype Version 1.0**

The core prototype workflows and mobile interface have been manually tested. The project is intended for academic demonstration, research, and further development.

It is not approved or intended for real emergency dispatch.

---

## 16. License

Add the appropriate license file and license terms before distributing or reusing this project.

---

**Developed as a smart emergency ambulance routing and coordination research prototype.**
