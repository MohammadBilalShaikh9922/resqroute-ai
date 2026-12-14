# ResQRoute AI
## API Documentation

### 1. Introduction

ResQRoute AI uses a REST API developed with FastAPI and Python. The API connects the Next.js frontend with the PostgreSQL database.

The backend application is version 2.0.0.

**Production API:**

https://resqroute-ai-backend.onrender.com

**Interactive Swagger documentation:**

https://resqroute-ai-backend.onrender.com/docs

### 2. API Base URL

Production:

```text
https://resqroute-ai-backend.onrender.com
```

Local development:

```text
http://127.0.0.1:8000
```

Most application endpoints use the prefix:

```text
/api/v1/
```

### 3. HTTP Methods

| Method | Purpose |
|---|---|
| GET | Retrieve records or information |
| POST | Create records or submit operations |
| PATCH | Update existing records |
| DELETE | Delete eligible demonstration records |

### 4. Health and Overview APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API root information |
| GET | `/health` | API and database health |
| GET | `/api/v1/overview` | Dashboard summary metrics |

### 5. Ambulance APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/ambulances` | List ambulances |
| POST | `/api/v1/ambulances` | Register a demonstration ambulance |
| PATCH | `/api/v1/ambulances/{ambulance_id}` | Update a demonstration ambulance |
| PATCH | `/api/v1/ambulances/{ambulance_id}/status` | Update ambulance status |
| DELETE | `/api/v1/ambulances/{ambulance_id}` | Remove a demonstration ambulance |

Supported ambulance statuses:

- available
- busy
- offline
- maintenance

### 6. Hospital APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/hospitals` | List hospital records |
| POST | `/api/v1/hospitals` | Register a demonstration hospital |
| PATCH | `/api/v1/hospitals/{hospital_id}` | Update a demonstration hospital |
| DELETE | `/api/v1/hospitals/{hospital_id}` | Remove a demonstration hospital |

Supported specialty values include:

- general
- trauma
- cardiology
- emergency_medicine
- neurology
- pediatrics
- maternity
- primary_care

### 7. Emergency Request APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/emergency-requests` | List emergency requests |
| POST | `/api/v1/emergency-requests` | Create a demonstration emergency request |
| PATCH | `/api/v1/emergency-requests/{request_id}` | Update request details |
| DELETE | `/api/v1/emergency-requests/{request_id}` | Delete an eligible demonstration request |

The list endpoint accepts an optional `limit` query parameter between 1 and 100. Its default value is 20.

Supported priorities:

- critical
- high
- medium
- low

### 8. Matching API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/emergency-requests/{request_id}/matching` | Generate weighted ambulance and hospital matching recommendations |

The matching endpoint:

- Retrieves an emergency request.
- Retrieves available demonstration ambulances.
- Retrieves active demonstration hospital records.
- Calculates geographical distances where coordinates are available.
- Calculates weighted suitability scores.
- Ranks candidates.
- Returns recommendation explanations.

The algorithm identifier is `weighted-matching-v2`.

This is a read-only simulation. It does not create assignments or dispatch ambulances.

### 9. Additional API Routers

The FastAPI application also registers three separate routers:

| Router module | Functionality |
|---|---|
| `app/auth.py` | Driver demonstration authentication |
| `app/driver.py` | Driver assignments, lifecycle updates and GPS operations |
| `app/tracking.py` | Tracking administration and location submission |

These routers are registered in `app/main.py`.

For their exact endpoint paths, request bodies, response schemas and authorization requirements, consult the deployed Swagger documentation:

https://resqroute-ai-backend.onrender.com/docs

### 10. Request Validation

The API uses Pydantic models to validate incoming data.

Examples of validation include:

- Required text fields and their maximum lengths.
- Valid emergency priorities.
- Valid ambulance statuses.
- Valid geographical coordinate ranges.
- Non-negative hospital capacity values.
- Valid hospital specialty categories.
- Paired latitude and longitude values.

Invalid requests can return HTTP 422.

### 11. HTTP Response Codes

| Code | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Record created |
| 400 | Invalid operation or request |
| 404 | Requested record not found |
| 409 | Operation conflict |
| 422 | Request validation failed |
| 503 | Service or database operation unavailable |

Additional status codes may be returned by the driver, authentication and tracking routers.

### 12. Security and Access

The application uses environment-based configuration for sensitive credentials.

Certain tracking and driver administration operations require protected credentials.

Driver authentication in the current demonstration prototype must not be considered production-grade identity verification.

Do not expose private secrets or authentication tokens in public documentation or source control.

### 13. API Testing

The API can be explored through Swagger UI.

1. Open the API documentation URL.
2. Expand an endpoint.
3. Select Try it out.
4. Enter the required parameters.
5. Execute the request.
6. Review the response and HTTP status.

Use demonstration records only.

### 14. API Limitations

- Matching uses geographical scoring rather than live traffic-aware optimization.
- Straight-line distance is not road distance.
- The API does not connect to official emergency dispatch systems.
- Hospital capacity values are not live.
- Matching does not automatically dispatch an ambulance.
- The API has not undergone complete production security or load validation.

### 15. Conclusion

The ResQRoute AI API provides the backend services required for the demonstration dashboard, emergency request management, ambulance matching, driver workflows and location tracking.
