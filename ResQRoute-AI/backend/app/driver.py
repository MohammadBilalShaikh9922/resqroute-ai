import hashlib
import math
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from psycopg2.extras import RealDictCursor

from .db import get_connection
from .auth import get_current_driver


router = APIRouter(
    prefix="/api/v1/driver",
    tags=["Driver Dashboard - Simulation"],
)


ACTIVE_ASSIGNMENT_STATUSES = (
    "assigned",
    "en_route",
    "arrived",
    "transporting",
)


class AcceptRequestPayload(BaseModel):
    ambulance_id: UUID


class AssignmentStatusPayload(BaseModel):
    status: Literal[
        "en_route",
        "arrived",
        "transporting",
        "completed",
    ]


class GPSLocationPayload(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class VehiclePresencePayload(BaseModel):
    presence_status: Literal[
        "with_vehicle",
        "away_from_vehicle",
    ]


class QRCheckInPayload(BaseModel):
    qr_token: str = Field(min_length=20, max_length=200)


def calculate_distance_km(
    latitude1: float,
    longitude1: float,
    latitude2: float,
    longitude2: float,
) -> float:
    """Calculate approximate straight-line distance using Haversine."""

    earth_radius_km = 6371.0

    lat1 = math.radians(latitude1)
    lat2 = math.radians(latitude2)

    delta_lat = math.radians(latitude2 - latitude1)
    delta_lon = math.radians(longitude2 - longitude1)

    value = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(delta_lon / 2) ** 2
    )

    return (
        2
        * earth_radius_km
        * math.atan2(math.sqrt(value), math.sqrt(1 - value))
    )


def select_nearest_demo_hospital(
    cursor,
    latitude,
    longitude,
):
    """
    Select the nearest active hospital reference record with coordinates.

    Includes both real-world reference hospitals and demo hospitals.
    This uses straight-line distance, not road distance or live traffic.
    """

    if latitude is None or longitude is None:
        return None

    cursor.execute("""
        SELECT
            id,
            name,
            address,
            latitude,
            longitude,
            specialties,
            is_demo
        FROM public.hospitals
        WHERE is_active = TRUE
          AND 'general' = ANY(specialties)
          AND latitude IS NOT NULL
          AND longitude IS NOT NULL
    """)

    hospitals = cursor.fetchall()

    if not hospitals:
        return None

    return min(
        hospitals,
        key=lambda hospital: calculate_distance_km(
            float(latitude),
            float(longitude),
            float(hospital["latitude"]),
            float(hospital["longitude"]),
        ),
    )


# --------------------------------------------------
# 1. DRIVER: GET PENDING REQUESTS
# --------------------------------------------------

@router.get("/requests")
def get_driver_requests(driver: dict = Depends(get_current_driver)):
    """List pending fictional requests and available demo ambulances."""

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute("""
                    SELECT
                        id::text AS id,
                        caller_name,
                        pickup_address,
                        emergency_type,
                        priority,
                        status,
                        created_at,
                        latitude,
                        longitude
                    FROM emergency_requests
                    WHERE status = 'pending'
                      AND is_demo = TRUE
                    ORDER BY
                        CASE priority
                            WHEN 'critical' THEN 1
                            WHEN 'high' THEN 2
                            WHEN 'medium' THEN 3
                            ELSE 4
                        END,
                        created_at ASC
                    LIMIT 100
                """)

                requests = [dict(row) for row in cursor.fetchall()]

                cursor.execute("""
                    SELECT
                        id::text AS id,
                        vehicle_code,
                        operator_name,
                        vehicle_type,
                        status,
                        latitude,
                        longitude
                    FROM ambulances
                    WHERE status = 'available'
                      AND is_demo = TRUE
                    ORDER BY vehicle_code
                """)

                ambulances = [dict(row) for row in cursor.fetchall()]

                return {
                    "mode": "simulation",
                    "requests": requests,
                    "available_ambulances": ambulances,
                    "dispatch_triggered": False,
                    "message": (
                        "These are fictional demonstration requests and "
                        "vehicles. No real dispatch is performed."
                    ),
                }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load demonstration driver requests.",
        )


# --------------------------------------------------
# 2. DRIVER: GET ACTIVE ASSIGNMENTS
# --------------------------------------------------

