# Database Design — ResQRoute AI

## 1. Overview

ResQRoute AI uses **Neon PostgreSQL** as its relational database.

The database stores demonstration records for ambulance fleet management, healthcare facilities, emergency requests, driver assignments, and ambulance location tracking.

All operational records in the current prototype are intended for research and simulation.

## 2. Database Tables

The project uses the following tables:

| Table | Purpose |
|---|---|
| `ambulances` | Stores ambulance vehicle information and availability status. |
| `hospitals` | Stores healthcare facility details, coordinates, specialties, and recorded demonstration capacity. |
| `emergency_requests` | Stores demonstration emergency requests and their lifecycle status. |
| `ambulance_locations` | Stores submitted ambulance location records. |
| `dispatch_assignments` | Connects emergency requests with assigned ambulances and hospitals. |
| `route_logs` | Stores route-related records. |
| `drivers` | Stores driver account records for the demonstration. |
| `ambulance_tracking_credentials` | Stores ambulance tracking credential records. |

## 3. Main Relationships

The database uses UUID identifiers to connect related records.

### Ambulances and Assignments

- One ambulance can have multiple assignment records over time.
- Each assignment references an ambulance through `ambulance_id`.
- Active-assignment constraints help prevent an ambulance from receiving multiple simultaneous active assignments.

### Emergency Requests and Assignments

- An emergency request can have assignment history.
- Each assignment references its emergency request through `emergency_request_id`.
- Assignment records store the current assignment lifecycle status.

### Hospitals and Assignments

- An assignment can reference a selected hospital through `hospital_id`.
- Hospital records provide destination coordinates and demonstration facility information.

### Drivers and Assignments

- Driver records are connected to assignments through `driver_id`.
- Driver access in the current prototype uses username-only demonstration login.

### Ambulance Locations

- Location records are associated with ambulances.
- The application can retrieve the latest recorded location for an ambulance.
- Location records depend on submitted GPS updates; they are not automatically generated live positions.

## 4. Important Data Fields

### Ambulances

Important fields include:

- `id`
- `vehicle_code`
- `operator_name`
- `vehicle_type`
- `status`
- `last_known_address`
- `latitude`
- `longitude`
- `is_demo`
- `created_at`
- `updated_at`

Possible ambulance statuses:

- `available`
- `busy`
- `offline`
- `maintenance`

### Hospitals

Hospital records contain facility information, coordinates, specialties, active status, and `emergency_capacity`.

**Important:** `emergency_capacity` represents stored demonstration data. It is not a live hospital bed count or confirmation of emergency availability.

### Emergency Requests

Important fields include:

- `id`
- `caller_name`
- `contact_number`
- `pickup_address`
- `emergency_type`
- `priority`
- `status`
- `notes`
- `latitude`
- `longitude`
- `is_demo`
- `created_at`
- `updated_at`

Priority values:

- `critical`
- `high`
- `medium`
- `low`

Request lifecycle values:

- `pending`
- `assigned`
- `en_route`
- `completed`
- `cancelled`

### Dispatch Assignments

Important fields include:

- `id`
- `emergency_request_id`
- `ambulance_id`
- `hospital_id`
- `driver_id`
- `assigned_at`
- `status`
- `estimated_arrival_minutes`

Assignment lifecycle values include:

- `assigned`
- `en_route`
- `arrived`
- `transporting`
- `completed`
- `cancelled`

The request remains `en_route` during the pickup and hospital journeys. It becomes `completed` when the assignment is completed.

### Ambulance Locations

Location records include:

- Ambulance reference
- Latitude and longitude
- Recorded timestamp

The application uses the latest saved location when displaying recorded ambulance positions.

## 5. Demonstration Data

The current prototype contains:

- 23 demonstration ambulances.
- 43 demonstration healthcare facility records.
- Demonstration emergency requests and assignment records.
- Demonstration driver accounts.

The ambulance and hospital datasets are illustrative. Facility suitability and recorded capacity have not been verified as live operational information.

## 6. Database Constraints and Integrity

The database uses relational constraints to maintain consistency, including:

- UUID primary keys.
- Foreign-key relationships between related records.
- Status validation constraints.
- Unique active-assignment rules.
- Non-negative validation for recorded estimated arrival minutes.

Database transactions are used by the backend when performing related operations.

## 7. Database Access

The FastAPI backend communicates with Neon PostgreSQL through the database helper module:

`backend/app/db.py`

The application uses:

- `psycopg2-binary`
- PostgreSQL connections
- `RealDictCursor`
- Transaction commit and rollback handling
- Environment-based database configuration

The database connection string is stored in the backend environment as `DATABASE_URL`.

## 8. Security and Privacy Considerations

- Database credentials must remain in environment variables.
- Database secrets must never be committed to GitHub.
- Demonstration records must not contain real patient information.
- Driver and tracking credentials must not be exposed publicly.
- Database access should use appropriate permissions and secure connections.

## 9. Limitations

This database supports a research and simulation prototype.

It does not establish:

- Live hospital capacity.
- Verified emergency department availability.
- Official ambulance dispatch.
- A production-grade patient record system.
- Guaranteed real-time GPS tracking.

## 10. Future Improvements

Potential future database improvements include:

- Verified hospital and emergency service datasets.
- Auditable assignment history.
- More detailed location history and retention policies.
- Role-based access control.
- Stronger authentication and authorization.
- Database backup and recovery procedures.
- Data validation and monitoring.

---

**Project:** ResQRoute AI  
**Database:** Neon PostgreSQL  
**Purpose:** Academic research and simulation prototype
