# ResQRoute AI
## Limitations and Future Scope

### 1. Introduction

ResQRoute AI is an academic and research-oriented ambulance coordination simulation prototype.

Although the project demonstrates emergency request management, ambulance matching, driver assignment, GPS updates and map-based navigation, several limitations remain.

This document identifies the current limitations and possible future improvements.

### 2. Current Limitations

#### 2.1 Demonstration Data

The prototype uses sample ambulance, driver, emergency request and hospital records.

These records do not represent a verified operational emergency-service network.

#### 2.2 Ambulance Matching

The current matching system uses Haversine straight-line distance and weighted suitability scoring.

Limitations include:

- No live road-distance comparison during matching.
- No live traffic information.
- No verified road restrictions.
- No real-time emergency vehicle availability.
- No guarantee that the highest-scoring candidate is the fastest response.

#### 2.3 Hospital Information

Hospital and healthcare-facility information is stored in the demonstration database.

The prototype does not receive live information about:

- Emergency department availability.
- Available beds.
- Specialist availability.
- Medical equipment.
- Current patient load.

Recorded capacity values must not be interpreted as live hospital capacity.

#### 2.4 GPS Tracking

GPS tracking relies on browser-based device location.

It requires:

- Device location permission.
- An active tracking session.
- Internet connectivity.
- A functioning device and browser.

Mobile operating systems and browsers may suspend background tracking.

#### 2.5 Navigation

The driver map uses OpenStreetMap tiles and OSRM routing information.

It does not provide:

- Live traffic-aware route optimization.
- Emergency traffic-signal priority.
- Guaranteed arrival times.
- Verified ambulance-specific road restrictions.

#### 2.6 Authentication and Security

The current driver login is designed for demonstration use.

The username-only login is not equivalent to secure production authentication.

The project has not undergone a complete independent security audit.

#### 2.7 Scalability and Availability

The prototype has not been validated for:

- Large numbers of concurrent users.
- High-volume location updates.
- Production-level uptime.
- Disaster recovery.
- High availability under infrastructure failure.

### 3. Future Scope

#### 3.1 Secure Authentication

Future improvements could include:

- Strong driver authentication.
- Secure password storage.
- Role-based access control.
- Multi-factor authentication.
- Secure session management.
- Audit logging.

#### 3.2 Live Ambulance Integration

A future version could integrate with authorized ambulance operators to receive verified vehicle availability and location information.

This would require formal agreements, secure integrations and appropriate consent.

#### 3.3 Improved Route Optimization

Potential improvements include:

- Road-network distance-based matching.
- Traffic-aware routing.
- Dynamic route recalculation.
- Road closure information.
- Emergency vehicle routing constraints.

#### 3.4 Hospital Integration

With authorized hospital partnerships, future versions could retrieve verified information about emergency services and operational availability.

Such integrations would require reliable data sources and appropriate validation.

#### 3.5 Improved GPS Tracking

Future development could investigate:

- More reliable foreground location updates.
- Better network interruption handling.
- Location timestamp monitoring.
- Stale-location indicators.
- Secure device registration.
- Improved tracking-session management.

Any background location feature would need to respect operating-system restrictions, user consent and privacy requirements.

#### 3.6 Advanced Matching Algorithms

The weighted matching system could be extended with:

- Road-network travel estimates.
- Vehicle capability verification.
- Validated hospital-service information.
- Uncertainty-aware scoring.
- Historical performance analysis.
- Transparent recommendation explanations.

Any algorithm used for real emergency decisions would require rigorous validation and human oversight.

#### 3.7 Monitoring and Reliability

Potential improvements include:

- Centralized application logs.
- Error monitoring.
- Automated tests.
- Performance monitoring.
- Database backup and recovery.
- Rate limiting.
- Load testing.

### 4. Research Opportunities

The project can support further research into:

1. Geographical ambulance allocation.
2. Weighted emergency resource matching.
3. Dynamic route selection.
4. Real-time location data processing.
5. Distributed emergency coordination systems.
6. Healthcare facility data integration.
7. Mobile-based location monitoring.

### 5. Responsible Development Requirements

Before any real-world emergency-service use, the system would require:

- Formal engagement with emergency-service authorities.
- Verified ambulance and hospital data.
- Secure authentication and authorization.
- Privacy and data-protection compliance.
- Independent cybersecurity assessment.
- Clinical and operational validation.
- Reliability and disaster-recovery testing.
- Human oversight and fallback procedures.

### 6. Conclusion

ResQRoute AI establishes a working simulation foundation for exploring smart ambulance coordination.

Its future development could investigate more reliable location services, secure integrations, improved routing and verified operational data.

The current prototype must remain separate from actual emergency dispatch operations until the required technical, legal, safety and operational validation has been completed.
