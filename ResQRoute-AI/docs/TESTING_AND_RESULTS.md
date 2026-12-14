# ResQRoute AI
## Testing and Results

### 1. Introduction

This document describes the manual testing performed on the ResQRoute AI simulation prototype.

Testing focused on the administrative dashboard, driver dashboard, backend integration, assignment lifecycle, GPS updates, navigation and mobile responsiveness.

The results represent reported manual testing, not formal independent verification.

### 2. Testing Environment

| Component | Environment |
|---|---|
| Frontend | Next.js 14 |
| Backend | FastAPI |
| Database | Neon PostgreSQL |
| Frontend deployment | Vercel |
| Backend deployment | Render |
| Map | Leaflet and OpenStreetMap |
| Routing | OSRM |
| Mobile testing | Android device |
| Version control | GitHub |

### 3. Administrative Dashboard Testing

| Test | Expected behaviour | Reported result |
|---|---|---|
| Open dashboard | Dashboard loads | Successful |
| Overview | Summary metrics display | Successful |
| Ambulance Fleet | Fleet records display | Successful |
| Hospitals | Facility records display | Successful |
| Test Requests | Emergency requests display | Successful |
| Find Nearest | Matching candidates display | Successful |
| Map Prototype | Map interface displays | Successful |
| Driver Management | Driver management opens | Successful |

### 4. Mobile Responsiveness Testing

The following dashboard sections were manually checked on a mobile device:

| Section | Reported result |
|---|---|
| Main dashboard navigation | Correct |
| Overview | Correct |
| Ambulance Fleet | Correct |
| Hospitals | Correct |
| Test Requests | Correct |
| Find Nearest | Correct |
| Map Prototype | Correct |
| Driver Management | Correct |

The mobile sidebar navigation and section interactions were also checked.

### 5. Emergency Request Testing

Test procedure:

1. Create a demonstration emergency request.
2. Verify that the request appears in the dashboard.
3. Check the displayed emergency type and priority.
4. Verify that the initial status is Pending.

**Reported result:** All tested steps worked correctly.

### 6. Ambulance Matching Testing

Test procedure:

1. Open Find Nearest.
2. Select a demonstration emergency request.
3. Retrieve available ambulance candidates.
4. Review the calculated distances and recommendation scores.

**Reported result:** Matching candidates were displayed correctly.

The matching calculation uses straight-line Haversine distance and weighted scoring. It does not represent road-distance optimization.

### 7. Assignment Testing

Test procedure:

1. Select an available ambulance.
2. Assign it to a pending request.
3. Verify the request status.
4. Open the driver dashboard.
5. Confirm that the driver can view and accept the assignment.

**Reported result:** The assignment workflow worked correctly.

### 8. Driver Lifecycle Testing

| Stage | Expected behaviour | Reported result |
|---|---|---|
| Assigned | Driver sees assignment | Successful |
| En Route | Pickup navigation begins | Successful |
| Arrived | Arrival status updates | Successful |
| Transporting | Hospital navigation begins | Successful |
| Completed | Assignment completes | Successful |

### 9. GPS and Navigation Testing

Testing was performed using an Android device.

Reported observations:

- Device GPS permission was granted.
- GPS tracking started successfully.
- The blue ambulance marker moved as the reported device position changed.
- The route was recalculated after sufficient movement.
- The pickup destination was displayed during the pickup journey.
- The navigation destination changed to the hospital during the transporting stage.

The test demonstrates foreground device location updates and map-route recalculation under the tested conditions. It does not establish reliable background tracking.

### 10. Completion Testing

After the driver completed the assignment, the following behaviour was checked:

- Assignment status changed to Completed.
- The active assignment disappeared from the active list.
- The ambulance returned to Available.
- The completed request remained visible in the dashboard.

**Reported result:** All tested completion steps worked correctly.

### 11. Overall Manual Test Summary

<badge color="success">Reported manual tests passed</badge>

| Test category | Outcome |
|---|---|
| Administrative dashboard | Successful |
| Mobile navigation | Successful |
| Emergency request creation | Successful |
| Ambulance matching | Successful |
| Administrative assignment | Successful |
| Driver acceptance | Successful |
| Pickup navigation | Successful |
| Hospital navigation | Successful |
| GPS updates | Successful |
| Assignment completion | Successful |
| Ambulance availability reset | Successful |

### 12. Testing Limitations

The project has not established:

- Formal emergency-service validation.
- Clinical or medical suitability.
- Large-scale concurrent-user performance.
- Independent penetration-test results.
- Guaranteed GPS continuity.
- Live traffic routing accuracy.
- Live hospital capacity accuracy.
- Operational readiness for emergency dispatch.

### 13. Conclusion

The reported manual tests demonstrate that the principal ResQRoute AI prototype workflow functions across the administrative dashboard, backend, database and driver interface.

The results support an academic demonstration of the implemented features. Additional independent security, performance, safety and operational testing would be required before considering any real-world application.