@router.get("/assignments")
def get_driver_assignments(driver: dict = Depends(get_current_driver)):
    """
    List active simulated assignments with pickup, hospital navigation,
    and persisted vehicle-presence information.
    """

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                cursor.execute("""
                    SELECT
                        da.id::text AS assignment_id,
                        da.driver_id::text AS driver_id,
                        da.emergency_request_id::text AS request_id,
                        da.ambulance_id::text AS ambulance_id,
                        da.status AS assignment_status,
                        da.assigned_at,
                        da.accepted_driver_name,
                        da.accepted_driver_phone,
                        da.started_at,
                        da.completed_at,

                        er.caller_name,
                        er.pickup_address,
                        er.latitude AS pickup_latitude,
                        er.longitude AS pickup_longitude,
                        er.emergency_type,
                        er.priority,
                        er.status AS request_status,

                        a.vehicle_code,
                        a.operator_name,
                        a.vehicle_type,
                        a.status AS ambulance_status,
                        a.latitude AS ambulance_latitude,
                        a.longitude AS ambulance_longitude,

                        COALESCE(
                            vp.presence_status,
                            'unconfirmed'
                        ) AS vehicle_presence_status,

                        vp.last_confirmed_at
                            AS vehicle_presence_confirmed_at,

                        vp.updated_at
                            AS vehicle_presence_updated_at,

                        vp.qr_checked_at
                            AS vehicle_presence_qr_checked_at,

                        COALESCE(
                            assigned_hospital.id,
                            nearest_hospital.id
                        )::text AS hospital_id,

                        COALESCE(
                            assigned_hospital.name,
                            nearest_hospital.name
                        ) AS hospital_name,

                        COALESCE(
                            assigned_hospital.address,
                            nearest_hospital.address
                        ) AS hospital_address,

                        COALESCE(
                            assigned_hospital.latitude,
                            nearest_hospital.latitude
                        ) AS hospital_latitude,

                        COALESCE(
                            assigned_hospital.longitude,
                            nearest_hospital.longitude
                        ) AS hospital_longitude,

                        COALESCE(
                            assigned_hospital.specialties,
                            nearest_hospital.specialties
                        ) AS hospital_specialties,

                        CASE
                            WHEN da.status = 'transporting'
                                THEN 'hospital'
                            ELSE 'pickup'
                        END AS navigation_stage

                    FROM dispatch_assignments da

                    INNER JOIN emergency_requests er
                        ON er.id = da.emergency_request_id

                    INNER JOIN ambulances a
                        ON a.id = da.ambulance_id

                    LEFT JOIN public.ambulance_vehicle_presence vp
                        ON vp.ambulance_id = da.ambulance_id
                       AND vp.assignment_id = da.id
                       AND vp.driver_id = da.driver_id

                    LEFT JOIN public.hospitals assigned_hospital
                        ON assigned_hospital.id = da.hospital_id
                       AND assigned_hospital.is_active = TRUE

                    LEFT JOIN LATERAL (
                        SELECT
                            h.id,
                            h.name,
                            h.address,
                            h.latitude,
                            h.longitude,
                            h.specialties

                        FROM public.hospitals h

                        WHERE h.is_active = TRUE
                          AND 'general' = ANY(h.specialties)
                          AND h.latitude IS NOT NULL
                          AND h.longitude IS NOT NULL
                          AND er.latitude IS NOT NULL
                          AND er.longitude IS NOT NULL

                        ORDER BY
                            POWER(h.latitude - er.latitude, 2)
                            +
                            POWER(
                                (h.longitude - er.longitude)
                                * COS(RADIANS(er.latitude)),
                                2
                            )

                        LIMIT 1
                    ) nearest_hospital ON TRUE

                    WHERE da.driver_id = %s
                      AND da.status IN (
                          'assigned',
                          'en_route',
                          'arrived',
                          'transporting'
                      )
                      AND er.is_demo = TRUE
                      AND a.is_demo = TRUE

                    ORDER BY da.assigned_at DESC
                    LIMIT 100
                """, (driver["id"],))

                assignments = [
                    dict(row) for row in cursor.fetchall()
                ]

                return {
                    "mode": "simulation",
                    "assignments": assignments,
                    "dispatch_triggered": False,
                    "message": (
                        "Assignments include pickup and suggested hospital "
                        "coordinates for demonstration navigation. "
                        "Hospital entries may be real-world reference records "
                        "or demo records. Vehicle presence is driver-reported, "
                        "not physically verified. Hospital capacity is not "
                        "live availability."
                    ),
                }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load demonstration assignments.",
        )


