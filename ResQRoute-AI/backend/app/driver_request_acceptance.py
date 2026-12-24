
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg2.extras import RealDictCursor

from .auth import get_current_driver
from .db import get_connection
from .driver import (
    AcceptRequestPayload,
    accept_demo_request,
    get_driver_assignments,
)


router = APIRouter(
    prefix="/api/v1/driver",
    tags=["Driver Request Acceptance - Simulation"],
)


@router.post("/requests/{request_id}/accept", status_code=201)
def accept_only_offered_request(
    request_id: UUID,
    payload: AcceptRequestPayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Allow acceptance only when this request was offered to this driver.
    The original assignment logic remains in driver.py.
    """

    try:
        with get_connection() as connection:
            with connection.cursor(
                cursor_factory=RealDictCursor
            ) as cursor:
                cursor.execute(
                    """
                    SELECT delivery_status
                    FROM public.emergency_request_recipients
                    WHERE emergency_request_id = %s
                      AND driver_id = %s
                    FOR UPDATE
                    """,
                    (str(request_id), driver["id"]),
                )

                recipient = cursor.fetchone()

                if not recipient:
                    raise HTTPException(
                        status_code=403,
                        detail=(
                            "This request was not offered to your "
                            "driver account."
                        ),
                    )

                if recipient["delivery_status"] != "offered":
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "This request offer is no longer available."
                        ),
                    )

        # Run the existing assignment workflow. It checks that the
        # request is still pending and the selected ambulance is available.
        result = accept_demo_request(
            request_id,
            payload,
            driver,
        )

        # Mark this driver's offer accepted and every other outstanding
        # offer unavailable after the assignment succeeds.
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    UPDATE public.emergency_request_recipients
                    SET
                        delivery_status = 'accepted',
                        responded_at = NOW()
                    WHERE emergency_request_id = %s
                      AND driver_id = %s
                      AND delivery_status = 'offered'
                    """,
                    (str(request_id), driver["id"]),
                )

                cursor.execute(
                    """
                    UPDATE public.emergency_request_recipients
                    SET
                        delivery_status = 'unavailable',
                        responded_at = NOW()
                    WHERE emergency_request_id = %s
                      AND driver_id <> %s
                      AND delivery_status = 'offered'
                    """,
                    (str(request_id), driver["id"]),
                )

        return result

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not securely process this request offer.",
        )


@router.get("/assignments")
def get_assignments_with_caller_contact(
    driver: dict = Depends(get_current_driver),
):
    """
    Add caller phone numbers only to this driver's own active assignments.
    The original assignment response and navigation fields are preserved.
    """

    result = get_driver_assignments(driver)

    assignments = result.get("assignments", [])

    try:
        with get_connection() as connection:
            with connection.cursor(
                cursor_factory=RealDictCursor
            ) as cursor:

                for assignment in assignments:
                    cursor.execute(
                        """
                        SELECT contact_number
                        FROM public.emergency_requests
                        WHERE id = %s
                          AND status = 'assigned'
                          AND is_demo = TRUE
                        """,
                        (assignment["request_id"],),
                    )

                    contact = cursor.fetchone()

                    assignment["contact_number"] = (
                        contact["contact_number"]
                        if contact
                        else None
                    )

        result["privacy"] = {
            "caller_contact_visible": True,
            "scope": "this_driver_own_active_assignments_only",
            "medical_notes_visible": False,
        }

        return result

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load assigned caller contact information.",
        )
