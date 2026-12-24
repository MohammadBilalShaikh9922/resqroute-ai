
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from psycopg2 import IntegrityError
from psycopg2.extras import RealDictCursor

from .auth import get_current_driver
from .db import get_connection


router = APIRouter(
    prefix="/api/v1/driver",
    tags=["Driver Ambulance Selection - Simulation"],
)


class AmbulanceSelectionPayload(BaseModel):
    ambulance_id: UUID


ACTIVE_ASSIGNMENT_STATUSES = (
    "assigned",
    "en_route",
    "arrived",
    "transporting",
)


@router.get("/ambulance-selection")
def get_ambulance_selection(
    driver: dict = Depends(get_current_driver),
):
    """Return this driver's selected and available demo ambulances."""

    try:
        with get_connection() as connection:
            with connection.cursor(
                cursor_factory=RealDictCursor
            ) as cursor:

                cursor.execute(
                    """
                    SELECT
                        s.ambulance_id::text AS ambulance_id,
                        a.vehicle_code,
                        a.operator_name,
                        a.vehicle_type,
                        a.status
                    FROM public.driver_ambulance_selections s
                    INNER JOIN public.ambulances a
                        ON a.id = s.ambulance_id
                    WHERE s.driver_id = %s
                    """,
                    (driver["id"],),
                )

                selected = cursor.fetchone()

                cursor.execute(
                    """
                    SELECT
                        a.id::text AS id,
                        a.vehicle_code,
                        a.operator_name,
                        a.vehicle_type,
                        a.status,
                        a.latitude,
                        a.longitude
                    FROM public.ambulances a
                    WHERE a.is_demo = TRUE
                      AND a.status = 'available'
                      AND (
                          NOT EXISTS (
                              SELECT 1
                              FROM public.driver_ambulance_selections s
                              WHERE s.ambulance_id = a.id
                                AND s.driver_id <> %s
                          )
                      )
                    ORDER BY a.vehicle_code
                    """,
                    (driver["id"],),
                )

                available = [
                    dict(row) for row in cursor.fetchall()
                ]

                cursor.execute(
                    """
                    SELECT id
                    FROM public.dispatch_assignments
                    WHERE driver_id = %s
                      AND status IN (
                          'assigned',
                          'en_route',
                          'arrived',
                          'transporting'
                      )
                    LIMIT 1
                    """,
                    (driver["id"],),
                )

                active_assignment = cursor.fetchone()

                return {
                    "mode": "simulation",
                    "selected_ambulance": (
                        dict(selected) if selected else None
                    ),
                    "available_ambulances": available,
                    "switching_locked": bool(active_assignment),
                    "message": (
                        "Ambulance selection is available for "
                        "demonstration use only."
                    ),
                }

    except Exception as exc:
        if isinstance(exc, HTTPException):
            raise

        raise HTTPException(
            status_code=503,
            detail="Could not load ambulance selection.",
        ) from exc


@router.put("/ambulance-selection")
def select_driver_ambulance(
    payload: AmbulanceSelectionPayload,
    driver: dict = Depends(get_current_driver),
):
    """Select or switch the driver's available demo ambulance."""

    try:
        with get_connection() as connection:
            with connection.cursor(
                cursor_factory=RealDictCursor
            ) as cursor:

                # Lock the driver account during selection.
                cursor.execute(
                    """
                    SELECT id
                    FROM public.drivers
                    WHERE id = %s
                      AND is_active = TRUE
                    FOR UPDATE
                    """,
                    (driver["id"],),
                )

                if not cursor.fetchone():
                    raise HTTPException(
                        status_code=401,
                        detail="Driver account is inactive.",
                    )

                # Do not allow switching during an active assignment.
                cursor.execute(
                    """
                    SELECT id
                    FROM public.dispatch_assignments
                    WHERE driver_id = %s
                      AND status IN (
                          'assigned',
                          'en_route',
                          'arrived',
                          'transporting'
                      )
                    LIMIT 1
                    FOR UPDATE
                    """,
                    (driver["id"],),
                )

                if cursor.fetchone():
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "Ambulance switching is locked while "
                            "you have an active assignment. "
                            "Complete the assignment first."
                        ),
                    )

                # Lock and validate the requested ambulance.
                cursor.execute(
                    """
                    SELECT
                        id,
                        vehicle_code,
                        operator_name,
                        vehicle_type,
                        status
                    FROM public.ambulances
                    WHERE id = %s
                      AND is_demo = TRUE
                    FOR UPDATE
                    """,
                    (str(payload.ambulance_id),),
                )

                ambulance = cursor.fetchone()

                if not ambulance:
                    raise HTTPException(
                        status_code=404,
                        detail="Demonstration ambulance not found.",
                    )

                if ambulance["status"] != "available":
                    raise HTTPException(
                        status_code=409,
                        detail="This ambulance is not available.",
                    )

                # Do not allow an ambulance selected by another driver.
                cursor.execute(
                    """
                    SELECT driver_id
                    FROM public.driver_ambulance_selections
                    WHERE ambulance_id = %s
                      AND driver_id <> %s
                    LIMIT 1
                    """,
                    (
                        str(payload.ambulance_id),
                        driver["id"],
                    ),
                )

                if cursor.fetchone():
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "Another driver has already selected "
                            "this ambulance."
                        ),
                    )

                # Replace this driver's previous selection.
                cursor.execute(
                    """
                    DELETE FROM public.driver_ambulance_selections
                    WHERE driver_id = %s
                    """,
                    (driver["id"],),
                )

                cursor.execute(
                    """
                    INSERT INTO public.driver_ambulance_selections (
                        driver_id,
                        ambulance_id,
                        selected_at,
                        updated_at
                    )
                    VALUES (%s, %s, NOW(), NOW())
                    RETURNING selected_at
                    """,
                    (
                        driver["id"],
                        str(payload.ambulance_id),
                    ),
                )

                selected_at = cursor.fetchone()["selected_at"]

                return {
                    "mode": "simulation",
                    "success": True,
                    "selected_ambulance": {
                        "ambulance_id": str(ambulance["id"]),
                        "vehicle_code": ambulance["vehicle_code"],
                        "operator_name": ambulance["operator_name"],
                        "vehicle_type": ambulance["vehicle_type"],
                        "status": ambulance["status"],
                    },
                    "selected_at": selected_at.isoformat(),
                    "message": (
                        "Demonstration ambulance selected successfully."
                    ),
                }

    except IntegrityError as exc:
        raise HTTPException(
            status_code=409,
            detail=(
                "This ambulance was selected by another driver. "
                "Please choose another available ambulance."
            ),
        ) from exc

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Could not update ambulance selection.",
        ) from exc