# --------------------------------------------------
# 3. DRIVER: ACCEPT REQUEST
# --------------------------------------------------

@router.post("/requests/{request_id}/accept", status_code=201)
def accept_demo_request(
    request_id: UUID,
    payload: AcceptRequestPayload,
    driver: dict = Depends(get_current_driver),
):
    """Accept a pending demo request and select a nearby active hospital."""

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                cursor.execute("""
                    SELECT id
                    FROM public.drivers
                    WHERE id = %s
                      AND is_active = TRUE
                    FOR UPDATE
                """, (driver["id"],))

                locked_driver = cursor.fetchone()

                if not locked_driver:
                    raise HTTPException(
                        status_code=401,
                        detail="Driver account is inactive or unavailable.",
                    )

                cursor.execute("""
                    SELECT id::text AS assignment_id
                    FROM dispatch_assignments
                    WHERE driver_id = %s
                      AND status IN (
                          'assigned',
                          'en_route',
                          'arrived',
                          'transporting'
                      )
                    LIMIT 1
                """, (driver["id"],))

                if cursor.fetchone():
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "You already have an active demonstration "
                            "assignment. Complete it before accepting "
                            "another request."
                        ),
                    )

                cursor.execute("""
                    SELECT
                        id,
                        caller_name,
                        pickup_address,
                        emergency_type,
                        priority,
                        status,
                        latitude,
                        longitude,
                        is_demo
                    FROM emergency_requests
                    WHERE id = %s
                      AND is_demo = TRUE
                    FOR UPDATE
                """, (str(request_id),))

                emergency = cursor.fetchone()

                if not emergency:
                    raise HTTPException(
                        status_code=404,
                        detail="Demonstration request not found.",
                    )

                if emergency["status"] != "pending":
                    raise HTTPException(
                        status_code=409,
                        detail="This request is no longer pending.",
                    )

                cursor.execute("""
                    SELECT
                        id,
                        vehicle_code,
                        operator_name,
                        vehicle_type,
                        status,
                        is_demo
                    FROM ambulances
                    WHERE id = %s
                      AND is_demo = TRUE
                    FOR UPDATE
                """, (str(payload.ambulance_id),))

                ambulance = cursor.fetchone()

                if not ambulance:
                    raise HTTPException(
                        status_code=404,
                        detail="Demonstration ambulance not found.",
                    )

                if ambulance["status"] != "available":
                    raise HTTPException(
                        status_code=409,
                        detail="This ambulance is no longer available.",
                    )

                hospital = select_nearest_demo_hospital(
                    cursor,
                    emergency["latitude"],
                    emergency["longitude"],
                )

                hospital_id = hospital["id"] if hospital else None

                cursor.execute("""
                    INSERT INTO dispatch_assignments (
                        emergency_request_id,
                        ambulance_id,
                        driver_id,
                        hospital_id,
                        status
                    )
                    VALUES (%s, %s, %s, %s, 'assigned')
                    RETURNING
                        id::text AS id,
                        emergency_request_id::text AS emergency_request_id,
                        ambulance_id::text AS ambulance_id,
                        driver_id::text AS driver_id,
                        hospital_id::text AS hospital_id,
                        status,
                        assigned_at
                """, (
                    str(request_id),
                    str(payload.ambulance_id),
                    driver["id"],
                    hospital_id,
                ))

                assignment = dict(cursor.fetchone())

                # Every new assignment starts unconfirmed.
                # A previous assignment's QR check-in is never reused.
                cursor.execute("""
                    INSERT INTO public.ambulance_vehicle_presence (
                        ambulance_id,
                        driver_id,
                        assignment_id,
                        presence_status,
                        last_confirmed_at,
                        qr_checked_at,
                        updated_at
                    )
                    VALUES (
                        %s,
                        %s,
                        %s,
                        'unconfirmed',
                        NULL,
                        NULL,
                        NOW()
                    )
                    ON CONFLICT (ambulance_id)
                    DO UPDATE SET
                        driver_id = EXCLUDED.driver_id,
                        assignment_id = EXCLUDED.assignment_id,
                        presence_status = 'unconfirmed',
                        last_confirmed_at = NULL,
                        qr_checked_at = NULL,
                        updated_at = NOW()
                """, (
                    str(payload.ambulance_id),
                    driver["id"],
                    assignment["id"],
                ))

                cursor.execute("""
                    UPDATE emergency_requests
                    SET status = 'assigned',
                        updated_at = NOW()
                    WHERE id = %s
                    RETURNING id::text AS id, status
                """, (str(request_id),))

                updated_request = dict(cursor.fetchone())

                cursor.execute("""
                    UPDATE ambulances
                    SET status = 'busy',
                        updated_at = NOW()
                    WHERE id = %s
                    RETURNING id::text AS id, vehicle_code, status
                """, (str(payload.ambulance_id),))

                updated_ambulance = dict(cursor.fetchone())

                hospital_response = None

                if hospital:
                    hospital_response = {
                        "id": str(hospital["id"]),
                        "name": hospital["name"],
                        "address": hospital["address"],
                        "latitude": hospital["latitude"],
                        "longitude": hospital["longitude"],
                        "specialties": hospital["specialties"],
                        "is_demo": hospital["is_demo"],
                    }

                return {
                    "success": True,
                    "mode": "simulation",
                    "message": (
                        "Demonstration request accepted. "
                        "Please scan the ambulance QR code and confirm "
                        "vehicle presence before sharing GPS as an "
                        "ambulance location."
                    ),
                    "assignment": assignment,
                    "request": {
                        **updated_request,
                        "pickup_latitude": emergency["latitude"],
                        "pickup_longitude": emergency["longitude"],
                    },
                    "ambulance": updated_ambulance,
                    "hospital": hospital_response,
                    "vehicle_presence_status": "unconfirmed",
                    "vehicle_presence_qr_checked_at": None,
                    "hospital_selection": (
                        "nearest_active_hospital_reference"
                        if hospital
                        else "unavailable_coordinates_or_hospitals"
                    ),
                    "dispatch_triggered": False,
                    "real_world_action": False,
                }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=409,
            detail=(
                "The simulated acceptance could not be completed. "
                "The database transaction was rolled back."
            ),
        )


