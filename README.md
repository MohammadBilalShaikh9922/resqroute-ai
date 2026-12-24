# ResQRoute AI 🚑

### Smart Emergency Ambulance Routing and Coordination System

\<p align="center">   \<strong>A Smart Ambulance Coordination, Assignment and Route Visualization Research Prototype\</strong> \</p>

\<p align="center">   \<a href="[https://resqroute-ai.vercel.app/](https://resqroute-ai.vercel.app/)">Live Web Application\</a> ·   \<a href="[https://resqroute-ai-mobile.vercel.app/](https://resqroute-ai-mobile.vercel.app/)">Mobile Application\</a> ·   \<a href="[https://resqroute-ai-backend.onrender.com/docs](https://resqroute-ai-backend.onrender.com/docs)">API Documentation\</a> ·   \<a href="[https://github.com/MohammadBilalShaikh9922/resqroute-ai](https://github.com/MohammadBilalShaikh9922/resqroute-ai)">GitHub Repository\</a> \</p>

---

## 🚀 Live Project Links

Explore the different interfaces and services of ResQRoute AI.

| Component                               | Link                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 🌐 Desktop Web Application              | [https://resqroute-ai.vercel.app/](https://resqroute-ai.vercel.app/)                                               |
| 📱 Mobile Application                   | [https://resqroute-ai-mobile.vercel.app/](https://resqroute-ai-mobile.vercel.app/)                                 |
| 🚑 Driver Account Creation & Management | [https://resqroute-ai.vercel.app/admin/drivers](https://resqroute-ai.vercel.app/admin/drivers)                     |
| 📷 QR Code Generator                    | [https://resqroute-ai.vercel.app/qr-generator.html](https://resqroute-ai.vercel.app/qr-generator.html)             |
| ⚙️ Backend API                          | [https://resqroute-ai-backend.onrender.com](https://resqroute-ai-backend.onrender.com)                             |
| 📘 Interactive API Documentation        | [https://resqroute-ai-backend.onrender.com/docs](https://resqroute-ai-backend.onrender.com/docs)                   |
| 💻 GitHub Repository                    | [https://github.com/MohammadBilalShaikh9922/resqroute-ai](https://github.com/MohammadBilalShaikh9922/resqroute-ai) |

> **Important:** ResQRoute AI is an academic and research-oriented simulation prototype. It is not a certified emergency dispatch platform and must never be used to coordinate real medical emergencies.

---

## 1. Project Overview

ResQRoute AI is a web-based smart ambulance routing and coordination prototype designed to demonstrate how digital technologies can support emergency response coordination.

The system brings together ambulance availability management, emergency request handling, ambulance-to-request matching, driver coordination, GPS-based location updates, route visualization, and hospital destination selection.

It provides separate interfaces for administrators and ambulance drivers, supported by a FastAPI backend and a PostgreSQL database.

The project explores how centralized information and location-aware coordination workflows can help demonstrate a more structured approach to ambulance assignment.

## 2. Problem Statement

Emergency response coordination involves multiple interconnected activities:

- Receiving and managing emergency requests.
- Identifying available ambulances.
- Finding suitable ambulances based on location.
- Assigning ambulances to emergency requests.
- Sharing pickup and destination information with drivers.
- Monitoring driver-reported location updates.
- Visualizing routes to pickup locations and hospitals.
- Tracking assignment progress.

Managing these activities across disconnected systems can make coordination difficult.

ResQRoute AI demonstrates a centralized digital workflow that connects these operations through a web-based platform.

## 3. Project Objectives

1. Develop a centralized ambulance coordination dashboard.
2. Maintain ambulance and hospital reference records.
3. Support emergency request creation and management.
4. Demonstrate location-based ambulance matching.
5. Provide a dedicated driver dashboard.
6. Demonstrate GPS-based driver location updates.
7. Visualize routes between pickup locations and hospitals.
8. Track ambulance assignment progress.
9. Provide administrative and driver management interfaces.
10. Support responsive desktop and mobile access.

## 4. Key Features

### 4.1 Administrator Dashboard

- Dashboard overview and operational metrics.
- Ambulance fleet management.
- Hospital and healthcare facility management.
- Emergency request management.
- Ambulance matching and assignment workflow.
- Driver account management.
- Assignment monitoring.
- Map-based operational visualization.

### 4.2 Emergency Request Management

- Emergency request submission.
- Request status management.
- Location-based request handling.
- Matching with eligible available ambulances.
- Driver-specific request visibility.
- Assignment acceptance workflow.
- Administrative request management.

The matching workflow demonstrates how eligible ambulances can be identified using location and availability information.

### 4.3 Driver Dashboard

- Demonstration driver login.
- View available requests.
- View accepted assignments.
- Accept eligible assignments.
- View pickup and hospital destinations.
- GPS location tracking.
- Assignment progress updates.
- Ambulance vehicle presence verification.
- Contact information for assigned requests, subject to access restrictions.

### 4.4 Assignment Lifecycle

The prototype demonstrates the following assignment workflow:

```text
Assigned
   |
   v
En Route
   |
   v
Arrived
   |
   v
Transporting
   |
   v
Completed
```

During the assignment:

- The driver can view the pickup destination.
- After the transporting stage, the navigation destination changes to the assigned hospital.
- Assignment progress is reflected in the driver workflow.
- Upon completion, the ambulance is released back to the available state, subject to the application workflow.

### 4.5 Ambulance QR Verification

The project includes a QR code generation page and an ambulance vehicle presence verification workflow.

The QR scanner in the driver dashboard is intended to demonstrate vehicle presence verification for an active assignment.

It is separate from emergency request acceptance and does not constitute verified real-world vehicle identity or operator authentication.

### 4.6 GPS Tracking

- Driver-reported GPS location updates.
- Current driver location visualization.
- Location permission handling.
- Tracking during an active driver session.
- Device movement monitoring in the demonstration workflow.

GPS availability depends on browser permissions, device capabilities, connectivity, and operating-system restrictions.

### 4.7 Map and Route Visualization

- OpenStreetMap map tiles.
- Driver location marker.
- Emergency pickup marker.
- Assigned hospital marker.
- Road-route visualization through OSRM.
- Route distance display.
- Baseline estimated travel time.
- Map recentering and navigation visualization.

**Routing limitations:** The prototype does not provide live traffic information, emergency traffic-signal priority, or guaranteed arrival times.

---

## 5. Technology Stack

| Layer                 | Technology      |
| --------------------- | --------------- |
| Frontend Framework    | Next.js 14      |
| UI Library            | React 18        |
| Frontend Language     | TypeScript      |
| Backend Framework     | FastAPI         |
| Backend Language      | Python          |
| Database              | Neon PostgreSQL |
| Map Library           | Leaflet         |
| React Map Integration | React Leaflet   |
| Map Data              | OpenStreetMap   |
| Route Service         | OSRM            |
| Frontend Hosting      | Vercel          |
| Backend Hosting       | Render          |
| Database Hosting      | Neon            |
| Version Control       | Git and GitHub  |

---

## 6. System Architecture

ResQRoute AI follows a client-server architecture.

```text
              ADMINISTRATOR / DRIVER
                        |
                        v
                NEXT.JS FRONTEND
                        |
                   HTTPS API
                        |
                        v
                 FASTAPI BACKEND
                        |
          +-------------+-------------+
          |             |             |
          v             v             v
      Ambulance     Emergency      Driver &
      Management    Requests      Tracking
          |             |             |
          +-------------+-------------+
                        |
                        v
                NEON POSTGRESQL
                        |
                        v
                  APPLICATION
                      DATA

       External Mapping and Routing Services
                        |
             +----------+----------+
             |                     |
             v                     v
       OpenStreetMap              OSRM
        Map Tiles             Road Routing
```

### Architecture Explanation

**Frontend:** The Next.js application provides administrator and driver interfaces, handles user interactions, displays maps, and communicates with backend APIs.

**Backend:** FastAPI processes API requests, validates application operations, manages assignment workflows, and communicates with the database.

**Database:** Neon PostgreSQL stores application records, including ambulance, hospital, driver, request, and assignment information.

**Mapping:** OpenStreetMap provides map data, while OSRM is used for road-route calculations.

---

## 7. Database Modules

The database includes modules for the following application entities:

| Table / Module                   | Purpose                                             |
| -------------------------------- | --------------------------------------------------- |
| `ambulances`                     | Ambulance and vehicle records                       |
| `hospitals`                      | Hospital and healthcare facility records            |
| `emergency_requests`             | Emergency request information                       |
| `ambulance_locations`            | Recorded ambulance location updates                 |
| `dispatch_assignments`           | Ambulance-to-request assignment records             |
| `route_logs`                     | Route-related records                               |
| `drivers`                        | Driver demonstration accounts                       |
| `ambulance_tracking_credentials` | Tracking credential records                         |
| `emergency_request_recipients`   | Request distribution and driver eligibility records |
| `ambulance_vehicle_presence`     | Ambulance presence verification records             |
| `driver_ambulance_selections`    | Driver ambulance selection records                  |

The database may contain additional supporting tables and migrations.

**Data limitation:** Hospital capacity values are not connected to live hospital systems. A missing or zero capacity value must not be interpreted as confirmed availability or unavailability.

---

## 8. Repository Structure

The main application code is organized under `ResQRoute-AI/`.

```text
resqroute-ai/
│
├── ResQRoute-AI/
│   │
│   ├── frontend/
│   │   ├── app/
│   │   ├── components/
│   │   ├── lib/
│   │   ├── public/
│   │   ├── package.json
│   │   └── ...
│   │
│   ├── backend/
│   │   ├── app/
│   │   │   ├── main.py
│   │   │   ├── db.py
│   │   │   ├── auth.py
│   │   │   ├── driver.py
│   │   │   └── tracking.py
│   │   ├── requirements.txt
│   │   └── ...
│   │
│   └── database/
│       ├── schema.sql
│       └── ...
│
└── README.md
```

This is a high-level representation. The repository contains additional components, API modules, database migrations, and supporting files.

---

## 9. Local Development Setup

### Prerequisites

Install the following tools:

- Node.js and npm.
- Python 3.10 or a compatible version supported by the backend dependencies.
- PostgreSQL database or a configured Neon PostgreSQL database.
- Git.

### Step 1: Clone the Repository

```bash
git clone https://github.com/MohammadBilalShaikh9922/resqroute-ai.git
```

Navigate into the repository:

```bash
cd resqroute-ai
```

### Step 2: Backend Setup

Navigate to the backend directory:

```bash
cd ResQRoute-AI/backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate the virtual environment on Windows:

```bash
venv\Scripts\activate
```

Install the required dependencies:

```bash
pip install -r requirements.txt
```

Configure the required backend environment variables using the variable names expected by the application and deployment configuration.

Start the development server:

```bash
uvicorn app.main:app --reload
```

The local API documentation should be available at:

```text
http://127.0.0.1:8000/docs
```

### Step 3: Frontend Setup

Open another terminal and navigate to:

```bash
cd ResQRoute-AI/frontend
```

Install dependencies:

```bash
npm install
```

Create the frontend environment configuration:

```env
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
```

Start the development server:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

**Important:** Local development requires a correctly configured database, the required environment variables, and a running backend. Never commit real API keys, passwords, database URLs, or secret values to GitHub.

---

## 10. Deployment Architecture

The hosted prototype uses the following services:

| Service          | Platform | Responsibility                         |
| ---------------- | -------- | -------------------------------------- |
| Desktop Frontend | Vercel   | Web application hosting                |
| Mobile Frontend  | Vercel   | Mobile application hosting             |
| Backend          | Render   | FastAPI application hosting            |
| Database         | Neon     | PostgreSQL database hosting            |
| Source Code      | GitHub   | Version control and project repository |

### Frontend Deployment

The Next.js frontend is hosted on Vercel.

The frontend uses the environment variable:

```env
NEXT_PUBLIC_API_BASE_URL
```

This variable specifies the backend API base URL.

### Backend Deployment

The FastAPI backend is hosted on Render.

The backend requires appropriate database, frontend-origin, and security environment variables.

### Database Deployment

Neon PostgreSQL provides the hosted database used by the application.

Database credentials and connection strings must be stored securely in the hosting environment.

---

## 11. Security and Privacy

The prototype includes administrative and driver-related access controls, request visibility restrictions, and tracking credential mechanisms.

However, it is important to understand the following limitations:

- Username-only demonstration driver access is not production-grade authentication.
- Demonstration accounts must not be treated as verified ambulance operators.
- Administrative credentials and backend secrets must remain private.
- Location tracking requires device permission and an active connected driver session.
- Browser and mobile operating-system restrictions may interrupt background GPS updates.
- Real patient information must not be entered into the prototype.
- Exported administrative request data may contain personal information and must be handled privately.

A full security audit, stronger authentication, privacy assessment, and independent validation would be required before any real-world operational use.

---

## 12. Testing and Validation

The prototype has undergone manual testing of selected application workflows, including:

- Main dashboard navigation.
- Mobile interface responsiveness.
- Ambulance fleet and hospital sections.
- Emergency request creation.
- Ambulance matching and assignment.
- Driver assignment acceptance.
- GPS location updates.
- Pickup and hospital route visualization.
- Assignment lifecycle transitions.
- Assignment completion.
- Ambulance availability restoration.
- Administrative request management.
- Driver management workflows.

These are manual prototype tests, not formal clinical, field, load, penetration, or safety certification tests.

---

## 13. Current Limitations

ResQRoute AI is a demonstration and research prototype. Its current limitations include:

1. Application records may include demonstration data.
2. Ambulance coordinates are not guaranteed to represent actual vehicle locations.
3. GPS updates depend on device permissions, connectivity, and active tracking.
4. OSRM routing does not provide live traffic-aware emergency ETAs.
5. No emergency traffic-signal control or priority integration exists.
6. Hospital capacity is not connected to live hospital information systems.
7. Hospital and healthcare facility records require independent verification.
8. Driver demonstration authentication is not suitable for production use.
9. The system is not integrated with official emergency response services.
10. No real-world dispatch reliability or response-time guarantee is provided.

---

## 14. Future Scope

Potential improvements and research directions include:

- Secure production-grade driver authentication.
- Verified ambulance fleet integrations.
- Improved real-time location reliability.
- Live traffic-aware route optimization.
- Integration with authorized hospital information systems.
- Verified hospital emergency capacity information.
- Emergency vehicle priority coordination, subject to official approvals.
- Improved ambulance matching and dispatch recommendations.
- Advanced analytics and operational reporting.
- Independent security and operational testing.
- Controlled pilot deployment with authorized emergency service partners.

---

## 15. Project Status

**Project:** ResQRoute AI
**Version:** Prototype 1.0
**Category:** Smart Healthcare / Emergency Coordination / Route Optimization
**Development Type:** Academic and Research Prototype

The project demonstrates a collection of connected workflows for ambulance management, emergency request handling, driver coordination, location tracking, and route visualization.

The platform is intended for academic demonstration, research, experimentation, and further development.

It is not approved or intended for real emergency dispatch.

---

## 16. License

No specific open-source license is declared by this README.

Add an appropriate `LICENSE` file and license terms before distributing, modifying, or reusing this project.

---

## 17. Developer

**Developed as a Smart Emergency Ambulance Routing and Coordination Research Prototype.**

GitHub Repository:
[https://github.com/MohammadBilalShaikh9922/resqroute-ai](https://github.com/MohammadBilalShaikh9922/resqroute-ai)

---

\<p align="center">
&#x20; \<strong>ResQRoute AI 🚑\</strong>\<br>
&#x20; Smart Coordination. Location Awareness. Route Visualization.
\</p>

\<p align="center">
&#x20; \<em>For academic demonstration and research purposes only — not for real emergency dispatch.\</em>
\</p>
