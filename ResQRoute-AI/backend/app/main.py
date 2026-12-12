
import os
from datetime import datetime
from typing import Optional
from uuid import UUID

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict

from .db import fetch_all, fetch_one, execute_returning


app = FastAPI(
    title="ResQRoute AI API",
    description="Prototype API for smart ambulance coordination in Pune.",
    version="1.5.0",
)


# --------------------------------------------------
# 1. CORS CONFIGURATION
# --------------------------------------------------

origins_raw = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
origins = [item.strip() for item in origins_raw.split(",") if item.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if origins == ["*"] else origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)


# --------------------------------------------------
# 2. REQUEST MODELS
# --------------------------------------------------

class EmergencyRequestCreate(BaseModel):
    caller_name: str = Field(min_length=2, max_length=100)
    contact_number: str = Field(min_length=7, max_length=20)
    pickup_address: str = Field(min_length=5, max_length=300)
    emergency_type: str = Field(min_length=3, max_length=80)
    priority: str = Field(
        default="high",
        pattern="^(critical|high|medium|low)$"
    )
    notes: Optional[str] = Field(default=None, max_length=500)


class AmbulanceCreate(BaseModel):
    vehicle_code: str = Field(min_length=2, max_length=30)
    operator_name: str = Field(min_length=2, max_length=120)
    vehicle_type: str = Field(default="BLS", min_length=2, max_length=60)
    status: str = Field(
        default="available",
        pattern="^(available|busy|offline|maintenance)$"
    )
    last_known_address: Optional[str] = Field(
        default=None,
        max_length=300
    )
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


class AmbulanceStatusUpdate(BaseModel):
    status: str = Field(
        pattern="^(available|busy|offline|maintenance)$"
    )


class HospitalCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    address: str = Field(min_length=5, max_length=300)
    phone: Optional[str] = Field(default=None, max_length=30)
    emergency_capacity: int = Field(default=0, ge=0)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


class HospitalUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    address: Optional[str] = Field(default=None, min_length=5, max_length=300)
    phone: Optional[str] = Field(default=None, max_length=30)
    emergency_capacity: Optional[int] = Field(default=None, ge=0)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    is_active: Optional[bool] = None


class EmergencyRequestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    caller_name: str
    contact_number: str
    pickup_address: str
    emergency_type: str
    priority: str
    status: str
    created_at: datetime


# --------------------------------------------------
# 3. ROOT AND HEALTH ENDPOINTS
# --------------------------------------------------

@app.get("/")
def root():
    return {
        "name": "ResQRoute AI API",
        "status": "running",
        "version": "1.5.0",
    }


@app.get("/health")
def health():
    try:
        row = fetch_one("SELECT NOW() AS database_time")

        return {
            "status": "ok",
            "database": "connected",
            "database_time": (
                row["database_time"].isoformat() if row else None
            ),
        }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed."
        )


# --------------------------------------------------
# 4. DASHBOARD OVERVIEW
# --------------------------------------------------

@app.get("/api/v1/overview")
def overview():
    try:
        row = fetch_one("""
            SELECT
                (SELECT COUNT(*) FROM ambulances) AS total_ambulances,
                (SELECT COUNT(*) FROM ambulances
                    WHERE status = 'available') AS available_ambulances,
                (SELECT COUNT(*) FROM hospitals
                    WHERE is_active = TRUE) AS active_hospitals,
                (SELECT COUNT(*) FROM emergency_requests
                    WHERE status IN ('pending','assigned','en_route'))
                    AS active_requests
        """)

        return {
            "city": "Pune",
            "metrics": row,
            "generated_at": datetime.utcnow().isoformat() + "Z",
            "mode": "prototype",
        }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load dashboard."
        )


# --------------------------------------------------
# 5. AMBULANCE FLEET MANAGEMENT
# --------------------------------------------------

