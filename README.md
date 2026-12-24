# 🚑 ResQRoute AI
### Smart Emergency Ambulance Routing and Coordination System

<p align="center">
  <strong>Smarter Ambulance Coordination · Location Awareness · Route Visualization</strong>
</p>

<p align="center">
  A web-based research and simulation prototype exploring how technology can support emergency ambulance coordination.
</p>

<p align="center">
  <a href="https://resqroute-ai.vercel.app/"><strong>🌐 LIVE APPLICATION</strong></a> &nbsp; · &nbsp;
  <a href="https://resqroute-ai-mobile.vercel.app/"><strong>📱 MOBILE APPLICATION</strong></a> &nbsp; · &nbsp;
  <a href="https://resqroute-ai-backend.onrender.com/docs"><strong>📘 API DOCUMENTATION</strong></a>
</p>

<p align="center">
  <a href="https://resqroute-ai-mobile.vercel.app/">
    <img src="https://img.shields.io/badge/📱_Install-Mobile_App-16A36A?style=for-the-badge" alt="Install ResQRoute AI Mobile App"/>
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-14-black?logo=next.js" alt="Next.js 14"/>
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react" alt="React 18"/>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Python-FastAPI-009688?logo=fastapi&logoColor=white" alt="FastAPI"/>
  <img src="https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL"/>
  <img src="https://img.shields.io/badge/Hosting-Vercel-black?logo=vercel" alt="Vercel"/>
  <img src="https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=black" alt="Render"/>
</p>

---

## 🚀 Explore ResQRoute AI

Access the different application interfaces and services.

