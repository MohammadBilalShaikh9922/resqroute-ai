
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg2.extras import RealDictCursor

from .auth import get_current_driver
from .db import get_connection
from .driver import (
    AcceptRequestPayload,
    get_driver_assignments,
    select_nearest_demo_hospital,
)


router = APIRouter(
    prefix="/api/v1/driver",
    tags=["Driver Request Acceptance - Simulation"],
)


ACTIVE_ASSIGNMENT_STATUSES = (
    "assigned",
    "en_route",
    "arrived",
    "transporting",
)


@router.post("/requests/{request_id}/accept", status_code=201)
def accept_only_offered_request(
    request_id: UUID,
    payload: AcceptRequestPayload,
    driver: dict = Depends(get_current_driver),
):
    """
    Accept a request offered to this driver.

    The driver must accept using their saved ambulance selection.
    The selected ambulance is locked for the active assignment.
    """

    try:
        with get_connection() as connection:
            with connection.cursor(
                cursor_factory=RealDictCursor
            ) as cursor:

                # Lock the driver account.
                cursor.execute(
                    """
                    SELECT id, full_name, phone_number
                    FROM public.drivers
                    WHERE id = %s
                      AND is_active = TRUE
                    FOR UPDATE
                    """,
                    (driver["id"],),
                )

                cursor_driver = cursor.fetchone()
                if not cursor_driver:
                    raise HTTPException(
                        status_code=401,
                        detail="Driver account is inactive or unavailable.",
                    )

                # A driver can have only one active assignment.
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
                            "You already have an active demonstration "
                            "assignment. Complete it before accepting "
                            "another request."
                        ),
                    )

                # Require a saved ambulance selection.
                cursor.execute(
                    """
                    SELECT
                        s.ambulance_id::text AS ambulance_id,
                        a.vehicle_code,
                        a.status
                    FROM public.driver_ambulance_selections s
                    INNER JOIN public.ambulances a
                        ON a.id = s.ambulance_id
                    WHERE s.driver_id = %s
                    FOR UPDATE OF s, a
                    """,
                    (driver["id"],),
                )

                selected_ambulance = cursor.fetchone()

                if not selected_ambulance:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "Select an available demonstration ambulance "
                            "before accepting a request."
                        ),
                    )

                if str(selected_ambulance["ambulance_id"]) != str(
                    payload.ambulance_id
                ):
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "The ambulance in this request does not match "
                            "your saved selection. Refresh your dashboard "
                            "and select your ambulance again."
                        ),
                    )

                if selected_ambulance["status"] != "available":
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "Your selected ambulance is no longer "
                            "available. Select another available "
                            "demonstration ambulance."
                        ),
                    )

                # Lock the emergency request.
                cursor.execute(
                    """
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
                    FROM public.emergency_requests
                    WHERE id = %s
                      AND is_demo = TRUE
                    FOR UPDATE
                    """,
                    (str(request_id),),
                )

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

                # Confirm that this exact driver received an active offer.
                cursor.execute(
                    """
                    SELECT id, delivery_status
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
                        detail="This request offer is no longer available.",
                    )

                # Lock and validate the selected demonstration ambulance.
                cursor.execute(
                    """
                    SELECT
                        id,
                        vehicle_code,
                        operator_name,
                        vehicle_type,
                        status,
                        is_demo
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
                        detail="This ambulance is no longer available.",
                    )

                # Preserve the existing nearest active hospital selection.
                hospital = select_nearest_demo_hospital(
                    cursor,
                    emergency["latitude"],
                    emergency["longitude"],
                )

                hospital_id = hospital["id"] if hospital else None

                # Create the assignment using the saved ambulance.
                cursor.execute(
                    """
                    INSERT INTO public.dispatch_assignments (
                        emergency_request_id,
                        ambulance_id,
                        driver_id,
                        hospital_id,
                        status,
                        accepted_driver_name,
                        accepted_driver_phone
                    )
                    VALUES (%s, %s, %s, %s, 'assigned', %s, %s)
                    RETURNING
                        id::text AS id,
                        emergency_request_id::text AS emergency_request_id,
                        ambulance_id::text AS ambulance_id,
                        driver_id::text AS driver_id,
                        hospital_id::text AS hospital_id,
                        status,
                        assigned_at
                    """,
                    (
                        str(request_id),
                        str(payload.ambulance_id),
                        driver["id"],
                        hospital_id,
                        cursor_driver["full_name"],
                        cursor_driver["phone_number"],
                    ),
                )

                assignment = dict(cursor.fetchone())

                # Every new assignment starts with unconfirmed
                # ambulance vehicle presence.
                cursor.execute(
                    """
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
                    """,
                    (
                        str(payload.ambulance_id),
                        driver["id"],
                        assignment["id"],
                    ),
                )

                # Mark this driver's offer accepted.
                cursor.execute(
                    """
                    UPDATE public.emergency_request_recipients
                    SET
                        delivery_status = 'accepted',
                        responded_at = NOW()
                    WHERE id = %s
                      AND delivery_status = 'offered'
                    """,
                    (recipient["id"],),
                )

                if cursor.rowcount != 1:
                    raise HTTPException(
                        status_code=409,
                        detail="This request offer is no longer available.",
                    )

                # All other outstanding offers become unavailable.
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

                # Update the emergency request.
                cursor.execute(
                    """
                    UPDATE public.emergency_requests
                    SET
                        status = 'assigned',
                        updated_at = NOW()
                    WHERE id = %s
                    RETURNING id::text AS id, status
                    """,
                    (str(request_id),),
                )

                updated_request = dict(cursor.fetchone())

                # Mark the ambulance busy.
                cursor.execute(
                    """
                    UPDATE public.ambulances
                    SET
                        status = 'busy',
                        updated_at = NOW()
                    WHERE id = %s
                    RETURNING id::text AS id, vehicle_code, status
                    """,
                    (str(payload.ambulance_id),),
                )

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
                        "nearest_active_demo_hospital"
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


