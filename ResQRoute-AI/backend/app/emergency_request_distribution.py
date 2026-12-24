
import hashlib
import math
import secrets
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from psycopg2.extras import RealDictCursor

from .db import get_connection


router = APIRouter(
    tags=["Emergency Request Distribution - Simulation"],
)


ACTIVE_ASSIGNMENT_STATUSES = (
    "assigned",
    "en_route",
    "arrived",
    "transporting",
)


class EmergencyRequestCreatePayload(BaseModel):
    caller_name: str = Field(min_length=2, max_length=100)
    contact_number: str = Field(min_length=7, max_length=20)
    pickup_address: str = Field(min_length=5, max_length=300)
    emergency_type: str = Field(min_length=3, max_length=80)
    priority: str = Field(
        default="high",
        pattern="^(critical|high|medium|low)$",
    )
    notes: Optional[str] = Field(default=None, max_length=500)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


def calculate_distance_km(
    latitude1,
    longitude1,
    latitude2,
    longitude2,
):
    """Calculate approximate straight-line distance using Haversine."""

    earth_radius_km = 6371.0

    lat1 = math.radians(float(latitude1))
    lon1 = math.radians(float(longitude1))
    lat2 = math.radians(float(latitude2))
    lon2 = math.radians(float(longitude2))

    delta_lat = lat2 - lat1
    delta_lon = lon2 - lon1

    value = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(delta_lon / 2) ** 2
    )

    value = min(1.0, max(0.0, value))

    return (
        2
        * earth_radius
        * math.atan2(math.sqrt(value), math.sqrt(1 - value))
    )


@router.post(
    "/api/v1/emergency-requests",
    status_code=201,
)
def create_emergency_request(
    payload: EmergencyRequestCreatePayload,
):
    """
    Create a fictional emergency request and offer it to at most
    ten nearest eligible drivers with recently updated GPS locations.

    Generate a random, temporary QR token for driver scanning.
    Only its SHA-256 hash is stored in the database.

    This endpoint does not perform real-world emergency dispatch.
    """

    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(
            status_code=422,
            detail=(
                "Provide both pickup latitude and longitude, "
                "or leave both empty."
            ),
        )

    qr_token = secrets.token_urlsafe(32)
    qr_token_hash = hashlib.sha256(
        qr_token.encode("utf-8")
    ).hexdigest()

    try:
        with get_connection() as connection:
            with connection.cursor(
                cursor_factory=RealDictCursor
            ) as cursor:

                cursor.execute(
                    """
                    INSERT INTO public.emergency_requests (
                        caller_name,
                        contact_number,
                        pickup_address,
                        emergency_type,
                        priority,
                        notes,
                        status,
                        latitude,
                        longitude,
                        is_demo
                    )
                    VALUES (
                        %s, %s, %s, %s, %s, %s,
                        'pending', %s, %s, TRUE
                    )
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
                    (
                        payload.caller_name.strip(),
                        payload.contact_number.strip(),
                        payload.pickup_address.strip(),
                        payload.emergency_type.strip(),
                        payload.priority,
                        (
                            payload.notes.strip()
                            if payload.notes
                            else None
                        ),
                        payload.latitude,
                        payload.longitude,
                    ),
                )

                emergency = dict(cursor.fetchone())

                # Store only the token hash. The raw token is returned
                # once to the requester for QR generation.
                cursor.execute(
                    """
                    INSERT INTO public.emergency_request_qr_tokens (
                        emergency_request_id,
                        token_hash,
                        expires_at
                    )
                    VALUES (
                        %s,
                        %s,
                        NOW() + INTERVAL '15 minutes'
                    )
                    """,
                    (
                        emergency["id"],
                        qr_token_hash,
                    ),
                )

                offered_drivers = []

                if (
                    payload.latitude is not None
                    and payload.longitude is not None
                ):
                    cursor.execute(
                        """
                        SELECT
                            d.id::text AS driver_id,
                            l.latitude,
                            l.longitude
                        FROM public.drivers d
                        INNER JOIN public.driver_live_locations l
                            ON l.driver_id = d.id
                        WHERE d.is_active = TRUE
                          AND l.is_available = TRUE
                          AND l.last_seen_at >=
                              NOW() - INTERVAL '5 minutes'
                          AND NOT EXISTS (
                              SELECT 1
                              FROM public.dispatch_assignments da
                              WHERE da.driver_id = d.id
                                AND da.status IN (
                                    'assigned',
                                    'en_route',
                                    'arrived',
                                    'transporting'
                                )
                          )
                        """
                    )

                    candidates = []

                    for row in cursor.fetchall():
                        distance = calculate_distance_km(
                            payload.latitude,
                            payload.longitude,
                            row["latitude"],
                            row["longitude"],
                        )

                        candidates.append({
                            "driver_id": row["driver_id"],
                            "distance_km": round(distance, 3),
                        })

                    nearest_drivers = sorted(
                        candidates,
                        key=lambda item: item["distance_km"],
                    )[:10]

                    for candidate in nearest_drivers:
                        cursor.execute(
                            """
                            INSERT INTO
                                public.emergency_request_recipients (
                                    emergency_request_id,
                                    driver_id,
                                    distance_km,
                                    delivery_status
                                )
                            VALUES (%s, %s, %s, 'offered')
                            ON CONFLICT (
                                emergency_request_id,
                                driver_id
                            )
                            DO NOTHING
                            RETURNING
                                driver_id::text AS driver_id,
                                distance_km,
                                delivery_status
                            """,
                            (
                                emergency["id"],
                                candidate["driver_id"],
                                candidate["distance_km"],
                            ),
                        )

                        row = cursor.fetchone()

                        if row:
                            offered_drivers.append(dict(row))

                return {
                    "success": True,
                    "mode": "simulation",
                    "request": emergency,
                    "qr": {
                        "token": qr_token,
                        "expires_in_minutes": 15,
                        "single_use": True,
                    },
                    "distribution": {
                        "maximum_recipients": 10,
                        "offered_driver_count": len(offered_drivers),
                        "offered_drivers": offered_drivers,
                        "matching_method": (
                            "nearest_10_by_haversine_distance"
                        ),
                        "driver_location_freshness_minutes": 5,
                    },
                    "message": (
                        "Your demonstration request has been created. "
                        "It has been offered to eligible nearby drivers."
                        if offered_drivers
                        else
                        "Your demonstration request has been created. "
                        "No eligible nearby drivers were found with "
                        "recent location data. The request remains pending."
                    ),
                    "real_world_dispatch": False,
                }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not create and distribute the demonstration request.",
        )