| Platform | Description | Link |
|---|---|---|
| 🌐 Desktop Web Application | Main web application | [Open Application](https://resqroute-ai.vercel.app/) |
| 📱 Mobile Application | Mobile-friendly application | [Open Mobile App](https://resqroute-ai-mobile.vercel.app/) |
| 🚑 Driver Management | Driver account and ambulance management | [Open Driver Management](https://resqroute-ai.vercel.app/admin/drivers) |
| 📷 QR Code Generator | Ambulance QR code generation | [Open QR Generator](https://resqroute-ai.vercel.app/qr-generator.html) |
| ⚙️ Backend API | Hosted FastAPI backend | [Open Backend](https://resqroute-ai-backend.onrender.com) |
| 📘 API Documentation | Interactive API documentation | [Explore API](https://resqroute-ai-backend.onrender.com/docs) |
| 💻 Source Code | Project repository | [View on GitHub](https://github.com/MohammadBilalShaikh9922/resqroute-ai) |

---

## 📱 Download / Install ResQRoute AI Mobile App

Access ResQRoute AI directly from your smartphone.

<p align="center">
  <a href="https://resqroute-ai-mobile.vercel.app/">
    <img src="https://img.shields.io/badge/OPEN_RESQROUTE_AI_MOBILE_APP-16A36A?style=for-the-badge&logo=vercel&logoColor=white" alt="Open ResQRoute AI Mobile App"/>
  </a>
</p>

**Install on Android:**

1. Open the mobile application using Google Chrome.
2. Open the browser menu (⋮).
3. Select **Install app** or **Add to Home screen**, if available.
4. Follow the on-screen instructions.
5. Open ResQRoute AI from your phone's home screen.

The mobile application is accessed through its hosted web address and can be installed through the browser when installation is supported.

**Mobile Application Link:**  
https://resqroute-ai-mobile.vercel.app/

> Note: This is a mobile web application, not a published APK download.

---

## 📌 About the Project

ResQRoute AI is a smart ambulance routing and coordination research prototype designed to demonstrate how digital technologies can support emergency response coordination.

The application brings together ambulance availability management, emergency request handling, location-based ambulance matching, driver coordination, GPS-based location updates, route visualization, and hospital destination selection.

It provides separate interfaces for administrators and ambulance drivers, supported by a FastAPI backend and PostgreSQL database.

The project explores how centralized information and location-aware workflows can help organize ambulance coordination activities.

> ⚠️ **Important Safety Notice**
>
> ResQRoute AI is an academic and research-oriented simulation prototype. It is not a certified emergency dispatch system and must not be used to coordinate real medical emergencies.

---

## 🎯 Problem Statement

Emergency response coordination involves multiple interconnected activities:

- Receiving and managing emergency requests.
- Identifying available ambulances.
- Finding suitable ambulances based on location.
- Assigning ambulances to requests.
- Sharing pickup and hospital destinations with drivers.
- Monitoring driver-reported GPS locations.
- Visualizing routes between locations.
- Tracking assignment progress.

ResQRoute AI demonstrates a centralized digital workflow connecting these activities through a web-based platform.

## ✨ Key Features

### 🖥️ Administrator Dashboard

- Dashboard overview and operational information.
- Ambulance fleet management.
- Hospital and healthcare facility management.
- Emergency request management.
- Ambulance matching and assignment workflow.
- Driver account management.
- Assignment monitoring.

### 🚑 Driver Dashboard

- Demonstration driver login.
- View available requests.
- View accepted assignments.
- Accept eligible assignments.
- View pickup and hospital destinations.
- GPS location tracking.
- Assignment progress updates.
- Ambulance vehicle presence verification.

### 📍 Location and Route Visualization

- Driver-reported GPS location updates.
- Driver location visualization.
- Pickup and hospital map markers.
- Road-route visualization using OSRM.
- Route distance display.
- Baseline estimated travel time.
- Map recentering.

### 📷 Ambulance QR Management

- Ambulance QR code generation.
- QR scanning through the driver dashboard.
- Vehicle presence verification workflow for an active assignment.

QR scanning does not independently establish physical vehicle occupancy or verify the identity of the person holding the phone.

### 🔄 Assignment Lifecycle

The prototype demonstrates the following assignment workflow:

```text
       ASSIGNED
           |
           v
       EN ROUTE
           |
           v
        ARRIVED
           |
           v
     TRANSPORTING
           |
           v
       COMPLETED
```

During the demonstration workflow:

- The driver can view the pickup destination.
- During transportation, the navigation destination changes to the assigned hospital.
- Assignment progress can be updated through the driver interface.
- On completion, the ambulance is released back to the available state, subject to the application workflow.

---

## 🖼️ Application Preview

The following screenshots are from the ResQRoute AI application.

### 1. Mobile Application — Homepage

The mobile homepage provides access to emergency resource discovery, nearby services, driver functionality, and the user profile.

<p align="center">
  <img src="docs/images/mobile-homepage.png" alt="ResQRoute AI Mobile Homepage" width="85%"/>
</p>

### 2. Administrator Panel — Driver Management

The administrator interface includes driver management, administrator authorization, ambulance QR management, and driver account creation.

<p align="center">
  <img src="docs/images/driver-management.png" alt="ResQRoute AI Driver Management Interface" width="85%"/>
</p>

> **Screenshot setup:** Upload the two actual screenshot files into the `docs/images/` folder in the GitHub repository. The filenames must be exactly `mobile-homepage.png` and `driver-management.png` for these images to display.

---

## 🛠️ Technology Stack

| Category | Technology |
|---|---|
| Frontend Framework | Next.js 14 |
| UI Library | React 18 |
| Frontend Language | TypeScript |
| Backend Framework | FastAPI |
| Backend Language | Python |
| Database | Neon PostgreSQL |
| Map Library | Leaflet |
| React Map Integration | React Leaflet |
| Map Data | OpenStreetMap |
| Routing Service | OSRM |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Database Hosting | Neon |
| Version Control | Git and GitHub |

---

## 🏗️ System Architecture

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
                    APPLICATION DATA


              EXTERNAL MAP SERVICES
                           |
                  +--------+--------+
                  |                 |
                  v                 v
             OpenStreetMap         OSRM
              Map Tiles        Road Routing
```

### Architecture Components

**Frontend:** Next.js provides the administrator and driver interfaces, application navigation, maps, and user interactions.

**Backend:** FastAPI handles API requests, application operations, validation, and database communication.

**Database:** Neon PostgreSQL stores application records.

**Mapping:** OpenStreetMap provides map tiles, while OSRM provides road-route calculations.

---

## 🗄️ Database Modules

The database includes the following application entities:

| Table / Module | Purpose |
|---|---|
| `ambulances` | Ambulance and vehicle records |
| `hospitals` | Hospital and healthcare facility records |
| `emergency_requests` | Emergency request information |
| `ambulance_locations` | Ambulance location updates |
| `dispatch_assignments` | Ambulance-to-request assignments |
| `route_logs` | Route-related records |
| `drivers` | Driver demonstration accounts |
| `ambulance_tracking_credentials` | Tracking credential records |
| `emergency_request_recipients` | Request distribution and driver eligibility |
| `ambulance_vehicle_presence` | Vehicle presence verification |
| `driver_ambulance_selections` | Driver ambulance selection records |

Additional supporting tables and database migrations may exist in the repository.

**Database limitation:** Hospital capacity is not connected to live hospital systems. Stored capacity values must not be interpreted as real-time hospital availability.

---

## 📂 Repository Structure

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
│   │   └── package.json
│   │
│   ├── backend/
│   │   ├── app/
│   │   │   ├── main.py
│   │   │   ├── db.py
│   │   │   ├── auth.py
│   │   │   ├── driver.py
│   │   │   └── tracking.py
│   │   └── requirements.txt
│   │
│   └── database/
│       ├── schema.sql
│       └── ...
│
└── README.md
```

This is a high-level representation; the repository contains additional modules and supporting files.

---

## 💻 Local Development Setup

### Prerequisites

- Node.js and npm.
- Python 3.10 or a compatible version supported by the backend dependencies.
- PostgreSQL or a configured Neon PostgreSQL database.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/MohammadBilalShaikh9922/resqroute-ai.git
```

```bash
cd resqroute-ai
```

### 2. Configure the Backend

Navigate to the backend directory:

```bash
cd ResQRoute-AI/backend
```

Create a Python virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the backend environment variables using the names expected by the application.

Start the FastAPI development server:

```bash
uvicorn app.main:app --reload
```

Backend API documentation:

```text
http://127.0.0.1:8000/docs
```

### 3. Configure the Frontend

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

Start the Next.js development server:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

> Local development requires a correctly configured database and all required environment variables. Never commit database credentials, API keys, administrator passwords, or secret values to GitHub.

---

## ☁️ Deployment

The hosted prototype uses the following infrastructure:

| Service | Platform | Purpose |
|---|---|---|
| Desktop Frontend | Vercel | Web application hosting |
| Mobile Frontend | Vercel | Mobile application hosting |
| Backend | Render | FastAPI hosting |
| Database | Neon | PostgreSQL hosting |
| Source Code | GitHub | Version control |

The frontend uses `NEXT_PUBLIC_API_BASE_URL` to connect to the backend.

The backend requires appropriate database, frontend-origin, and security environment variables.

Production credentials must be configured through hosting-provider environment settings rather than committed to source code.

---

## 🔐 Security and Privacy

The prototype includes administrative and driver-related access controls, request visibility restrictions, and tracking credential mechanisms.

Important limitations:

- Username-only demonstration driver access is not production-grade authentication.
- Demonstration accounts must not be treated as verified ambulance operators.
- Administrator credentials and backend secrets must remain private.
- GPS tracking requires device permission and an active connected driver session.
- Browser and mobile operating-system restrictions may interrupt background GPS updates.
- Real patient information must not be entered into the prototype.
- Exported administrative request data may contain personal information and must be handled privately.

A complete security audit and independent validation would be necessary before any real-world operational use.

---

## 🧪 Testing

Selected application workflows have been manually tested, including:

- Main dashboard navigation.
- Mobile interface responsiveness.
- Ambulance and hospital sections.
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

## ⚠️ Current Limitations

1. Application records may include demonstration data.
2. Ambulance coordinates are not guaranteed to represent actual vehicle locations.
3. GPS updates depend on device permissions, connectivity, and active tracking.
4. OSRM routing does not provide live traffic-aware emergency ETAs.
5. No emergency traffic-signal control or priority integration exists.
6. Hospital capacity is not connected to live hospital systems.
7. Hospital and healthcare facility records require independent verification.
8. Demonstration driver authentication is not suitable for production use.
9. The platform is not integrated with official emergency response services.
10. No real-world dispatch reliability or response-time guarantee is provided.

---

## 🔮 Future Scope

Potential future improvements include:

- Secure production-grade driver authentication.
- Verified ambulance fleet integrations.
- Improved real-time location reliability.
- Live traffic-aware route optimization.
- Authorized hospital information system integration.
- Verified real-time hospital emergency capacity.
- Emergency vehicle priority coordination, subject to official approvals.
- Improved ambulance matching and dispatch recommendations.
- Advanced analytics and operational reporting.
- Independent security and operational testing.
- Controlled pilot deployment with authorized emergency service partners.

---

## 📌 Project Information

| Detail | Information |
|---|---|
| Project Name | ResQRoute AI |
| Version | Prototype 1.0 |
| Category | Smart Healthcare / Emergency Coordination |
| Development Type | Academic and Research Prototype |
| Frontend | Next.js |
| Backend | FastAPI |
| Database | Neon PostgreSQL |

---

## 📄 License

No specific open-source license is currently declared in this README.

An appropriate `LICENSE` file and license terms should be added before distributing, modifying, or reusing the project.

---

## 👨‍💻 Developer

**ResQRoute AI — Smart Emergency Ambulance Routing and Coordination System**

GitHub Repository:  
https://github.com/MohammadBilalShaikh9922/resqroute-ai

---

<p align="center">
  <strong>🚑 ResQRoute AI</strong>
  <br/>
  Smart Coordination. Location Awareness. Route Visualization.
  <br/><br/>
  <sub>Academic and research demonstration only — not for real emergency dispatch.</sub>
</p>
