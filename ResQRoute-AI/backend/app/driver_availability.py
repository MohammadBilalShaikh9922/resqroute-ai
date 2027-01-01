
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from psycopg2.extras import RealDictCursor

from .auth import get_current_driver
from .db import get_connection
from .emergency_request_distribution import (
    distribute_pending_requests_to_eligible_drivers,
)


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/driver",
    tags=["Driver Availability - Simulation"],
)


class DriverAvailabilityPayload(BaseModel):
    is_available: bool

    latitude: Optional[float] = Field(
        default=None,
        ge=-90,
        le=90,
    )

    longitude: Optional[float] = Field(
        default=None,
        ge=-180,
        le=180,
    )


@router.post("/availability/location")
def update_driver_availability(
    payload: DriverAvailabilityPayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Save driver location and availability.

    When available, reconsider pending demonstration requests.
    This does not update ambulance GPS or perform real dispatch.
    """

    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(
            status_code=422,
            detail="Provide both latitude and longitude.",
        )

    if payload.is_available and (
        payload.latitude is None or payload.longitude is None
    ):
        raise HTTPException(
            status_code=422,
            detail=(
                "Location permission is required before becoming "
                "available for demonstration requests."
            ),
        )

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

                if payload.is_available:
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

                    if cursor.fetchone():
                        raise HTTPException(
                            status_code=409,
                            detail=(
                                "Complete your active assignment before "
                                "becoming available for another request."
                            ),
                        )

                    cursor.execute(
                        """
                        INSERT INTO public.driver_live_locations (
                            driver_id,
                            latitude,
                            longitude,
                            is_available,
                            last_seen_at,
                            updated_at
                        )
                        VALUES (%s, %s, %s, TRUE, NOW(), NOW())
                        ON CONFLICT (driver_id)
                        DO UPDATE SET
                            latitude = EXCLUDED.latitude,
                            longitude = EXCLUDED.longitude,
                            is_available = TRUE,
                            last_seen_at = NOW(),
                            updated_at = NOW()
                        RETURNING
                            driver_id::text AS driver_id,
                            latitude,
                            longitude,
                            is_available,
                            last_seen_at
                        """,
                        (
                            driver["id"],
                            payload.latitude,
                            payload.longitude,
                        ),
                    )

                    location_row = cursor.fetchone()

                    if not location_row:
                        raise RuntimeError(
                            "Driver location was not returned after saving."
                        )

                    location = dict(location_row)

                    distribution_result = (
                        distribute_pending_requests_to_eligible_drivers(
                            cursor
                        )
                    )

                    return {
                        "success": True,
                        "mode": "simulation",
                        "message": (
                            "You are available for nearby "
                            "demonstration requests."
                        ),
                        "availability": location,
                        "pending_request_distribution": (
                            distribution_result
                        ),
                        "location_source": (
                            "driver_phone_gps_self_reported"
                        ),
                        "real_world_dispatch": False,
                    }

                if (
                    payload.latitude is not None
                    and payload.longitude is not None
                ):
                    cursor.execute(
                        """
                        INSERT INTO public.driver_live_locations (
                            driver_id,
                            latitude,
                            longitude,
                            is_available,
                            last_seen_at,
                            updated_at
                        )
                        VALUES (%s, %s, %s, FALSE, NOW(), NOW())
                        ON CONFLICT (driver_id)
                        DO UPDATE SET
                            latitude = EXCLUDED.latitude,
                            longitude = EXCLUDED.longitude,
                            is_available = FALSE,
                            last_seen_at = NOW(),
                            updated_at = NOW()
                        RETURNING
                            driver_id::text AS driver_id,
                            latitude,
                            longitude,
                            is_available,
                            last_seen_at
                        """,
                        (
                            driver["id"],
                            payload.latitude,
                            payload.longitude,
                        ),
                    )

                    row = cursor.fetchone()
                    location = dict(row) if row else None

                else:
                    cursor.execute(
                        """
                        UPDATE public.driver_live_locations
                        SET
                            is_available = FALSE,
                            updated_at = NOW()
                        WHERE driver_id = %s
                        RETURNING
                            driver_id::text AS driver_id,
                            latitude,
                            longitude,
                            is_available,
                            last_seen_at
                        """,
                        (driver["id"],),
                    )

                    row = cursor.fetchone()
                    location = dict(row) if row else None

                return {
                    "success": True,
                    "mode": "simulation",
                    "message": (
                        "You are now unavailable for new "
                        "demonstration requests."
                    ),
                    "availability": location,
                    "real_world_dispatch": False,
                }

    except HTTPException:
        raise

    except Exception:
        logger.exception(
            "Driver availability update failed. Driver ID: %s",
            driver.get("id", "unknown"),
        )

        raise HTTPException(
            status_code=503,
            detail="Could not update driver availability.",
        )
