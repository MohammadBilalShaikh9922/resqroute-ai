
from fastapi import APIRouter, Depends, HTTPException
from psycopg2.extras import RealDictCursor

from .auth import get_current_driver
from .db import get_connection


router = APIRouter(
    prefix="/api/v1/driver",
    tags=["Driver Request Privacy - Simulation"],
)


@router.get("/requests")
def get_driver_visible_requests(
    driver: dict = Depends(get_current_driver),
):
    """
    Return only pending requests specifically offered to this driver.

    Caller identity and contact details are intentionally excluded
    until the driver accepts the request.
    """

    try:
        with get_connection() as connection:
            with connection.cursor(
                cursor_factory=RealDictCursor
            ) as cursor:

                cursor.execute(
                    """
                    SELECT
                        er.id::text AS id,
                        er.pickup_address,
                        er.emergency_type,
                        er.priority,
                        er.status,
                        er.created_at,
                        er.latitude,
                        er.longitude,
                        rr.distance_km,
                        rr.offered_at
                    FROM public.emergency_request_recipients rr
                    INNER JOIN public.emergency_requests er
                        ON er.id = rr.emergency_request_id
                    WHERE rr.driver_id = %s
                      AND rr.delivery_status = 'offered'
                      AND er.status = 'pending'
                      AND er.is_demo = TRUE
                    ORDER BY
                        CASE er.priority
                            WHEN 'critical' THEN 1
                            WHEN 'high' THEN 2
                            WHEN 'medium' THEN 3
                            ELSE 4
                        END,
                        rr.distance_km ASC,
                        er.created_at ASC
                    LIMIT 10
                    """,
                    (driver["id"],),
                )

                requests = [
                    dict(row) for row in cursor.fetchall()
                ]

                cursor.execute(
                    """
                    SELECT
                        id::text AS id,
                        vehicle_code,
                        operator_name,
                        vehicle_type,
                        status,
                        latitude,
                        longitude
                    FROM public.ambulances
                    WHERE status = 'available'
                      AND is_demo = TRUE
                    ORDER BY vehicle_code
                    """
                )

                ambulances = [
                    dict(row) for row in cursor.fetchall()
                ]

                return {
                    "mode": "simulation",
                    "requests": requests,
                    "available_ambulances": ambulances,
                    "privacy": {
                        "caller_identity_visible": False,
                        "caller_phone_visible": False,
                        "medical_notes_visible": False,
                    },
                    "dispatch_triggered": False,
                    "real_world_action": False,
                    "message": (
                        "Only requests offered to your driver account "
                        "are shown. Caller contact information is hidden "
                        "until an assignment is accepted."
                    ),
                }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load your nearby demonstration requests.",
        )
