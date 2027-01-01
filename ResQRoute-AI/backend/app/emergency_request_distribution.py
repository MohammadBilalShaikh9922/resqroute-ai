
import hashlib
import math
import secrets
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from psycopg2.extras import RealDictCursor

from .db import get_connection


router = APIRouter(
    tags=["Emergency Request Distribution - Simulation"],
)


MAX_REQUEST_RECIPIENTS = 10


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
    preferred_ambulance_id: Optional[UUID] = None
    mobile_profile_id: Optional[UUID] = None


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
        * earth_radius_km
        * math.atan2(math.sqrt(value), math.sqrt(1 - value))
    )


def offer_request_to_eligible_drivers(
    cursor,
    emergency_request_id,
    preferred_ambulance_id=None,
):
    """
    Offer one pending demo request to drivers whose selected demo
    ambulances are available. Distance uses the same ambulance
    coordinates displayed by the nearest-ambulance finder.

    Existing recipients are preserved. A request can have at most
    MAX_REQUEST_RECIPIENTS recipient records created by this logic.
    """

    cursor.execute(
        """
        SELECT
            id::text AS id,
            latitude,
            longitude
        FROM public.emergency_requests
        WHERE id = %s
          AND status = 'pending'
          AND is_demo = TRUE
          AND latitude IS NOT NULL
          AND longitude IS NOT NULL
        """,
        (emergency_request_id,),
    )

    emergency = cursor.fetchone()

    if not emergency:
        return []

    cursor.execute(
        """
        SELECT COUNT(*) AS recipient_count
        FROM public.emergency_request_recipients
        WHERE emergency_request_id = %s
        """,
        (emergency_request_id,),
    )

    existing_count = int(cursor.fetchone()["recipient_count"])
    remaining_slots = max(
        0,
        MAX_REQUEST_RECIPIENTS - existing_count,
    )

    if remaining_slots == 0:
        return []

    cursor.execute(
        """
        SELECT
            d.id::text AS driver_id,
            a.id::text AS ambulance_id,
            a.latitude,
            a.longitude
        FROM public.drivers d
        INNER JOIN public.driver_ambulance_selections s
            ON s.driver_id = d.id
        INNER JOIN public.ambulances a
            ON a.id = s.ambulance_id
        WHERE d.is_active = TRUE
          AND a.is_demo = TRUE
          AND a.status = 'available'
          AND a.latitude IS NOT NULL
          AND a.longitude IS NOT NULL
          AND NOT EXISTS (
              SELECT 1
              FROM public.dispatch_assignments da
              WHERE (
                    da.driver_id = d.id
                    OR da.ambulance_id = a.id
              )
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
            emergency["latitude"],
            emergency["longitude"],
            row["latitude"],
            row["longitude"],
        )

        candidates.append({
            "driver_id": row["driver_id"],
            "ambulance_id": row["ambulance_id"],
            "distance_km": round(distance, 3),
            "is_preferred_ambulance": (
                preferred_ambulance_id is not None
                and str(row["ambulance_id"])
                == str(preferred_ambulance_id)
            ),
        })

    nearest_drivers = sorted(
        candidates,
        key=lambda item: (
            not item["is_preferred_ambulance"],
            item["distance_km"],
        ),
    )

    offered_drivers = []

    for candidate in nearest_drivers:
        if len(offered_drivers) >= remaining_slots:
            break

        cursor.execute(
            """
            INSERT INTO public.emergency_request_recipients (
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
                emergency_request_id,
                candidate["driver_id"],
                candidate["distance_km"],
            ),
        )

        row = cursor.fetchone()

        if row:
            offered_drivers.append(dict(row))

    return offered_drivers


def distribute_pending_requests_to_eligible_drivers(cursor):
    """
    Reconsider pending demo requests when driver availability changes.

    Requests without pickup coordinates are skipped.
    """

    cursor.execute(
        """
        SELECT id::text AS id
        FROM public.emergency_requests
        WHERE status = 'pending'
          AND is_demo = TRUE
          AND latitude IS NOT NULL
          AND longitude IS NOT NULL
        ORDER BY created_at ASC
        """
    )

    pending_requests = cursor.fetchall()
    total_offers_created = 0

    for request in pending_requests:
        offered = offer_request_to_eligible_drivers(
            cursor,
            request["id"],
        )
        total_offers_created += len(offered)

    return {
        "pending_requests_checked": len(pending_requests),
        "new_offers_created": total_offers_created,
    }


