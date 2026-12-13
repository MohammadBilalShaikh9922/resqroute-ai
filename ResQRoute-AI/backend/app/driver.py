
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from psycopg2.extras import RealDictCursor

from .db import get_connection


router = APIRouter(
    prefix="/api/v1/driver",
    tags=["Driver Dashboard - Simulation"],
)


class AcceptRequestPayload(BaseModel):
    ambulance_id: UUID


@router.get("/requests")
def get_driver_requests():
    """
    Lists pending fictional emergency requests for the demo driver dashboard.
    """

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


@router.post("/requests/{request_id}/accept", status_code=201)
def accept_demo_request(
    request_id: UUID,
    payload: AcceptRequestPayload,
):
    """
    Atomically accepts a pending demo request using a selected demo ambulance.

    This creates a simulated assignment only.
    It does not contact emergency services or initiate a real journey.
    """

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                # Lock the request so another acceptance cannot process it
                # simultaneously.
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

                # Lock the ambulance too. This prevents two different
                # requests from using the same ambulance concurrently.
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

                # Create the simulated assignment.
                cursor.execute("""
                    INSERT INTO dispatch_assignments (
                        emergency_request_id,
                        ambulance_id,
                        status
                    )
                    VALUES (%s, %s, 'assigned')
                    RETURNING
                        id::text AS id,
                        emergency_request_id::text AS emergency_request_id,
                        ambulance_id::text AS ambulance_id,
                        status,
                        assigned_at
                """, (
                    str(request_id),
                    str(payload.ambulance_id),
                ))

                assignment = dict(cursor.fetchone())

                # Mark the request as assigned.
                cursor.execute("""
                    UPDATE emergency_requests
                    SET status = 'assigned',
                        updated_at = NOW()
                    WHERE id = %s
                    RETURNING
                        id::text AS id,
                        status
                """, (str(request_id),))

                updated_request = dict(cursor.fetchone())

                # Mark the selected demo ambulance as busy.
                cursor.execute("""
                    UPDATE ambulances
                    SET status = 'busy',
                        updated_at = NOW()
                    WHERE id = %s
                    RETURNING
                        id::text AS id,
                        vehicle_code,
                        status
                """, (str(payload.ambulance_id),))

                updated_ambulance = dict(cursor.fetchone())

                # get_connection commits all three operations together.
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
