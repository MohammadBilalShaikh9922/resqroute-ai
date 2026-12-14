# ResQRoute AI
## Project Overview and Problem Statement

### 1. Introduction

ResQRoute AI is a smart ambulance routing and coordination simulation prototype designed to demonstrate how digital technologies can support emergency response coordination.

The project provides an administrative dashboard, a driver dashboard, ambulance and hospital records, emergency request management, nearest-ambulance matching, and map-based driver navigation.

The prototype is developed around a demonstration environment using sample ambulance, hospital and emergency-request data.

### 2. Problem Statement

Emergency response coordination involves several important activities:

- Receiving and recording emergency requests.
- Identifying available ambulances.
- Matching an ambulance with an emergency request.
- Communicating assignment information to the driver.
- Monitoring the ambulance's reported location.
- Navigating toward the pickup location.
- Demonstrating the subsequent journey toward a hospital.

When these activities are handled through disconnected systems or manual processes, coordinating the information can become difficult.

ResQRoute AI explores how a centralized digital platform can bring these activities together in a single demonstration environment.

### 3. Proposed Solution

ResQRoute AI provides a web-based platform with two main interfaces:

**Administrative Dashboard**

The administrator can:

- View an overview of the demonstration system.
- Review ambulance records.
- Review hospital and healthcare-facility records.
- Create and manage demonstration emergency requests.
- Identify nearby available ambulances using straight-line distance.
- Assign ambulances to requests.
- Access driver management.

**Driver Dashboard**

The driver can:

- Log in using a demonstration driver account.
- View pending emergency requests.
- Accept an available assignment.
- View pickup and hospital destinations.
- Share device GPS coordinates while tracking is active.
- Update the assignment lifecycle.
- Complete an assignment.

### 4. Project Objectives

The main objectives are:

1. Develop a centralized ambulance coordination simulation.
2. Demonstrate emergency request management.
3. Implement nearest-ambulance matching using geographical coordinates.
4. Provide a driver-facing assignment interface.
5. Demonstrate GPS-based location updates.
6. Display road routes on an interactive map.
7. Support a complete assignment lifecycle.
8. Develop a responsive interface for desktop and mobile devices.
9. Integrate a web frontend with a cloud-hosted backend and database.

### 5. Main Features

| Feature | Description |
|---|---|
| Administrative Dashboard | Central interface for the demonstration system |
| Ambulance Fleet | Displays and manages ambulance records |
| Hospital Directory | Displays stored hospital and healthcare-facility records |
| Emergency Requests | Creates and manages demonstration requests |
| Nearest Ambulance | Compares available ambulances using straight-line distance |
| Driver Dashboard | Provides the driver assignment interface |
| Assignment Lifecycle | Demonstrates assignment progress from acceptance to completion |
| GPS Tracking | Receives device location updates during an active tracking session |
| Navigation Map | Displays pickup and hospital routes using map and routing services |
| Mobile Interface | Supports mobile dashboard navigation and driver workflows |

### 6. System Users

**Administrator**

Manages demonstration records, emergency requests and ambulance assignments.

**Driver**

Views and accepts assignments, shares device location during an active session, and updates assignment progress.

Both roles operate within the prototype environment.

### 7. Technology Overview

| Layer | Technology |
|---|---|
| Frontend framework | Next.js 14 |
| UI library | React 18 |
| Programming language | TypeScript |
| Backend framework | FastAPI |
| Backend language | Python |
| Database | PostgreSQL |
| Database hosting | Neon |
| Frontend hosting | Vercel |
| Backend hosting | Render |
| Map library | Leaflet |
| React map integration | React Leaflet |
| Map tiles | OpenStreetMap |
| Road routing | OSRM |
| Version control | Git and GitHub |

### 8. High-Level Workflow

```text
Administrator
      |
      v
Create Emergency Request
      |
      v
Find Nearby Available Ambulances
      |
      v
Select and Assign Ambulance
      |
      v
Driver Views Assignment
      |
      v
Driver Accepts Assignment
      |
      v
Navigate to Pickup Location
      |
      v
Mark Arrived
      |
      v
Begin Hospital Journey
      |
      v
Complete Assignment
      |
      v
Ambulance Becomes Available
```

### 9. Geographical Matching and Navigation

The prototype uses two distinct geographical processes.

**Ambulance Matching**

The nearest-ambulance simulation uses the Haversine formula to calculate straight-line geographical distance between an emergency location and available ambulance coordinates.

This is not road distance and does not establish the fastest ambulance.

**Driver Navigation**

The driver map uses OpenStreetMap tiles and OSRM road-route information to display a route between the driver's reported position and the current destination.

The displayed route and estimated travel time do not account for live traffic or emergency vehicle priority.

### 10. Expected Outcomes

The prototype demonstrates:

- Centralized demonstration emergency request management.
- Geographical comparison of available ambulances.
- Coordination between administrator and driver interfaces.
- A structured assignment lifecycle.
- Map-based navigation between destinations.
- GPS location updates from a permitted device session.
- Responsive desktop and mobile interfaces.

### 11. Project Scope

The project focuses on demonstrating the technical workflow of ambulance coordination.

It does not currently provide:

- Integration with official emergency dispatch services.
- Live ambulance fleet connectivity.
- Live traffic analysis.
- Real-time hospital bed or emergency department availability.
- Guaranteed emergency response times.
- Clinical decision-making or patient diagnosis.
- Verified operational suitability of every stored healthcare facility.

### 12. Conclusion

ResQRoute AI demonstrates how a web-based coordination platform can connect emergency request management, ambulance matching, driver assignment workflows, GPS location updates and map-based navigation.

The project provides a foundation for further academic research and controlled experimentation in smart emergency response coordination.