@app.get("/api/v1/ambulances")
def list_ambulances():
    try:
        return fetch_all("""
            SELECT
                id::text AS id,
                vehicle_code,
                operator_name,
                vehicle_type,
                status,
                last_known_address,
                latitude,
                longitude,
                is_demo,
                created_at,
                updated_at
            FROM ambulances
            ORDER BY vehicle_code
        """)

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load ambulances."
        )


@app.post("/api/v1/ambulances", status_code=201)
def register_ambulance(payload: AmbulanceCreate):
    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(
            status_code=422,
            detail="Provide both latitude and longitude, or leave both empty."
        )

    try:
        row = execute_returning("""
            INSERT INTO ambulances (
                vehicle_code,
                operator_name,
                vehicle_type,
                status,
                last_known_address,
                latitude,
                longitude,
                is_demo
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, TRUE)
            RETURNING
                id::text AS id,
                vehicle_code,
                operator_name,
                vehicle_type,
                status,
                last_known_address,
                latitude,
                longitude,
                is_demo,
                created_at,
                updated_at
        """, (
            payload.vehicle_code.strip().upper(),
            payload.operator_name.strip(),
            payload.vehicle_type.strip().upper(),
            payload.status,
            payload.last_known_address.strip()
                if payload.last_known_address else None,
            payload.latitude,
            payload.longitude,
        ))

        return row

    except Exception:
        raise HTTPException(
            status_code=503,
            detail=(
                "Could not register ambulance. "
                "Check whether the vehicle code already exists."
            )
        )


@app.patch("/api/v1/ambulances/{ambulance_id}/status")
def update_ambulance_status(
    ambulance_id: UUID,
    payload: AmbulanceStatusUpdate
):
    try:
        row = execute_returning("""
            UPDATE ambulances
            SET
                status = %s,
                updated_at = NOW()
            WHERE id = %s
            RETURNING
                id::text AS id,
                vehicle_code,
                operator_name,
                vehicle_type,
                status,
                last_known_address,
                latitude,
                longitude,
                updated_at
        """, (
            payload.status,
            str(ambulance_id),
        ))

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Ambulance not found."
            )

        return {
            "message": "Ambulance status updated successfully.",
            "ambulance": row,
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not update ambulance status."
        )


@app.delete("/api/v1/ambulances/{ambulance_id}")
def remove_ambulance(ambulance_id: UUID):
    try:
        row = execute_returning("""
            DELETE FROM ambulances
            WHERE id = %s
              AND is_demo = TRUE
            RETURNING
                id::text AS id,
                vehicle_code,
                operator_name
        """, (str(ambulance_id),))

        if not row:
            raise HTTPException(
                status_code=404,
                detail=(
                    "Demo ambulance not found. "
                    "Only demonstration vehicles can be removed."
                )
            )

        return {
            "message": "Demonstration ambulance removed successfully.",
            "ambulance": row,
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=409,
            detail=(
                "This ambulance could not be removed because it may be "
                "linked to existing records. Existing records were not "
                "intentionally deleted."
            )
        )


# --------------------------------------------------
# 6. HOSPITAL MANAGEMENT
# --------------------------------------------------

@app.get("/api/v1/hospitals")
def list_hospitals():
    """Return active and inactive hospitals for management."""
    try:
        return fetch_all("""
            SELECT
                id::text AS id,
                name,
                address,
                phone,
                emergency_capacity,
                latitude,
                longitude,
                is_active,
                is_demo
            FROM hospitals
            ORDER BY name
        """)

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load hospitals."
        )


