import os
import math
from datetime import datetime
from typing import Optional
from uuid import UUID

from fastapi import FastAPI, HTTPException, Header
from .auth import _verify_admin_secret
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict

from .db import fetch_all, fetch_one, execute_returning
from .tracking import router as tracking_router
from .auth import router as driver_auth_router
from .driver import router as driver_router
from .driver_availability import router as driver_availability_router
from .user_auth import router as user_auth_router
from .mobile_profiles import router as mobile_profiles_router
from .driver_request_visibility import (
    router as driver_request_visibility_router,
)
from .emergency_request_distribution import (
    router as emergency_request_distribution_router,
)
from .driver_request_acceptance import (
    router as driver_request_acceptance_router,
)
from .admin_emergency_requests import (
    router as admin_emergency_requests_router,
)
from .driver_ambulance_selection import (
    router as driver_ambulance_selection_router,
)

app = FastAPI(
    title="ResQRoute AI API",
    description="Simulation prototype for smart ambulance coordination in Pune.",
    version="2.0.0",
)

# Register application routers exactly once.
app.include_router(tracking_router)
app.include_router(driver_auth_router)

app.include_router(driver_request_visibility_router)
app.include_router(driver_request_acceptance_router)

app.include_router(driver_router)
app.include_router(driver_availability_router)

app.include_router(user_auth_router)
app.include_router(mobile_profiles_router)

app.include_router(emergency_request_distribution_router)
app.include_router(admin_emergency_requests_router)
app.include_router(driver_ambulance_selection_router)

# --------------------------------------------------
# 1. CORS
# --------------------------------------------------

origins_raw = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
origins = [item.strip() for item in origins_raw.split(",") if item.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if origins == ["*"] else origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=[
        "Content-Type",
        "Authorization",
        "X-Tracking-Admin-Secret",
        "X-Driver-Admin-Secret",
    ],
)


# --------------------------------------------------
# 2. CONSTANTS AND SCORING POLICY
# --------------------------------------------------

ALGORITHM_VERSION = "weighted-matching-v2"
DISTANCE_REFERENCE_KM = 25.0

SPECIALTIES = {
    "general",
    "trauma",
    "cardiology",
    "emergency_medicine",
    "neurology",
    "pediatrics",
    "maternity",
    "primary_care",
}

AMBULANCE_WEIGHTS = {
    "critical": {
        "distance": 0.60,
        "suitability": 0.35,
        "availability": 0.05,
    },
    "high": {
        "distance": 0.50,
        "suitability": 0.40,
        "availability": 0.10,
    },
    "medium": {
        "distance": 0.35,
        "suitability": 0.55,
        "availability": 0.10,
    },
    "low": {
        "distance": 0.25,
        "suitability": 0.65,
        "availability": 0.10,
    },
}

HOSPITAL_WEIGHTS = {
    "critical": {
        "distance": 0.50,
        "specialty": 0.35,
        "capacity": 0.15,
    },
    "high": {
        "distance": 0.40,
        "specialty": 0.40,
        "capacity": 0.20,
    },
    "medium": {
        "distance": 0.30,
        "specialty": 0.45,
        "capacity": 0.25,
    },
    "low": {
        "distance": 0.25,
        "specialty": 0.45,
        "capacity": 0.30,
    },
}


# --------------------------------------------------
# 3. REQUEST MODELS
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
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


class EmergencyRequestUpdate(BaseModel):
    caller_name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    contact_number: Optional[str] = Field(default=None, min_length=7, max_length=20)
    pickup_address: Optional[str] = Field(default=None, min_length=5, max_length=300)
    emergency_type: Optional[str] = Field(default=None, min_length=3, max_length=80)
    priority: Optional[str] = Field(
        default=None,
        pattern="^(critical|high|medium|low)$"
    )
    notes: Optional[str] = Field(default=None, max_length=500)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


class AmbulanceCreate(BaseModel):
    vehicle_code: str = Field(min_length=2, max_length=30)
    operator_name: str = Field(min_length=2, max_length=120)
    vehicle_type: str = Field(default="BLS", min_length=2, max_length=60)
    status: str = Field(
        default="available",
        pattern="^(available|busy|offline|maintenance)$"
    )
    last_known_address: Optional[str] = Field(default=None, max_length=300)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