@router.post(
    "/api/v1/emergency-requests",
    status_code=201,
)
def create_emergency_request(
    payload: EmergencyRequestCreatePayload,
):
    """
    Create a fictional emergency request and offer it to eligible
    nearby drivers.

    A random temporary QR token is generated. Only its SHA-256
    hash is stored in the database.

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


    if payload.mobile_profile_id is None:
        raise HTTPException(
            status_code=422,
            detail="A mobile profile is required to create a request.",
        )

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    "SELECT pg_advisory_xact_lock(hashtext(%s))",
                    (str(payload.mobile_profile_id),),
                )
                cursor.execute(
                    """
                    SELECT id::text AS id, status
                    FROM public.emergency_requests
                    WHERE mobile_profile_id = %s
                      AND is_demo = TRUE
                      AND status IN ('pending', 'assigned', 'en_route')
                    ORDER BY created_at DESC
                    LIMIT 1
                    """,
                    (str(payload.mobile_profile_id),),
                )
                if cursor.fetchone():
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "You already have an active request. "
                            "Please wait until it is completed or delete it "
                            "while it is still pending."
                        ),
                    )
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not verify your existing request status.",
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
                        is_demo,
                        mobile_profile_id
                    )
                    VALUES (
                        %s, %s, %s, %s, %s, %s,
                        'pending', %s, %s, TRUE, %s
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
                        str(payload.mobile_profile_id) if payload.mobile_profile_id else None,
                    ),
                )

                emergency = dict(cursor.fetchone())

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
                    offered_drivers = (
                        offer_request_to_eligible_drivers(
                            cursor,
                            emergency["id"],
                            payload.preferred_ambulance_id,
                        )
                    )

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
                        "maximum_recipients": MAX_REQUEST_RECIPIENTS,
                        "offered_driver_count": len(offered_drivers),
                        "offered_drivers": offered_drivers,
                        "matching_method": (
                            "preferred_nearest_ambulance_then_distance"
                            if payload.preferred_ambulance_id
                            else "nearest_10_by_haversine_distance"
                        ),
                        "preferred_ambulance_id": (
                            str(payload.preferred_ambulance_id)
                            if payload.preferred_ambulance_id
                            else None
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
            detail=(
                "Could not create and distribute the "
                "demonstration request."
            ),
        )


@router.delete("/api/v1/emergency-requests/{request_id}")
def delete_mobile_emergency_request(
    request_id: UUID,
    profile_id: UUID,
):
    """Allow the owning mobile profile to remove an unaccepted request."""
    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    """
                    SELECT id::text AS id, status
                    FROM public.emergency_requests
                    WHERE id = %s
                      AND mobile_profile_id = %s
                      AND is_demo = TRUE
                    FOR UPDATE
                    """,
                    (str(request_id), str(profile_id)),
                )
                request = cursor.fetchone()
                if not request:
                    raise HTTPException(
                        status_code=404,
                        detail="Request not found for this mobile profile.",
                    )
                if request["status"] != "pending":
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "Only a pending request can be deleted. "
                            "An accepted request must be completed by its driver."
                        ),
                    )
                cursor.execute(
                    """
                    SELECT id
                    FROM public.dispatch_assignments
                    WHERE emergency_request_id = %s
                    LIMIT 1
                    """,
                    (str(request_id),),
                )
                if cursor.fetchone():
                    raise HTTPException(
                        status_code=409,
                        detail="This request has already been accepted and cannot be deleted.",
                    )
                cursor.execute(
                    """
                    DELETE FROM public.emergency_requests
                    WHERE id = %s AND mobile_profile_id = %s
                    RETURNING id::text AS id, status
                    """,
                    (str(request_id), str(profile_id)),
                )
                deleted = cursor.fetchone()
                if not deleted:
                    raise HTTPException(status_code=404, detail="Request not found.")
                return {
                    "message": "Your pending demonstration request was deleted.",
                    "request": dict(deleted),
                    "real_world_action": False,
                }
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=409,
            detail="Could not delete this request. It may have related records.",
        )