@router.get("/assignments")
def get_assignments_with_caller_contact(
    driver: dict = Depends(get_current_driver),
):
    """
    Add caller phone numbers only to this driver's own assignments.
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
                          AND status IN ('assigned', 'en_route')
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


@router.get("/requests/{request_id}/assigned-driver")
def get_requester_assigned_driver(
    request_id: UUID,
    profile_id: UUID,
):
    """Return this profile's request status and its assigned driver snapshot."""
    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    """
                    SELECT
                        er.status AS request_status,
                        da.status AS assignment_status,
                        COALESCE(da.accepted_driver_name, d.full_name) AS driver_name,
                        COALESCE(da.accepted_driver_phone, d.phone_number) AS driver_phone,
                        da.assigned_at AS accepted_at,
                        da.started_at,
                        da.completed_at
                    FROM public.emergency_requests er
                    LEFT JOIN LATERAL (
                        SELECT da.*
                        FROM public.dispatch_assignments da
                        WHERE da.emergency_request_id = er.id
                        ORDER BY da.assigned_at DESC
                        LIMIT 1
                    ) da ON TRUE
                    LEFT JOIN public.drivers d
                        ON d.id = da.driver_id
                    WHERE er.id = %s
                      AND er.mobile_profile_id = %s
                      AND er.is_demo = TRUE
                    LIMIT 1
                    """,
                    (str(request_id), str(profile_id)),
                )
                row = cursor.fetchone()
                if not row:
                    raise HTTPException(
                        status_code=404,
                        detail="Request not found for this mobile profile.",
                    )
                return {
                    "assigned": row["assignment_status"] in ACTIVE_ASSIGNMENT_STATUSES or row["assignment_status"] == "completed",
                    "request_status": row["request_status"],
                    "assignment_status": row["assignment_status"],
                    "driver_name": row["driver_name"],
                    "driver_phone": row["driver_phone"],
                    "accepted_at": row["accepted_at"].isoformat() if row["accepted_at"] else None,
                    "started_at": row["started_at"].isoformat() if row["started_at"] else None,
                    "completed_at": row["completed_at"].isoformat() if row["completed_at"] else None,
                }
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load request status and driver contact information.",
        )