class AmbulanceUpdate(BaseModel):
    vehicle_code: Optional[str] = Field(default=None, min_length=2, max_length=30)
    operator_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    vehicle_type: Optional[str] = Field(default=None, min_length=2, max_length=60)
    status: Optional[str] = Field(
        default=None,
        pattern="^(available|busy|offline|maintenance)$"
    )
    last_known_address: Optional[str] = Field(default=None, max_length=300)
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
    specialties: list[str] = Field(default_factory=lambda: ["general"])


class HospitalUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    address: Optional[str] = Field(default=None, min_length=5, max_length=300)
    phone: Optional[str] = Field(default=None, max_length=30)
    emergency_capacity: Optional[int] = Field(default=None, ge=0)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    specialties: Optional[list[str]] = None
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
    latitude: Optional[float] = None
    longitude: Optional[float] = None


# --------------------------------------------------
# 4. DISTANCE AND SCORING HELPERS
# --------------------------------------------------

def calculate_distance_km(lat1, lon1, lat2, lon2):
    """Haversine straight-line distance, not road distance or ETA."""

    earth_radius_km = 6371.0

    lat1 = math.radians(float(lat1))
    lon1 = math.radians(float(lon1))
    lat2 = math.radians(float(lat2))
    lon2 = math.radians(float(lon2))

    delta_lat = lat2 - lat1
    delta_lon = lon2 - lon1

    a = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(delta_lon / 2) ** 2
    )

    a = max(0.0, min(1.0, a))
    return round(
        earth_radius_km * 2 * math.asin(math.sqrt(a)),
        2
    )


def calculate_distance_score(distance):
    if distance is None:
        return None

    score = 100 * (
        1 - min(float(distance), DISTANCE_REFERENCE_KM)
        / DISTANCE_REFERENCE_KM
    )
    return round(max(0.0, min(100.0, score)), 2)


def normalize_emergency_type(value):
    value = (value or "").strip().lower()

    if "cardiac" in value or "heart" in value:
        return "cardiac"

    if "accident" in value or "trauma" in value:
        return "trauma"

    if "medical" in value:
        return "medical"

    if "critical" in value:
        return "critical"

    return "general"


def ambulance_suitability(vehicle_type, emergency_type):
    vehicle = (vehicle_type or "").strip().upper()
    emergency = normalize_emergency_type(emergency_type)

    if vehicle == "ALS":
        return 100, "ALS vehicle: higher-level demonstration capability."

    if vehicle == "BLS":
        if emergency in {"cardiac", "trauma", "critical"}:
            return 55, (
                "BLS vehicle: lower demonstration suitability than ALS "
                "for this emergency category."
            )

        return 90, "BLS vehicle: suitable for this general demonstration category."

    if vehicle == "PATIENT TRANSPORT":
        return 30, (
            "Patient transport vehicle: limited suitability for an "
            "emergency response simulation."
        )

    return 50, "Vehicle capability is not classified; neutral suitability score."


def required_hospital_specialties(emergency_type):
    emergency = normalize_emergency_type(emergency_type)

    mapping = {
        "cardiac": {"cardiology", "emergency_medicine", "general"},
        "trauma": {"trauma", "emergency_medicine", "general"},
        "medical": {"general", "emergency_medicine"},
        "critical": {"emergency_medicine", "general"},
        "general": {"general", "emergency_medicine"},
    }

    return mapping.get(emergency, {"general", "emergency_medicine"})


def hospital_suitability(specialties, emergency_type):
    declared = {
        str(item).strip().lower()
        for item in (specialties or [])
    }
    required = required_hospital_specialties(emergency_type)

    matched = sorted(declared.intersection(required))

    if not declared:
        return 30, [], (
            "No declared specialties are recorded; suitability is uncertain."
        )

    if matched:
        score = 100 if len(matched) > 1 else 85
        return score, matched, (
            "Declared specialty match: " + ", ".join(matched) + "."
        )

    if "general" in declared:
        return 60, [], (
            "General specialty recorded; no specific specialty match."
        )

    return 25, [], (
        "No matching declared specialty was found."
    )


