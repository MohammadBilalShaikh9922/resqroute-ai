# ResQRoute AI
## Features and End-to-End Workflow

### 1. Introduction

ResQRoute AI is an ambulance routing and coordination simulation prototype. It demonstrates how administrators and drivers can interact through a centralized web application to manage emergency requests, ambulance assignments, location updates and navigation.

This document describes the main features and the complete demonstration workflow.

### 2. Administrative Dashboard

The administrative dashboard provides a centralized interface for managing the demonstration system.

Its main sections include:

| Section | Functionality |
|---|---|
| Overview | Displays a summary of system information |
| Ambulance Fleet | Displays and manages ambulance records |
| Hospitals | Displays hospital and healthcare-facility records |
| Test Requests | Creates and manages demonstration emergency requests |
| Find Nearest | Identifies nearby available ambulances |
| Map Prototype | Displays geographical information |
| Driver Management | Provides access to driver management |

The dashboard includes responsive navigation for desktop and mobile devices.

### 3. Ambulance Fleet Management

The ambulance fleet module provides access to stored ambulance records.

Each ambulance record can contain:

- Vehicle code
- Operator name
- Vehicle type
- Availability status
- Last known address
- Latitude and longitude
- Demonstration record indicator

Supported availability statuses include:

- Available
- Busy
- Offline
- Maintenance

The records represent demonstration vehicles, not a live ambulance fleet.

### 4. Hospital Directory

The hospital module displays stored hospital and healthcare-facility records.

Records can contain:

- Facility name
- Address
- Latitude and longitude
- Available specialty information
- Recorded emergency capacity
- Active status

The stored capacity values are sample or recorded data. They are not connected to live hospital systems.

Not every listed healthcare facility should be assumed to provide every type of emergency service.

### 5. Emergency Request Management

The emergency request module allows the administrator to create and manage demonstration emergency requests.

A request may contain:

- Caller name
- Contact number
- Pickup address
- Emergency type
- Priority
- Notes
- Pickup coordinates
- Request status

Supported priority levels:

- Critical
- High
- Medium
- Low

Supported request statuses:

- Pending
- Assigned
- En Route
- Completed
- Cancelled

The application is intended for sample data. Real patient information must not be entered.

### 6. Nearest-Ambulance Matching

The Find Nearest feature compares the geographical coordinates of an emergency request with available ambulance coordinates.

The backend uses the Haversine formula to calculate straight-line distance.

The process is:

1. Obtain the emergency pickup coordinates.
2. Retrieve eligible available ambulance records.
3. Calculate the geographical distance to each ambulance.
4. Compare the calculated distances.
5. Display nearby candidates for administrative review.

**Important:** This calculation measures straight-line distance, not road distance. It does not determine the fastest ambulance or account for live traffic.

The feature is a matching simulation and does not automatically dispatch an ambulance.

### 7. Driver Dashboard

The driver dashboard provides a separate interface for demonstration drivers.

It supports:

- Username-only demonstration login
- Viewing pending requests
- Viewing available ambulance information
- Accepting an assignment
- Viewing active assignments
- Updating assignment status
- Starting and stopping GPS tracking
- Viewing pickup and hospital navigation

The demonstration login is not production-grade identity verification.

### 8. Assignment Management

The administrator can assign an ambulance to an emergency request.

The driver can then view and accept the assignment through the driver dashboard.

The assignment connects the relevant:

- Emergency request
- Ambulance
- Driver
- Assigned hospital, where applicable

The backend validates assignment operations and prevents an ambulance or driver from taking another active assignment where the relevant constraints apply.

### 9. Assignment Lifecycle

The prototype supports the following assignment lifecycle:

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

**Assigned:** The ambulance assignment has been created and is available to the driver.

**En Route:** The driver begins the journey toward the pickup location.

**Arrived:** The driver indicates arrival at the pickup location.

**Transporting:** The driver begins the hospital journey. The navigation destination changes from the pickup location to the assigned hospital.

**Completed:** The driver completes the assignment. The ambulance is released back to the available state.

### 10. GPS Tracking

The driver dashboard can use the browser's Geolocation API to obtain device coordinates.

The tracking workflow is:

1. The driver starts GPS tracking.
2. The browser requests location permission if needed.
3. The browser reports the device coordinates.
4. The frontend sends permitted updates to the backend.
5. The backend validates and stores accepted location updates.
6. The driver map reflects the reported position.

GPS tracking depends on device permission, connectivity and an active tracking session.

Mobile browsers may suspend background tracking. The prototype does not guarantee continuous location updates.

### 11. Driver Navigation Map

The navigation map uses:

- Leaflet
- React Leaflet
- OpenStreetMap map tiles
- OSRM road-route information

The map displays:

- Driver's reported position
- Pickup location
- Hospital destination
- Road route
- Route distance
- Baseline estimated travel time
- Turn-by-turn route information when available
- A control to recenter the map on the driver's location

The navigation destination changes according to the assignment stage:

| Assignment stage | Navigation destination |
|---|---|
| En Route | Pickup location |
| Arrived | Pickup location |
| Transporting | Assigned hospital |

The displayed route and travel-time estimate do not account for live traffic, emergency vehicle priority or guaranteed arrival times.

### 12. Complete End-to-End Workflow

The demonstration workflow is:

**Step 1 — Create an Emergency Request**

The administrator creates a sample emergency request and provides its pickup information and priority.

**Step 2 — Review the Request**

The new request appears in the administrative dashboard with pending status.

**Step 3 — Find Nearby Ambulances**

The administrator opens Find Nearest to compare available ambulance coordinates with the pickup location.

**Step 4 — Assign an Ambulance**

The administrator selects an available ambulance and assigns it to the request.

**Step 5 — Driver Accepts the Assignment**

The driver logs in and views the assignment in the driver dashboard.

**Step 6 — Start Pickup Journey**

The driver updates the assignment to En Route. The map displays the route toward the pickup location.

**Step 7 — Arrive at Pickup**

The driver updates the assignment status to Arrived.

**Step 8 — Begin Hospital Journey**

The driver updates the assignment to Transporting. The map changes its destination to the assigned hospital.

**Step 9 — Complete the Assignment**

The driver marks the assignment as Completed.

**Step 10 — Update System Availability**

The backend records the completed assignment and releases the ambulance back to the Available state.

### 13. Testing of the Demonstration Workflow

The project owner reported successful manual testing of the following workflow:

| Test | Reported result |
|---|---|
| Emergency request creation | Successful |
| Pending request display | Successful |
| Nearest-ambulance matching | Successful |
| Administrative assignment | Successful |
| Driver assignment acceptance | Successful |
| Pickup navigation | Successful |
| Arrived status update | Successful |
| Hospital navigation | Successful |
| Completion status update | Successful |
| Ambulance availability reset | Successful |
| Mobile dashboard navigation | Successful |
| Android GPS and route updates | Successful |

These results describe manual prototype testing. They are not formal safety, clinical, security or performance validation.

### 14. System Limitations

The current implementation does not provide:

- Real emergency dispatch
- Official emergency-service integration
- Live ambulance fleet connectivity
- Live traffic-aware routing
- Live hospital capacity information
- Guaranteed continuous background GPS
- Verified emergency-service suitability for every facility
- Guaranteed ambulance arrival times

### 15. Conclusion

ResQRoute AI demonstrates an integrated workflow connecting emergency request management, geographical ambulance matching, administrative assignment, driver interaction, GPS location updates and map-based navigation.

The prototype provides a practical foundation for academic demonstrations and further research into smart emergency response coordination.
