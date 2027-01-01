
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from .auth import _verify_admin_secret
from .db import fetch_all, execute_returning


router = APIRouter(tags=["Admin Emergency Requests"])


class AdminEmergencyRequestUpdate(BaseModel):
    caller_name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    contact_number: Optional[str] = Field(default=None, min_length=7, max_length=20)
    pickup_address: Optional[str] = Field(default=None, min_length=5, max_length=300)
    emergency_type: Optional[str] = Field(default=None, min_length=3, max_length=80)
    priority: Optional[str] = Field(
        default=None,
        pattern="^(critical|high|medium|low)$",
    )
    notes: Optional[str] = Field(default=None, max_length=500)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


def verify_admin(admin_secret: Optional[str]):
    _verify_admin_secret(admin_secret)


@router.get("/api/v1/admin/emergency-requests")
def list_emergency_requests(
    limit: int = 20,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    verify_admin(admin_secret)

    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="limit must be between 1 and 100",
        )

    try:
        return fetch_all(
            """
            SELECT
                er.id::text AS id,
                er.caller_name,
                er.contact_number,
                er.pickup_address,
                er.emergency_type,
                er.priority,
                er.status,
                er.notes,
                er.created_at,
                er.latitude,
                er.longitude,
                er.is_demo,
                latest_assignment.driver_id::text AS accepted_driver_id,
                COALESCE(latest_assignment.accepted_driver_name, latest_driver.full_name) AS accepted_driver_name,
                COALESCE(latest_assignment.accepted_driver_phone, latest_driver.phone_number) AS accepted_driver_phone,
                latest_assignment.assigned_at AS accepted_at,
                latest_assignment.started_at,
                latest_assignment.completed_at,
                latest_assignment.status AS assignment_status,
                latest_assignment.ambulance_id::text AS assigned_ambulance_id
            FROM public.emergency_requests er
            LEFT JOIN LATERAL (
                SELECT da.*
                FROM public.dispatch_assignments da
                WHERE da.emergency_request_id = er.id
                ORDER BY da.assigned_at DESC
                LIMIT 1
            ) latest_assignment ON TRUE
            LEFT JOIN public.drivers latest_driver
                ON latest_driver.id = latest_assignment.driver_id
            WHERE er.is_demo = TRUE
            ORDER BY er.created_at DESC
            LIMIT %s
            """,
            (limit,),
        )

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load emergency requests.",
        )


@router.patch("/api/v1/admin/emergency-requests/{request_id}")
def update_emergency_request(
    request_id: UUID,
    payload: AdminEmergencyRequestUpdate,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    verify_admin(admin_secret)

    changes = payload.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=400,
            detail="No request fields were provided for update.",
        )

    required_text_fields = {
        "caller_name",
        "contact_number",
        "pickup_address",
        "emergency_type",
    }

    for field in required_text_fields:
        if field in changes:
            value = changes[field]

            if value is None or not value.strip():
                raise HTTPException(
                    status_code=422,
                    detail=f"{field} cannot be empty.",
                )

            changes[field] = value.strip()

    if "notes" in changes and changes["notes"] is not None:
        changes["notes"] = changes["notes"].strip() or None

    current = fetch_all(
        """
        SELECT latitude, longitude
        FROM public.emergency_requests
        WHERE id = %s AND is_demo = TRUE
        LIMIT 1
        """,
        (str(request_id),),
    )

    if not current:
        raise HTTPException(
            status_code=404,
            detail="Demonstration request not found.",
        )

    if "latitude" in changes or "longitude" in changes:
        latitude = changes.get("latitude", current[0]["latitude"])
        longitude = changes.get("longitude", current[0]["longitude"])

        if (latitude is None) != (longitude is None):
            raise HTTPException(
                status_code=422,
                detail="Provide both coordinates or clear both.",
            )

    allowed_fields = {
        "caller_name",
        "contact_number",
        "pickup_address",
        "emergency_type",
        "priority",
        "notes",
        "latitude",
        "longitude",
    }

    if not set(changes).issubset(allowed_fields):
        raise HTTPException(
            status_code=400,
            detail="One or more fields cannot be updated.",
        )

    assignments = ", ".join(
        f"{field} = %s" for field in changes
    )

    try:
        row = execute_returning(
            f"""
            UPDATE public.emergency_requests
            SET {assignments}
            WHERE id = %s AND is_demo = TRUE
            RETURNING
                id::text AS id,
                caller_name,
                contact_number,
                pickup_address,
                emergency_type,
                priority,
                status,
                notes,
                created_at,
                latitude,
                longitude,
                is_demo
            """,
            tuple(list(changes.values()) + [str(request_id)]),
        )

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Demonstration request not found.",
            )

        return {
            "message": "Emergency request updated successfully.",
            "request": row,
            "dispatch_triggered": False,
            "real_world_action": False,
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not update emergency request.",
        )


@router.delete("/api/v1/admin/emergency-requests/{request_id}")
def delete_emergency_request(
    request_id: UUID,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    verify_admin(admin_secret)

    try:
        row = execute_returning(
            """
            DELETE FROM public.emergency_requests
            WHERE id = %s AND is_demo = TRUE
            RETURNING
                id::text AS id,
                pickup_address,
                emergency_type,
                status
            """,
            (str(request_id),),
        )

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Demonstration request not found.",
            )

        return {
            "message": "Emergency request deleted successfully.",
            "request": row,
            "real_world_action": False,
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not delete emergency request.",
        )