def weighted_score(components, weights):
    """Re-normalize weights when a component is unavailable."""

    usable = [
        (name, score, weights[name])
        for name, score in components.items()
        if score is not None and weights.get(name, 0) > 0
    ]

    if not usable:
        return 0.0

    total_weight = sum(weight for _, _, weight in usable)

    if total_weight <= 0:
        return 0.0

    score = sum(
        value * weight
        for _, value, weight in usable
    ) / total_weight

    return round(max(0.0, min(100.0, score)), 2)


def recommendation_label(score):
    if score >= 85:
        return "Strong match"
    if score >= 70:
        return "Good match"
    if score >= 50:
        return "Moderate match"
    return "Limited match"


def add_distance(item, pickup_latitude, pickup_longitude):
    item = dict(item)

    lat = item.get("latitude")
    lon = item.get("longitude")

    if (
        pickup_latitude is not None
        and pickup_longitude is not None
        and lat is not None
        and lon is not None
    ):
        distance = calculate_distance_km(
            pickup_latitude,
            pickup_longitude,
            lat,
            lon,
        )
        item["distance_km"] = distance
        item["distance_status"] = "calculated"
        item["distance_score"] = calculate_distance_score(distance)
    else:
        item["distance_km"] = None
        item["distance_status"] = "coordinates_unavailable"
        item["distance_score"] = None

    return item


def rank_ambulances(candidates, emergency, weights):
    results = []

    for candidate in candidates:
        item = add_distance(
            candidate,
            emergency.get("latitude"),
            emergency.get("longitude"),
        )

        capability_score, capability_reason = ambulance_suitability(
            item.get("vehicle_type"),
            emergency.get("emergency_type"),
        )

        availability_score = 100

        components = {
            "distance": item["distance_score"],
            "suitability": capability_score,
            "availability": availability_score,
        }

        total = weighted_score(components, weights)

        reasons = [
            capability_reason,
            "Vehicle is marked available in the demonstration database.",
        ]

        if item["distance_km"] is not None:
            reasons.append(
                f"Straight-line distance: {item['distance_km']:.2f} km."
            )
        else:
            reasons.append("Distance could not be calculated from available coordinates.")

        item.update({
            "suitability_score": capability_score,
            "availability_score": availability_score,
            "total_score": total,
            "recommendation": recommendation_label(total),
            "reasons": reasons,
            "score_breakdown": components,
        })

        results.append(item)

    results.sort(
        key=lambda item: (
            -item["total_score"],
            item["distance_km"] is None,
            item["distance_km"] if item["distance_km"] is not None else float("inf"),
            item.get("vehicle_code", ""),
        )
    )

    for index, item in enumerate(results, start=1):
        item["rank"] = index

    return results


def rank_hospitals(candidates, emergency, weights):
    results = []

    for candidate in candidates:
        item = add_distance(
            candidate,
            emergency.get("latitude"),
            emergency.get("longitude"),
        )

        specialties = item.get("specialties") or ["general"]

        specialty_score, matched, specialty_reason = hospital_suitability(
            specialties,
            emergency.get("emergency_type"),
        )

        # A capacity of zero or NULL means unknown.
        # It must not be interpreted as zero available beds.
        raw_capacity = item.get("emergency_capacity")

        if raw_capacity is None or int(raw_capacity) <= 0:
            capacity = None
            capacity_score = None
            capacity_reason = (
                "Hospital capacity is unknown; no capacity score was applied."
            )
        else:
            capacity = int(raw_capacity)
            capacity_score = round(
                min(capacity / 30.0, 1.0) * 100,
                2
            )
            capacity_reason = (
                f"Recorded sample capacity: {capacity}. "
                "This is not live bed availability."
            )

        components = {
            "distance": item["distance_score"],
            "specialty": specialty_score,
            "capacity": capacity_score,
        }

        total = weighted_score(components, weights)

        reasons = [
            specialty_reason,
            capacity_reason,
        ]

        if item["distance_km"] is not None:
            reasons.append(
                f"Straight-line distance: {item['distance_km']:.2f} km."
            )
        else:
            reasons.append("Distance could not be calculated from available coordinates.")

        item.update({
            "specialties": specialties,
            "matched_specialties": matched,
            "specialty_score": specialty_score,
            "capacity_score": capacity_score,
            "total_score": total,
            "recommendation": recommendation_label(total),
            "reasons": reasons,
            "score_breakdown": components,
            "capacity_data_status": (
                "unknown" if capacity is None else "recorded_sample"
            ),
        })

        results.append(item)

    results.sort(
        key=lambda item: (
            -item["total_score"],
            item["distance_km"] is None,
            item["distance_km"] if item["distance_km"] is not None else float("inf"),
            item.get("name", ""),
        )
    )

    for index, item in enumerate(results, start=1):
        item["rank"] = index

    return results