# --------------------------------------------------
# 4. DRIVER: VERIFY AMBULANCE QR CHECK-IN
# --------------------------------------------------

@router.post("/assignments/{assignment_id}/qr-check-in")
def check_in_with_ambulance_qr(
    assignment_id: UUID,
    payload: QRCheckInPayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Validate the QR token against the driver's exact active assignment.

    Only the token hash is stored in the database.
    A successful scan records a check-in but does not prove
    that the driver remains physically inside the ambulance.
    """

    token_hash = hashlib.sha256(
        payload.qr_token.encode("utf-8")
    ).hexdigest()

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                cursor.execute("""
                    SELECT
                        da.id AS assignment_id,
                        da.ambulance_id,
                        da.status AS assignment_status,
                        a.vehicle_code
                    FROM public.dispatch_assignments da
                    INNER JOIN public.ambulances a
                        ON a.id = da.ambulance_id
                    INNER JOIN public.emergency_requests er
                        ON er.id = da.emergency_request_id
                    WHERE da.id = %s
                      AND da.driver_id = %s
                      AND da.status IN (
                          'assigned',
                          'en_route',
                          'arrived',
                          'transporting'
                      )
                      AND a.is_demo = TRUE
                      AND er.is_demo = TRUE
                    FOR UPDATE OF da, a
                """, (
                    str(assignment_id),
                    driver["id"],
                ))

                assignment = cursor.fetchone()

                if not assignment:
                    raise HTTPException(
                        status_code=404,
                        detail=(
                            "Active demonstration assignment not found "
                            "for this driver."
                        ),
                    )

                cursor.execute("""
                    SELECT ambulance_id
                    FROM public.ambulance_presence_qr
                    WHERE ambulance_id = %s
                      AND qr_token_hash = %s
                      AND is_active = TRUE
                    FOR UPDATE
                """, (
                    str(assignment["ambulance_id"]),
                    token_hash,
                ))

                valid_qr = cursor.fetchone()

                if not valid_qr:
                    raise HTTPException(
                        status_code=403,
                        detail=(
                            "Invalid, inactive, or mismatched ambulance "
                            "QR code. Scan the QR code belonging to "
                            "your assigned ambulance."
                        ),
                    )

                cursor.execute("""
                    UPDATE public.ambulance_vehicle_presence
                    SET
                        qr_checked_at = NOW(),
                        updated_at = NOW()
                    WHERE ambulance_id = %s
                      AND driver_id = %s
                      AND assignment_id = %s
                    RETURNING
                        ambulance_id::text AS ambulance_id,
                        driver_id::text AS driver_id,
                        assignment_id::text AS assignment_id,
                        presence_status,
                        qr_checked_at,
                        updated_at
                """, (
                    str(assignment["ambulance_id"]),
                    driver["id"],
                    str(assignment_id),
                ))

                presence_row = cursor.fetchone()

                if not presence_row:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "Vehicle-presence record is unavailable. "
                            "Reload the assignment and try again."
                        ),
                    )

                presence = dict(presence_row)

                return {
                    "success": True,
                    "mode": "simulation",
                    "qr_check_in_success": True,
                    "message": (
                        "Ambulance QR check-in successful. "
                        "This confirms that the QR token was scanned; "
                        "it does not independently verify physical "
                        "occupancy or the identity of the person "
                        "holding the phone."
                    ),
                    "ambulance_id": presence["ambulance_id"],
                    "assignment_id": presence["assignment_id"],
                    "vehicle_code": assignment["vehicle_code"],
                    "presence_status": presence["presence_status"],
                    "qr_checked_at": presence["qr_checked_at"],
                    "updated_at": presence["updated_at"],
                    "dispatch_triggered": False,
                    "real_world_action": False,
                }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not verify the ambulance QR check-in.",
        )


# --------------------------------------------------
# 5. DRIVER: REPORT VEHICLE PRESENCE
# --------------------------------------------------

@router.patch("/assignments/{assignment_id}/vehicle-presence")
def update_vehicle_presence(
    assignment_id: UUID,
    payload: VehiclePresencePayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Save the driver's self-reported relationship with the assigned vehicle.

    This is not physical verification of the driver's location.
    QR check-in is recorded separately.
    """

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                cursor.execute("""
                    SELECT
                        da.id,
                        da.ambulance_id,
                        da.status AS assignment_status,
                        a.vehicle_code
                    FROM dispatch_assignments da
                    INNER JOIN ambulances a
                        ON a.id = da.ambulance_id
                    INNER JOIN emergency_requests er
                        ON er.id = da.emergency_request_id
                    WHERE da.id = %s
                      AND da.driver_id = %s
                      AND da.status IN (
                          'assigned',
                          'en_route',
                          'arrived',
                          'transporting'
                      )
                      AND a.is_demo = TRUE
                      AND er.is_demo = TRUE
                    FOR UPDATE OF da, a
                """, (
                    str(assignment_id),
                    driver["id"],
                ))

                assignment = cursor.fetchone()

                if not assignment:
                    raise HTTPException(
                        status_code=404,
                        detail=(
                            "Active demonstration assignment not found "
                            "for this driver."
                        ),
                    )

                cursor.execute("""
                    INSERT INTO public.ambulance_vehicle_presence (
                        ambulance_id,
                        driver_id,
                        assignment_id,
                        presence_status,
                        last_confirmed_at,
                        updated_at
                    )
                    VALUES (%s, %s, %s, %s, NOW(), NOW())
                    ON CONFLICT (ambulance_id)
                    DO UPDATE SET
                        driver_id = EXCLUDED.driver_id,
                        assignment_id = EXCLUDED.assignment_id,
                        presence_status = EXCLUDED.presence_status,
                        last_confirmed_at = NOW(),
                        updated_at = NOW()
                    RETURNING
                        ambulance_id::text AS ambulance_id,
                        driver_id::text AS driver_id,
                        assignment_id::text AS assignment_id,
                        presence_status,
                        last_confirmed_at,
                        updated_at,
                        qr_checked_at
                """, (
                    str(assignment["ambulance_id"]),
                    driver["id"],
                    str(assignment_id),
                    payload.presence_status,
                ))

                presence = dict(cursor.fetchone())

                return {
                    "success": True,
                    "message": (
                        "Vehicle presence updated successfully. "
                        "This is a driver-reported status, not "
                        "physical verification."
                    ),
                    "ambulance_id": presence["ambulance_id"],
                    "assignment_id": presence["assignment_id"],
                    "presence_status": presence["presence_status"],
                    "last_confirmed_at": presence["last_confirmed_at"],
                    "updated_at": presence["updated_at"],
                    "qr_checked_at": presence["qr_checked_at"],
                    "vehicle_presence": presence,
                    "gps_location_updates_allowed": (
                        presence["presence_status"] == "with_vehicle"
                    ),
                    "dispatch_triggered": False,
                }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not update vehicle-presence status.",
        )