@app.post("/api/v1/hospitals", status_code=201)
def register_hospital(payload: HospitalCreate):
    name = payload.name.strip()
    address = payload.address.strip()

    if len(name) < 2:
        raise HTTPException(
            status_code=422,
            detail="Hospital name must contain at least 2 characters."
        )

    if len(address) < 5:
        raise HTTPException(
            status_code=422,
            detail="Hospital address must contain at least 5 characters."
        )

    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(
            status_code=422,
            detail="Provide both latitude and longitude, or leave both empty."
        )

    try:
        row = execute_returning("""
            INSERT INTO hospitals (
                name,
                address,
                phone,
                emergency_capacity,
                latitude,
                longitude,
                is_active,
                is_demo
            )
            VALUES (%s, %s, %s, %s, %s, %s, TRUE, TRUE)
            RETURNING
                id::text AS id,
                name,
                address,
                phone,
                emergency_capacity,
                latitude,
                longitude,
                is_active,
                is_demo
        """, (
            name,
            address,
            payload.phone.strip() if payload.phone else None,
            payload.emergency_capacity,
            payload.latitude,
            payload.longitude,
        ))

        return {
            "message": "Demonstration hospital registered successfully.",
            "hospital": row,
        }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail=(
                "Could not register hospital. "
                "Please check the submitted details."
            )
        )


@app.patch("/api/v1/hospitals/{hospital_id}")
def update_hospital(
    hospital_id: UUID,
    payload: HospitalUpdate
):
    """Update only demonstration hospital records."""
    changes = payload.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=400,
            detail="No hospital fields were provided for update."
        )

    if "name" in changes:
        if changes["name"] is None or len(changes["name"].strip()) < 2:
            raise HTTPException(
                status_code=422,
                detail="Hospital name must contain at least 2 characters."
            )
        changes["name"] = changes["name"].strip()

    if "address" in changes:
        if changes["address"] is None or len(changes["address"].strip()) < 5:
            raise HTTPException(
                status_code=422,
                detail="Hospital address must contain at least 5 characters."
            )
        changes["address"] = changes["address"].strip()

    if "phone" in changes and changes["phone"] is not None:
        changes["phone"] = changes["phone"].strip() or None

    if "latitude" in changes or "longitude" in changes:
        current = fetch_one("""
            SELECT latitude, longitude
            FROM hospitals
            WHERE id = %s AND is_demo = TRUE
        """, (str(hospital_id),))

        if not current:
            raise HTTPException(
                status_code=404,
                detail="Demonstration hospital not found."
            )

        latitude = changes.get("latitude", current["latitude"])
        longitude = changes.get("longitude", current["longitude"])

        if (latitude is None) != (longitude is None):
            raise HTTPException(
                status_code=422,
                detail="Provide both latitude and longitude, or clear both."
            )

    allowed_fields = {
        "name",
        "address",
        "phone",
        "emergency_capacity",
        "latitude",
        "longitude",
        "is_active",
    }

    if not set(changes).issubset(allowed_fields):
        raise HTTPException(
            status_code=400,
            detail="One or more hospital fields are not editable."
        )

    assignments = ", ".join(
        f"{field} = %s" for field in changes
    )
    values = list(changes.values())

    try:
        row = execute_returning(
            f"""
            UPDATE hospitals
            SET {assignments}
            WHERE id = %s
              AND is_demo = TRUE
            RETURNING
                id::text AS id,
                name,
                address,
                phone,
                emergency_capacity,
                latitude,
                longitude,
                is_active,
                is_demo
            """,
            tuple(values + [str(hospital_id)])
        )

        if not row:
            raise HTTPException(
                status_code=404,
                detail=(
                    "Demonstration hospital not found. "
                    "Only demo hospitals can be updated."
                )
            )

        return {
            "message": "Demonstration hospital updated successfully.",
            "hospital": row,
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not update hospital. Please check the submitted details."
        )


@app.delete("/api/v1/hospitals/{hospital_id}")
def remove_hospital(hospital_id: UUID):
    """Delete only demonstration hospitals."""
    try:
        row = execute_returning("""
            DELETE FROM hospitals
            WHERE id = %s
              AND is_demo = TRUE
            RETURNING
                id::text AS id,
                name,
                address
        """, (str(hospital_id),))

        if not row:
            raise HTTPException(
                status_code=404,
                detail=(
                    "Demonstration hospital not found. "
                    "Only demo hospitals can be removed."
                )
            )

        return {
            "message": "Demonstration hospital removed successfully.",
            "hospital": row,
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=409,
            detail=(
                "This hospital could not be removed because it may be "
                "linked to existing records. Existing records were not "
                "intentionally deleted."
            )
        )