# --------------------------------------------------
# 5. ROOT AND HEALTH
# --------------------------------------------------

@app.get("/")
def root():
    return {
        "name": "ResQRoute AI API",
        "status": "running",
        "version": "2.0.0",
    }


@app.get("/health")
@app.head("/health")
def health():
    try:
        row = fetch_one("SELECT NOW() AS database_time")
        return {
            "status": "ok",
            "database": "connected",
            "database_time": row["database_time"].isoformat() if row else None,
        }
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed."
        )


# --------------------------------------------------
# 6. DASHBOARD OVERVIEW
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
# 7. AMBULANCE MANAGEMENT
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
        return execute_returning("""
            INSERT INTO ambulances (
                vehicle_code, operator_name, vehicle_type, status,
                last_known_address, latitude, longitude, is_demo
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, TRUE)
            RETURNING
                id::text AS id, vehicle_code, operator_name, vehicle_type,
                status, last_known_address, latitude, longitude, is_demo,
                created_at, updated_at
        """, (
            payload.vehicle_code.strip().upper(),
            payload.operator_name.strip(),
            payload.vehicle_type.strip().upper(),
            payload.status,
            payload.last_known_address.strip() if payload.last_known_address else None,
            payload.latitude,
            payload.longitude,
        ))
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not register ambulance. Check whether the vehicle code already exists."
        )


@app.patch("/api/v1/ambulances/{ambulance_id}")
def update_ambulance(ambulance_id: UUID, payload: AmbulanceUpdate):
    changes = payload.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=400,
            detail="No ambulance fields were provided for update."
        )

    required_text_fields = {
        "vehicle_code",
        "operator_name",
        "vehicle_type",
    }

    for field in required_text_fields:
        if field in changes:
            value = changes[field]
            if value is None or not value.strip():
                raise HTTPException(
                    status_code=422,
                    detail=f"{field} cannot be empty."
                )

    if "vehicle_code" in changes:
        changes["vehicle_code"] = changes["vehicle_code"].strip().upper()

    if "operator_name" in changes:
        changes["operator_name"] = changes["operator_name"].strip()

    if "vehicle_type" in changes:
        changes["vehicle_type"] = changes["vehicle_type"].strip().upper()

    if "last_known_address" in changes and changes["last_known_address"] is not None:
        changes["last_known_address"] = changes["last_known_address"].strip() or None

    current = fetch_one("""
        SELECT latitude, longitude
        FROM ambulances
        WHERE id = %s AND is_demo = TRUE
    """, (str(ambulance_id),))

    if not current:
        raise HTTPException(
            status_code=404,
            detail="Demonstration ambulance not found. Only demo vehicles can be updated."
        )

    if "latitude" in changes or "longitude" in changes:
        latitude = changes.get("latitude", current["latitude"])
        longitude = changes.get("longitude", current["longitude"])

        if (latitude is None) != (longitude is None):
            raise HTTPException(
                status_code=422,
                detail="Provide both latitude and longitude, or clear both."
            )

    allowed_fields = {
        "vehicle_code",
        "operator_name",
        "vehicle_type",
        "status",
        "last_known_address",
        "latitude",
        "longitude",
    }

    if not set(changes).issubset(allowed_fields):
        raise HTTPException(
            status_code=400,
            detail="One or more ambulance fields are not editable."
        )

    assignments = ", ".join(f"{field} = %s" for field in changes)
    values = list(changes.values())

    try:
        row = execute_returning(
            f"""
            UPDATE ambulances
            SET {assignments}, updated_at = NOW()
            WHERE id = %s AND is_demo = TRUE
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
            """,
            tuple(values + [str(ambulance_id)])
        )

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Demonstration ambulance not found."
            )

        return {
            "message": "Demonstration ambulance updated successfully.",
            "ambulance": row,
        }

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=409,
            detail="Could not update ambulance. Check for duplicate vehicle codes or invalid data."
        )


