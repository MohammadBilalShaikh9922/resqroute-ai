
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


class AcceptRequestPayload(BaseModel):
    ambulance_id: UUID


class AssignmentStatusPayload(BaseModel):
    status: Literal["en_route", "arrived", "completed"]


class GPSLocationPayload(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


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


@router.get("/assignments")
def get_driver_assignments(driver: dict = Depends(get_current_driver)):
    """List active simulated assignments belonging to this driver."""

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

                        er.caller_name,
                        er.pickup_address,
                        er.emergency_type,
                        er.priority,
                        er.status AS request_status,

                        a.vehicle_code,
                        a.operator_name,
                        a.vehicle_type,
                        a.status AS ambulance_status

                    FROM dispatch_assignments da

                    INNER JOIN emergency_requests er
                        ON er.id = da.emergency_request_id

                    INNER JOIN ambulances a
                        ON a.id = da.ambulance_id

                    WHERE da.driver_id = %s
                      AND da.status IN (
                          'assigned',
                          'en_route',
                          'arrived'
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
                        "These are active simulated assignments "
                        "belonging to the logged-in driver. "
                        "No real dispatch or vehicle movement is performed."
                    ),
                }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load demonstration assignments.",
        )


@router.post("/requests/{request_id}/accept", status_code=201)
def accept_demo_request(
    request_id: UUID,
    payload: AcceptRequestPayload,
    driver: dict = Depends(get_current_driver),
):
    """Accept a pending demo request using an available demo ambulance."""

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
                          'arrived'
                      )
                    LIMIT 1
                """, (driver["id"],))

                existing_assignment = cursor.fetchone()

                if existing_assignment:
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

                cursor.execute("""
                    INSERT INTO dispatch_assignments (
                        emergency_request_id,
                        ambulance_id,
                        driver_id,
                        status
                    )
                    VALUES (%s, %s, %s, 'assigned')
                    RETURNING
                        id::text AS id,
                        emergency_request_id::text AS emergency_request_id,
                        ambulance_id::text AS ambulance_id,
                        driver_id::text AS driver_id,
                        status,
                        assigned_at
                """, (
                    str(request_id),
                    str(payload.ambulance_id),
                    driver["id"],
                ))

                assignment = dict(cursor.fetchone())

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

                return {
                    "success": True,
                    "mode": "simulation",
                    "message": "Demonstration request accepted successfully.",
                    "assignment": assignment,
                    "request": updated_request,
                    "ambulance": updated_ambulance,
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


@router.post("/gps/location")
def update_driver_gps_location(
    payload: GPSLocationPayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Save a GPS update for the ambulance assigned to the authenticated
    driver. The client cannot choose an ambulance ID.

    Only active demo assignments can submit GPS updates.
    """

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                # Find and lock the active assignment belonging to this driver.
                cursor.execute("""
                    SELECT
                        da.id AS assignment_id,
                        da.ambulance_id,
                        da.status AS assignment_status,
                        a.vehicle_code,
                        a.is_demo AS ambulance_is_demo,
                        er.is_demo AS request_is_demo

                    FROM dispatch_assignments da

                    INNER JOIN ambulances a
                        ON a.id = da.ambulance_id

                    INNER JOIN emergency_requests er
                        ON er.id = da.emergency_request_id

                    WHERE da.driver_id = %s
                      AND da.status IN (
                          'assigned',
                          'en_route',
                          'arrived'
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

                ambulance_id = assignment["ambulance_id"]

                # Save the location history.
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

                # Update the latest stored coordinates used by the
                # existing ambulance dashboard/map.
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
                    "message": "Driver GPS location received successfully.",
                    "assignment_id": str(assignment["assignment_id"]),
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


@router.patch("/assignments/{assignment_id}/status")
def update_assignment_status(
    assignment_id: UUID,
    payload: AssignmentStatusPayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Advance a simulated assignment through its permitted lifecycle.

    Completing an assignment marks its demo request completed and
    releases its demo ambulance. No real-world action is performed.
    """

    allowed_transitions = {
        "assigned": "en_route",
        "en_route": "arrived",
        "arrived": "completed",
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
                        a.is_demo AS ambulance_is_demo

                    FROM dispatch_assignments da

                    INNER JOIN emergency_requests er
                        ON er.id = da.emergency_request_id

                    INNER JOIN ambulances a
                        ON a.id = da.ambulance_id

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
                        detail="Only demonstration assignments can be updated.",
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

                cursor.execute("""
                    UPDATE dispatch_assignments
                    SET status = %s
                    WHERE id = %s
                    RETURNING
                        id::text AS assignment_id,
                        status,
                        assigned_at
                """, (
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
                    """, (str(assignment["ambulance_id"]),))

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