# --------------------------------------------------
# 6. DRIVER: SUBMIT GPS LOCATION
# --------------------------------------------------

@router.post("/gps/location")
def update_driver_gps_location(
    payload: GPSLocationPayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Save a driver-reported GPS position as an ambulance location only
    while the driver has explicitly confirmed being with the vehicle.
    """

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                cursor.execute("""
                    SELECT
                        da.id AS assignment_id,
                        da.ambulance_id,
                        da.status AS assignment_status,
                        a.vehicle_code,
                        vp.presence_status

                    FROM dispatch_assignments da

                    INNER JOIN ambulances a
                        ON a.id = da.ambulance_id

                    INNER JOIN emergency_requests er
                        ON er.id = da.emergency_request_id

                    LEFT JOIN public.ambulance_vehicle_presence vp
                        ON vp.ambulance_id = da.ambulance_id
                       AND vp.assignment_id = da.id
                       AND vp.driver_id = da.driver_id

                    WHERE da.driver_id = %s
                      AND da.status IN (
                          'assigned',
                          'en_route',
                          'arrived',
                          'transporting'
                      )
                      AND a.is_demo = TRUE
                      AND er.is_demo = TRUE

                    ORDER BY da.assigned_at DESC
                    LIMIT 1
                    FOR UPDATE OF da, a
                """, (driver["id"],))

                assignment = cursor.fetchone()

                if not assignment:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "GPS sharing requires an active simulated "
                            "assignment belonging to this driver."
                        ),
                    )

                if assignment["presence_status"] != "with_vehicle":
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "Ambulance GPS updates are disabled because "
                            "vehicle presence has not been confirmed. "
                            "Report With Vehicle before sharing GPS."
                        ),
                    )

                ambulance_id = assignment["ambulance_id"]

                cursor.execute("""
                    INSERT INTO ambulance_locations (
                        ambulance_id,
                        latitude,
                        longitude,
                        recorded_at
                    )
                    VALUES (%s, %s, %s, NOW())
                    RETURNING
                        id::text AS location_id,
                        latitude,
                        longitude,
                        recorded_at
                """, (
                    ambulance_id,
                    payload.latitude,
                    payload.longitude,
                ))

                location = dict(cursor.fetchone())

                cursor.execute("""
                    UPDATE ambulances
                    SET
                        latitude = %s,
                        longitude = %s,
                        updated_at = NOW()
                    WHERE id = %s
                      AND is_demo = TRUE
                    RETURNING
                        id::text AS ambulance_id,
                        vehicle_code,
                        latitude,
                        longitude,
                        updated_at
                """, (
                    payload.latitude,
                    payload.longitude,
                    ambulance_id,
                ))

                updated_ambulance = dict(cursor.fetchone())

                return {
                    "success": True,
                    "mode": "simulation",
                    "message": (
                        "Driver-reported GPS location saved while "
                        "vehicle presence was marked With Vehicle."
                    ),
                    "assignment_id": str(assignment["assignment_id"]),
                    "vehicle_presence_status": "with_vehicle",
                    "location_source": "driver_phone_gps_self_reported",
                    "ambulance": updated_ambulance,
                    "location": location,
                    "real_world_dispatch": False,
                }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not save the driver GPS location.",
        )


# --------------------------------------------------
# 7. DRIVER: UPDATE ASSIGNMENT STATUS
# --------------------------------------------------

@router.patch("/assignments/{assignment_id}/status")
def update_assignment_status(
    assignment_id: UUID,
    payload: AssignmentStatusPayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Advance a simulated assignment through its permitted lifecycle.

    The ambulance is released only after the hospital journey is completed.
    No real-world dispatch action is performed.
    """

    allowed_transitions = {
        "assigned": "en_route",
        "en_route": "arrived",
        "arrived": "transporting",
        "transporting": "completed",
    }

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                cursor.execute("""
                    SELECT
                        da.id,
                        da.driver_id,
                        da.status AS assignment_status,
                        da.emergency_request_id,
                        da.ambulance_id,

                        er.status AS request_status,
                        er.is_demo AS request_is_demo,

                        a.vehicle_code,
                        a.status AS ambulance_status,
                        a.is_demo AS ambulance_is_demo,

                        h.id AS hospital_id,
                        h.latitude AS hospital_latitude,
                        h.longitude AS hospital_longitude

                    FROM dispatch_assignments da

                    INNER JOIN emergency_requests er
                        ON er.id = da.emergency_request_id

                    INNER JOIN ambulances a
                        ON a.id = da.ambulance_id

                    LEFT JOIN public.hospitals h
                        ON h.id = da.hospital_id
                       AND h.is_active = TRUE

                    WHERE da.id = %s
                      AND da.driver_id = %s
                    FOR UPDATE OF da, er, a
                """, (
                    str(assignment_id),
                    driver["id"],
                ))

                assignment = cursor.fetchone()

                if not assignment:
                    raise HTTPException(
                        status_code=404,
                        detail=(
                            "Assignment not found or it does not "
                            "belong to this driver."
                        ),
                    )

                if (
                    not assignment["request_is_demo"]
                    or not assignment["ambulance_is_demo"]
                ):
                    raise HTTPException(
                        status_code=403,
                        detail=(
                            "Only demonstration assignments "
                            "can be updated."
                        ),
                    )

                current_status = assignment["assignment_status"]
                next_status = payload.status

                expected_status = allowed_transitions.get(current_status)

                if expected_status != next_status:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            f"Invalid status transition. Current status is "
                            f"'{current_status}'. The next permitted status "
                            f"is '{expected_status}'."
                        ),
                    )

                if next_status == "transporting":
                    if (
                        assignment["hospital_id"] is None
                        or assignment["hospital_latitude"] is None
                        or assignment["hospital_longitude"] is None
                    ):
                        raise HTTPException(
                            status_code=409,
                            detail=(
                                "A valid assigned active hospital reference "
                                "with coordinates is required before "
                                "starting the simulated hospital journey."
                            ),
                        )

                cursor.execute("""
                    UPDATE dispatch_assignments
                    SET
                        status = %s,
                        started_at = CASE
                            WHEN %s = 'en_route' THEN COALESCE(started_at, NOW())
                            ELSE started_at
                        END,
                        completed_at = CASE
                            WHEN %s = 'completed' THEN NOW()
                            ELSE completed_at
                        END
                    WHERE id = %s
                    RETURNING
                        id::text AS assignment_id,
                        status,
                        assigned_at,
                        started_at,
                        completed_at
                """, (
                    next_status,
                    next_status,
                    next_status,
                    str(assignment_id),
                ))

                updated_assignment = dict(cursor.fetchone())

                if next_status == "en_route":
                    cursor.execute("""
                        UPDATE emergency_requests
                        SET status = 'en_route',
                            updated_at = NOW()
                        WHERE id = %s
                    """, (str(assignment["emergency_request_id"]),))

                elif next_status == "completed":
                    cursor.execute("""
                        UPDATE emergency_requests
                        SET status = 'completed',
                            updated_at = NOW()
                        WHERE id = %s
                    """, (str(assignment["emergency_request_id"]),))

                    cursor.execute("""
                        UPDATE ambulances
                        SET status = 'available',
                            updated_at = NOW()
                        WHERE id = %s
                          AND is_demo = TRUE
                    """, (str(assignment["ambulance_id"]),))

                    # A completed assignment no longer has an active
                    # driver-to-vehicle presence or QR confirmation.
                    cursor.execute("""
                        UPDATE public.ambulance_vehicle_presence
                        SET
                            presence_status = 'unconfirmed',
                            last_confirmed_at = NULL,
                            qr_checked_at = NULL,
                            updated_at = NOW()
                        WHERE ambulance_id = %s
                          AND assignment_id = %s
                          AND driver_id = %s
                    """, (
                        str(assignment["ambulance_id"]),
                        str(assignment_id),
                        driver["id"],
                    ))

                return {
                    "success": True,
                    "mode": "simulation",
                    "message": (
                        f"Simulated assignment status updated to "
                        f"'{next_status}'."
                    ),
                    "assignment": updated_assignment,
                    "previous_status": current_status,
                    "new_status": next_status,
                    "navigation_stage": (
                        "hospital"
                        if next_status == "transporting"
                        else "pickup"
                    ),
                    "ambulance_released": next_status == "completed",
                    "dispatch_triggered": False,
                    "real_world_action": False,
                }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=409,
            detail=(
                "The simulated assignment update could not be completed. "
                "The database transaction was rolled back."
            ),
        )