@app.patch("/api/v1/ambulances/{ambulance_id}/status")
def update_ambulance_status(ambulance_id: UUID, payload: AmbulanceStatusUpdate):
    try:
        row = execute_returning("""
            UPDATE ambulances
            SET status = %s, updated_at = NOW()
            WHERE id = %s AND is_demo = TRUE
            RETURNING
                id::text AS id, vehicle_code, operator_name, vehicle_type,
                status, last_known_address, latitude, longitude, updated_at
        """, (payload.status, str(ambulance_id)))

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Demonstration ambulance not found."
            )

        return {
            "message": "Demonstration ambulance status updated successfully.",
            "ambulance": row,
        }
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=503, detail="Could not update ambulance status.")


@app.delete("/api/v1/ambulances/{ambulance_id}")
def remove_ambulance(ambulance_id: UUID):
    try:
        row = execute_returning("""
            DELETE FROM ambulances
            WHERE id = %s AND is_demo = TRUE
            RETURNING id::text AS id, vehicle_code, operator_name
        """, (str(ambulance_id),))

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Demo ambulance not found. Only demonstration vehicles can be removed."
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
            detail="This ambulance may be linked to existing records and could not be removed."
        )


# --------------------------------------------------
# 8. HOSPITAL MANAGEMENT
# --------------------------------------------------

def validate_specialties(values):
    cleaned = sorted({
        str(value).strip().lower()
        for value in (values or [])
        if str(value).strip()
    })

    invalid = [value for value in cleaned if value not in SPECIALTIES]

    if invalid:
        raise HTTPException(
            status_code=422,
            detail="Unsupported specialties: " + ", ".join(invalid)
        )

    return cleaned or ["general"]


@app.get("/api/v1/hospitals")
def list_hospitals():
    try:
        return fetch_all("""
            SELECT
                id::text AS id, name, address, phone,
                emergency_capacity, latitude, longitude,
                is_active, is_demo, specialties
            FROM hospitals
            ORDER BY name
        """)
    except Exception:
        raise HTTPException(status_code=503, detail="Could not load hospitals.")


@app.post("/api/v1/hospitals", status_code=201)
def register_hospital(payload: HospitalCreate):
    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(
            status_code=422,
            detail="Provide both latitude and longitude, or leave both empty."
        )

    specialties = validate_specialties(payload.specialties)

    try:
        row = execute_returning("""
            INSERT INTO hospitals (
                name, address, phone, emergency_capacity,
                latitude, longitude, is_active, is_demo, specialties
            )
            VALUES (%s, %s, %s, %s, %s, %s, TRUE, TRUE, %s)
            RETURNING
                id::text AS id, name, address, phone, emergency_capacity,
                latitude, longitude, is_active, is_demo, specialties
        """, (
            payload.name.strip(),
            payload.address.strip(),
            payload.phone.strip() if payload.phone else None,
            payload.emergency_capacity,
            payload.latitude,
            payload.longitude,
            specialties,
        ))

        return {
            "message": "Demonstration hospital registered successfully.",
            "hospital": row,
        }
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not register hospital. Please check the submitted details."
        )


