
import hashlib
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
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


class AmbulanceSelectionQRPayload(BaseModel):
    qr_token: str = Field(min_length=20, max_length=200)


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
                        a.status,
                        s.qr_verified_at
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
                      AND NOT EXISTS (
                          SELECT 1
                          FROM public.driver_ambulance_selections s
                          WHERE s.ambulance_id = a.id
                            AND s.driver_id <> %s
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

    except HTTPException:
        raise

    except Exception as exc:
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

                cursor.execute(
                    """
                    INSERT INTO public.driver_ambulance_selections (
                        driver_id,
                        ambulance_id,
                        selected_at,
                        updated_at,
                        qr_verified_at
                    )
                    VALUES (%s, %s, NOW(), NOW(), NULL)
                    ON CONFLICT (driver_id)
                    DO UPDATE SET
                        ambulance_id = EXCLUDED.ambulance_id,
                        selected_at = NOW(),
                        updated_at = NOW(),
                        qr_verified_at = NULL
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
                        "id": str(ambulance["id"]),
                        "ambulance_id": str(ambulance["id"]),
                        "vehicle_code": ambulance["vehicle_code"],
                        "operator_name": ambulance["operator_name"],
                        "vehicle_type": ambulance["vehicle_type"],
                        "status": ambulance["status"],
                    },
                    "qr_verified_at": None,
                    "selected_at": selected_at.isoformat(),
                    "message": (
                        "Ambulance selected successfully. "
                        "Scan its registered QR code to verify "
                        "this vehicle selection."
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


@router.post("/ambulance-selection/qr-verification")
def verify_selected_ambulance_qr(
    payload: AmbulanceSelectionQRPayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Verify the active QR token belonging to the driver's
    currently selected demonstration ambulance.
    """

    token_hash = hashlib.sha256(
        payload.qr_token.encode("utf-8")
    ).hexdigest()

    try:
        with get_connection() as connection:
            with connection.cursor(
                cursor_factory=RealDictCursor
            ) as cursor:

                cursor.execute(
                    """
                    SELECT
                        s.ambulance_id::text AS ambulance_id,
                        s.qr_verified_at,
                        a.vehicle_code,
                        a.status
                    FROM public.driver_ambulance_selections s
                    INNER JOIN public.ambulances a
                        ON a.id = s.ambulance_id
                    WHERE s.driver_id = %s
                      AND a.is_demo = TRUE
                    FOR UPDATE OF s, a
                    """,
                    (driver["id"],),
                )

                selection = cursor.fetchone()

                if not selection:
                    raise HTTPException(
                        status_code=404,
                        detail=(
                            "You do not have a selected "
                            "demonstration ambulance."
                        ),
                    )

                if selection["status"] != "available":
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "This ambulance is no longer available. "
                            "Refresh and select another vehicle."
                        ),
                    )

                if selection["qr_verified_at"] is not None:
                    return {
                        "success": True,
                        "verified": True,
                        "already_verified": True,
                        "mode": "simulation",
                        "ambulance_id": selection["ambulance_id"],
                        "vehicle_code": selection["vehicle_code"],
                        "qr_verified_at": (
                            selection["qr_verified_at"].isoformat()
                        ),
                        "message": (
                            "This ambulance QR code has already "
                            "been verified for your current selection."
                        ),
                    }

                cursor.execute(
                    """
                    SELECT ambulance_id
                    FROM public.ambulance_presence_qr
                    WHERE ambulance_id = %s
                      AND qr_token_hash = %s
                      AND is_active = TRUE
                    FOR UPDATE
                    """,
                    (
                        selection["ambulance_id"],
                        token_hash,
                    ),
                )

                valid_qr = cursor.fetchone()

                if not valid_qr:
                    raise HTTPException(
                        status_code=403,
                        detail=(
                            "Invalid, inactive, or mismatched QR code. "
                            "Scan the QR code registered to "
                            "your selected ambulance."
                        ),
                    )

                cursor.execute(
                    """
                    UPDATE public.driver_ambulance_selections
                    SET
                        qr_verified_at = NOW(),
                        updated_at = NOW()
                    WHERE driver_id = %s
                      AND ambulance_id = %s
                    RETURNING qr_verified_at
                    """,
                    (
                        driver["id"],
                        selection["ambulance_id"],
                    ),
                )

                verified = cursor.fetchone()

                if not verified:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "The ambulance selection changed during "
                            "verification. Refresh and try again."
                        ),
                    )

                return {
                    "success": True,
                    "verified": True,
                    "already_verified": False,
                    "mode": "simulation",
                    "ambulance_id": selection["ambulance_id"],
                    "vehicle_code": selection["vehicle_code"],
                    "qr_verified_at": (
                        verified["qr_verified_at"].isoformat()
                    ),
                    "message": (
                        f"QR verification successful for "
                        f"{selection['vehicle_code']}."
                    ),
                }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Could not verify the selected ambulance QR code.",
        ) from exc