# --------------------------------------------------
# 7. EMERGENCY REQUEST MANAGEMENT
# --------------------------------------------------

@app.get("/api/v1/emergency-requests")
def list_emergency_requests(limit: int = 20):

    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="limit must be between 1 and 100"
        )

    try:
        return fetch_all("""
            SELECT
                id::text AS id,
                caller_name,
                contact_number,
                pickup_address,
                emergency_type,
                priority,
                status,
                created_at
            FROM emergency_requests
            ORDER BY created_at DESC
            LIMIT %s
        """, (limit,))

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load requests."
        )


@app.post("/api/v1/emergency-requests", status_code=201)
def create_emergency_request(payload: EmergencyRequestCreate):
    try:
        row = execute_returning("""
            INSERT INTO emergency_requests (
                caller_name,
                contact_number,
                pickup_address,
                emergency_type,
                priority,
                notes,
                status
            )
            VALUES (%s, %s, %s, %s, %s, %s, 'pending')
            RETURNING
                id::text AS id,
                caller_name,
                contact_number,
                pickup_address,
                emergency_type,
                priority,
                status,
                created_at
        """, (
            payload.caller_name.strip(),
            payload.contact_number.strip(),
            payload.pickup_address.strip(),
            payload.emergency_type.strip(),
            payload.priority,
            payload.notes.strip() if payload.notes else None,
        ))

        return row

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not create request."
        )


# --------------------------------------------------
# 8. SMART AMBULANCE MATCHING
# --------------------------------------------------

@app.get("/api/v1/emergency-requests/{request_id}/matching")
def get_emergency_matching(request_id: UUID):
    """
    Return available demo ambulances and active demo hospitals
    as candidates for a selected demonstration emergency.

    This endpoint does not dispatch vehicles or modify database records.
    """

    try:
        emergency = fetch_one("""
            SELECT
                id::text AS id,
                caller_name,
                pickup_address,
                emergency_type,
                priority,
                status,
                created_at
            FROM emergency_requests
            WHERE id = %s
        """, (str(request_id),))

        if not emergency:
            raise HTTPException(
                status_code=404,
                detail="Emergency request not found."
            )

        ambulances = fetch_all("""
            SELECT
                id::text AS id,
                vehicle_code,
                operator_name,
                vehicle_type,
                status,
                last_known_address,
                latitude,
                longitude
            FROM ambulances
            WHERE status = 'available'
              AND is_demo = TRUE
            ORDER BY vehicle_code
        """) or []

        hospitals = fetch_all("""
            SELECT
                id::text AS id,
                name,
                address,
                emergency_capacity,
                latitude,
                longitude,
                is_active
            FROM hospitals
            WHERE is_active = TRUE
              AND is_demo = TRUE
            ORDER BY name
        """) or []

        return {
            "mode": "simulation",
            "request": emergency,
            "matching_summary": {
                "priority": emergency["priority"],
                "available_demo_ambulances": len(ambulances),
                "active_demo_hospitals": len(hospitals),
                "ambulance_candidates_found": len(ambulances) > 0,
                "hospital_candidates_found": len(hospitals) > 0,
            },
            "ambulance_candidates": ambulances,
            "hospital_candidates": hospitals,
            "matching_information": {
                "distance_matching_available": False,
                "live_traffic_available": False,
                "live_hospital_capacity_available": False,
                "automatic_dispatch": False,
                "message": (
                    "Candidates are listed using availability and active "
                    "demo status. The emergency request currently has no "
                    "pickup coordinates, so distance-based ranking and "
                    "route or ETA calculations are not available. "
                    "Hospital capacity is recorded demonstration data, "
                    "not live bed availability."
                ),
            },
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not generate matching candidates."
        )