@app.patch("/api/v1/hospitals/{hospital_id}")
def update_hospital(hospital_id: UUID, payload: HospitalUpdate):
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

    if "specialties" in changes:
        changes["specialties"] = validate_specialties(changes["specialties"])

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
        "name", "address", "phone", "emergency_capacity",
        "latitude", "longitude", "specialties", "is_active",
    }

    if not set(changes).issubset(allowed_fields):
        raise HTTPException(
            status_code=400,
            detail="One or more hospital fields are not editable."
        )

    assignments = ", ".join(f"{field} = %s" for field in changes)
    values = list(changes.values())

    try:
        row = execute_returning(
            f"""
            UPDATE hospitals
            SET {assignments}
            WHERE id = %s AND is_demo = TRUE
            RETURNING
                id::text AS id, name, address, phone, emergency_capacity,
                latitude, longitude, is_active, is_demo, specialties
            """,
            tuple(values + [str(hospital_id)])
        )

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Demonstration hospital not found. Only demo hospitals can be updated."
            )

        return {
            "message": "Demonstration hospital updated successfully.",
            "hospital": row,
        }
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=503, detail="Could not update hospital.")


@app.delete("/api/v1/hospitals/{hospital_id}")
def remove_hospital(hospital_id: UUID):
    try:
        row = execute_returning("""
            DELETE FROM hospitals
            WHERE id = %s AND is_demo = TRUE
            RETURNING id::text AS id, name, address
        """, (str(hospital_id),))

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Demonstration hospital not found. Only demo hospitals can be removed."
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
            detail="This hospital may be linked to existing records and could not be removed."
        )


# --------------------------------------------------
# 9. EMERGENCY REQUEST MANAGEMENT
# --------------------------------------------------

@app.get("/api/v1/emergency-requests")
def list_emergency_requests(limit: int = 20):
    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="limit must be between 1 and 100"
        )

    try:
        return fetch_all(
            """
            SELECT
                id::text AS id,
                ''::text AS caller_name,
                ''::text AS contact_number,
                ''::text AS pickup_address,
                emergency_type,
                priority,
                status,
                created_at,
                NULL::double precision AS latitude,
                NULL::double precision AS longitude,
                is_demo
            FROM public.emergency_requests
            ORDER BY created_at DESC
            LIMIT %s
            """,
            (limit,),
        )

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load requests."
        )


@app.post("/api/v1/emergency-requests", status_code=201)
def create_emergency_request(payload: EmergencyRequestCreate):
    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(
            status_code=422,
            detail="Provide both pickup latitude and longitude, or leave both empty."
        )

    try:
        return execute_returning("""
            INSERT INTO emergency_requests (
                caller_name, contact_number, pickup_address,
                emergency_type, priority, notes, status,
                latitude, longitude, is_demo
            )
            VALUES (%s, %s, %s, %s, %s, %s, 'pending', %s, %s, TRUE)
            RETURNING
                id::text AS id, caller_name, contact_number, pickup_address,
                emergency_type, priority, status, created_at,
                latitude, longitude, is_demo
        """, (
            payload.caller_name.strip(),
            payload.contact_number.strip(),
            payload.pickup_address.strip(),
            payload.emergency_type.strip(),
            payload.priority,
            payload.notes.strip() if payload.notes else None,
            payload.latitude,
            payload.longitude,
        ))
    except Exception:
        raise HTTPException(status_code=503, detail="Could not create request.")


