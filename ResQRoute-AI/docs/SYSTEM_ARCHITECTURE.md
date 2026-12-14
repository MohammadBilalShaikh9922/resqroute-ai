# ResQRoute AI
## System Architecture

### 1. Introduction

ResQRoute AI follows a client-server architecture. The frontend provides administrative and driver interfaces, while the FastAPI backend handles application logic, database operations, assignment workflows and GPS location updates.

PostgreSQL stores the demonstration data. External mapping services provide map tiles and road-route information.

The architecture is designed for an academic and research-oriented simulation prototype.

### 2. Architecture Overview

```mermaid
flowchart TB
    A[Administrator] --> F[Next.js Frontend]
    D[Driver] --> F

    F --> API[FastAPI Backend]

    API --> DB[(Neon PostgreSQL)]

    F --> OSM[OpenStreetMap Tiles]
    F --> OSRM[OSRM Routing Service]

    API --> AMB[Ambulance Management]
    API --> HOSP[Hospital Management]
    API --> ER[Emergency Request Management]
    API --> DR[Driver and Assignment Management]
    API --> GPS[GPS Tracking]

    AMB --> DB
    HOSP --> DB
    ER --> DB
    DR --> DB
    GPS --> DB
```

### 3. Frontend Architecture

**Technology:** Next.js 14, React 18 and TypeScript.

The frontend is responsible for displaying the application interfaces and communicating with the backend APIs.

Main frontend components:

| Component | Responsibility |
|---|---|
| `app/page.tsx` | Main administrative dashboard |
| `app/driver/page.tsx` | Driver interface page |
| `components/DriverDashboard.tsx` | Driver login, requests, assignments and GPS workflow |
| `components/DriverNavigationMap.tsx` | Interactive driver navigation map |
| `lib/api.ts` | Backend API communication and data types |

The frontend is hosted on Vercel.

### 4. Backend Architecture

**Technology:** Python and FastAPI.

The backend receives API requests from the frontend, validates incoming data, performs application operations and communicates with PostgreSQL.

Main backend modules:

| Module | Responsibility |
|---|---|
| `app/main.py` | Main application, dashboard and core management APIs |
| `app/db.py` | Database connection and query helpers |
| `app/auth.py` | Demonstration driver authentication |
| `app/driver.py` | Driver assignments, lifecycle updates and driver GPS operations |
| `app/tracking.py` | Tracking administration and location submission |

The backend is hosted on Render.

### 5. Database Architecture

**Database:** PostgreSQL hosted on Neon.

The database stores the records required by the demonstration system.

Main tables:

| Table | Purpose |
|---|---|
| `ambulances` | Ambulance information and availability |
| `hospitals` | Hospital and healthcare-facility records |
| `emergency_requests` | Emergency request records |
| `ambulance_locations` | Stored ambulance location updates |
| `dispatch_assignments` | Ambulance and request assignments |
| `route_logs` | Route-related records |
| `drivers` | Demonstration driver accounts |
| `ambulance_tracking_credentials` | Tracking credential records |

Relationships connect emergency requests, ambulances, hospitals, drivers and assignments.

### 6. External Services

#### OpenStreetMap

OpenStreetMap provides the street-map tiles displayed by the Leaflet navigation interface.

#### OSRM

The Open Source Routing Machine (OSRM) provides road-route information used by the driver navigation map.

These services do not provide live traffic information or guaranteed emergency response times.

### 7. Communication Flow

The main communication flow is:

1. An administrator opens the frontend dashboard.
2. The frontend requests application data from FastAPI.
3. FastAPI processes the request and queries PostgreSQL.
4. PostgreSQL returns the requested records.
5. FastAPI sends the response to the frontend.
6. The frontend displays the information.
7. When an assignment is accepted, the driver interface retrieves the assignment information.
8. The driver interface sends permitted location updates to the backend during an active tracking session.
9. The backend stores accepted location updates in PostgreSQL.
10. Assignment status changes are sent through the API and reflected in the interfaces.

### 8. Assignment Workflow Architecture

The assignment lifecycle is represented as:

```text
Emergency Request
       |
       v
Nearest Ambulance Matching
       |
       v
Administrator Assignment
       |
       v
Driver Acceptance
       |
       v
En Route to Pickup
       |
       v
Arrived at Pickup
       |
       v
Transporting
       |
       v
Completed
```

The backend validates the supported status transitions and updates the relevant assignment and request records.

### 9. GPS Tracking Architecture

The driver dashboard uses the browser's Geolocation API.

The general process is:

1. The driver grants location permission.
2. The browser obtains device coordinates.
3. The frontend sends location updates to the backend.
4. The backend validates the driver session and assignment.
5. The backend stores accepted coordinates in PostgreSQL.
6. The frontend uses the reported location to update the navigation map.

GPS tracking requires an active session, permission and network connectivity. Mobile browsers may suspend background location updates.

### 10. Deployment Architecture

| Layer | Platform |
|---|---|
| Source code | GitHub |
| Frontend | Vercel |
| Backend | Render |
| Database | Neon PostgreSQL |
| Map tiles | OpenStreetMap |
| Road routing | OSRM |

**Production frontend:**

https://resqroute-ai.vercel.app/

**Production backend:**

https://resqroute-ai-backend.onrender.com

**Backend API documentation:**

https://resqroute-ai-backend.onrender.com/docs

### 11. Security Considerations

The prototype includes:

- Protected tracking administration endpoints.
- Driver-specific demonstration authentication.
- Server-side validation of assignment operations.
- Environment-based configuration for sensitive secrets.
- Database-backed application records.

The username-only demonstration login is not equivalent to secure production authentication. The prototype has not undergone a complete independent security audit.

### 12. Architecture Limitations

The current architecture does not include:

- Official emergency dispatch integration.
- Live traffic data.
- Live hospital availability integration.
- Guaranteed background GPS tracking.
- Production-grade identity verification.
- Emergency vehicle traffic-signal prioritization.
- High-availability or disaster-recovery validation.

### 13. Conclusion

The architecture combines a modern web frontend, FastAPI backend, PostgreSQL database and external mapping services to demonstrate an integrated ambulance coordination workflow.

It provides a foundation for controlled experimentation and future development, but requires substantial additional validation before any real-world emergency-service application.