@app.patch("/api/v1/emergency-requests/{request_id}")
def update_emergency_request(
    request_id: UUID,
    payload: EmergencyRequestUpdate,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    _verify_admin_secret(admin_secret)

    changes = payload.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=400,
            detail="No emergency-request fields were provided for update."
        )

    required_text_fields = {
        "caller_name",
        "contact_number",
        "pickup_address",
        "emergency_type",
    }

    for field in required_text_fields:
        if field in changes:
            value = changes[field]
            if value is None or not value.strip():
                raise HTTPException(
                    status_code=422,
                    detail=f"{field} cannot be empty."
                )
            changes[field] = value.strip()

    if "notes" in changes and changes["notes"] is not None:
        changes["notes"] = changes["notes"].strip() or None

    current = fetch_one("""
        SELECT latitude, longitude
        FROM emergency_requests
        WHERE id = %s AND is_demo = TRUE
    """, (str(request_id),))

    if not current:
        raise HTTPException(
            status_code=404,
            detail="Demonstration emergency request not found. Only demo requests can be updated."
        )

    if "latitude" in changes or "longitude" in changes:
        latitude = changes.get("latitude", current["latitude"])
        longitude = changes.get("longitude", current["longitude"])

        if (latitude is None) != (longitude is None):
            raise HTTPException(
                status_code=422,
                detail="Provide both pickup latitude and longitude, or clear both."
            )

    allowed_fields = {
        "caller_name",
        "contact_number",
        "pickup_address",
        "emergency_type",
        "priority",
        "notes",
        "latitude",
        "longitude",
    }

    if not set(changes).issubset(allowed_fields):
        raise HTTPException(
            status_code=400,
            detail="One or more emergency-request fields are not editable."
        )

    assignments = ", ".join(f"{field} = %s" for field in changes)
    values = list(changes.values())

    try:
        row = execute_returning(
            f"""
            UPDATE emergency_requests
            SET {assignments}
            WHERE id = %s AND is_demo = TRUE
            RETURNING
                id::text AS id,
                caller_name,
                contact_number,
                pickup_address,
                emergency_type,
                priority,
                status,
                created_at,
                latitude,
                longitude,
                is_demo
            """,
            tuple(values + [str(request_id)])
        )

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Demonstration emergency request not found."
            )

        return {
            "message": "Demonstration emergency request updated successfully.",
            "request": row,
            "dispatch_triggered": False,
            "assignment_created": False,
        }

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not update emergency request."
        )


@app.delete("/api/v1/emergency-requests/{request_id}")
def delete_emergency_request(
    request_id: UUID,
    profile_id: Optional[UUID] = None,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    # Mobile users may delete only their own still-pending request.
    if profile_id is not None:
        try:
            with get_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT status
                        FROM public.emergency_requests
                        WHERE id = %s
                          AND mobile_profile_id = %s
                          AND is_demo = TRUE
                        FOR UPDATE
                        """,
                        (str(request_id), str(profile_id)),
                    )
                    request_row = cursor.fetchone()
                    if not request_row:
                        raise HTTPException(
                            status_code=404,
                            detail="Request not found for this mobile profile.",
                        )
                    if request_row[0] != "pending":
                        raise HTTPException(
                            status_code=409,
                            detail="Only a pending request can be deleted. Accepted requests must be completed by the driver.",
                        )
                    cursor.execute(
                        """
                        DELETE FROM public.emergency_request_recipients
                        WHERE emergency_request_id = %s
                        """,
                        (str(request_id),),
                    )
                    cursor.execute(
                        """
                        DELETE FROM public.emergency_request_qr_tokens
                        WHERE emergency_request_id = %s
                        """,
                        (str(request_id),),
                    )
                    cursor.execute(
                        """
                        DELETE FROM public.emergency_requests
                        WHERE id = %s
                          AND mobile_profile_id = %s
                          AND status = 'pending'
                        RETURNING id::text AS id, pickup_address, emergency_type, status
                        """,
                        (str(request_id), str(profile_id)),
                    )
                    deleted = cursor.fetchone()
                    if not deleted:
                        raise HTTPException(status_code=409, detail="The request is no longer pending.")
                    return {
                        "message": "Your pending demonstration request was deleted.",
                        "request": {
                            "id": deleted[0],
                            "pickup_address": deleted[1],
                            "emergency_type": deleted[2],
                            "status": deleted[3],
                        },
                        "real_world_action": False,
                    }
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(status_code=409, detail="Could not delete this request.")

    _verify_admin_secret(admin_secret)
    try:
        row = execute_returning("""
            DELETE FROM emergency_requests
            WHERE id = %s
              AND is_demo = TRUE
            RETURNING
                id::text AS id,
                pickup_address,
                emergency_type,
                status
        """, (str(request_id),))
        if not row:
            raise HTTPException(
                status_code=404,
                detail=(
                    "Demo emergency request not found. "
                    "Only demonstration requests can be deleted."
                )
            )
        return {
            "message": "Demonstration emergency request deleted successfully.",
            "request": row,
        }
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=409,
            detail="Could not delete this emergency request."
        )


# --------------------------------------------------
# 10. WEIGHTED SMART MATCHING
# --------------------------------------------------

@app.get("/api/v1/emergency-requests/{request_id}/matching")
def get_emergency_matching(request_id: UUID):
    """
    Read-only simulation endpoint.
    Does not assign, dispatch, or modify any database records.
    """

    try:
        emergency = fetch_one("""
            SELECT
                id::text AS id,
                ''::text AS caller_name,
                ''::text AS contact_number,
                ''::text AS pickup_address,
                emergency_type,
                priority,
                status,
                created_at,
                latitude,
                longitude
            FROM emergency_requests
            WHERE id = %s
        """, (str(request_id),))

        if not emergency:
            raise HTTPException(
                status_code=404,
                detail="Emergency request not found."
            )

        priority = (emergency.get("priority") or "high").lower()
        ambulance_weights = AMBULANCE_WEIGHTS.get(
            priority,
            AMBULANCE_WEIGHTS["high"]
        )
        hospital_weights = HOSPITAL_WEIGHTS.get(
            priority,
            HOSPITAL_WEIGHTS["high"]
        )

        ambulances = fetch_all("""
            SELECT
                id::text AS id, vehicle_code, operator_name, vehicle_type,
                status, last_known_address, latitude, longitude, is_demo
            FROM ambulances
            WHERE status = 'available' AND is_demo = TRUE
            ORDER BY vehicle_code
        """) or []

        # Include every active hospital, including real reference records.
        # is_demo is intentionally not used as a filter here.
        hospitals = fetch_all("""
            SELECT
                id::text AS id, name, address, phone,
                emergency_capacity, latitude, longitude,
                is_active, is_demo, specialties
            FROM hospitals
            WHERE is_active = TRUE
            ORDER BY name
        """) or []

        ambulance_candidates = rank_ambulances(
            ambulances,
            emergency,
            ambulance_weights,
        )

        hospital_candidates = rank_hospitals(
            hospitals,
            emergency,
            hospital_weights,
        )

        distance_available = (
            emergency.get("latitude") is not None
            and emergency.get("longitude") is not None
        )

        return {
            "mode": "simulation",
            "algorithm": ALGORITHM_VERSION,
            "request": emergency,
            "matching_summary": {
                "priority": priority,
                "available_demo_ambulances": len(ambulance_candidates),
                "active_hospitals": len(hospital_candidates),
                "ambulance_candidates_found": bool(ambulance_candidates),
                "hospital_candidates_found": bool(hospital_candidates),
                "distance_matching_available": distance_available,
            },
            "ambulance_candidates": ambulance_candidates,
            "hospital_candidates": hospital_candidates,
            "scoring_policy": {
                "algorithm": ALGORITHM_VERSION,
                "priority": priority,
                "ambulance_weights": ambulance_weights,
                "hospital_weights": hospital_weights,
                "distance_reference_km": DISTANCE_REFERENCE_KM,
                "score_range": "0-100",
                "missing_data_policy": (
                    "Unavailable score components are omitted and remaining "
                    "weights are re-normalized. A hospital capacity of zero "
                    "or NULL is treated as unknown and omitted from scoring."
                ),
            },
            "matching_information": {
                "distance_matching_available": distance_available,
                "distance_method": "Haversine straight-line distance",
                "distance_is_road_distance": False,
                "eta_available": False,
                "live_traffic_available": False,
                "live_hospital_capacity_available": False,
                "automatic_dispatch": False,
                "database_modified": False,
                "message": (
                    "Recommendations use a deterministic weighted scoring "
                    "simulation. Active hospital records include both demo "
                    "records and real-world reference records. Distances are "
                    "straight-line estimates, not road distances or ETAs. "
                    "Hospital specialties are recorded reference information "
                    "and have not been independently verified by this system. "
                    "Capacity values are sample data; zero or missing values "
                    "mean unknown, not zero available beds. No live bed "
                    "availability, emergency service status, or automatic "
                    "dispatch is provided. No dispatch or database changes "
                    "occur through this matching endpoint."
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
