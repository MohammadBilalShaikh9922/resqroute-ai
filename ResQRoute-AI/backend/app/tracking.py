
import hashlib
import hmac
import logging
import os
import secrets
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from .db import execute_returning, fetch_all, fetch_one


router = APIRouter(tags=["Ambulance GPS Tracking"])


# --------------------------------------------------
# 1. REQUEST MODELS
# --------------------------------------------------

class GPSLocationUpdate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


# --------------------------------------------------
# 2. SECURITY HELPERS
# --------------------------------------------------

def hash_tracking_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def verify_admin_secret(provided_secret: Optional[str]):
    configured_secret = os.getenv("TRACKING_ADMIN_SECRET", "").strip()

    if not configured_secret:
        raise HTTPException(
            status_code=503,
            detail="Administrator tracking security is not configured."
        )

    if not provided_secret or not hmac.compare_digest(
        provided_secret,
        configured_secret
    ):
        raise HTTPException(
            status_code=401,
            detail="Administrator authorisation failed."
        )


def extract_driver_token(authorization: Optional[str]) -> str:
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Driver tracking token is required."
        )

    scheme, separator, token = authorization.partition(" ")

    if (
        not separator
        or scheme.lower() != "bearer"
        or not token.strip()
    ):
        raise HTTPException(
            status_code=401,
            detail="Use the Bearer token authorisation format."
        )

    return token.strip()


# --------------------------------------------------
# 3. ADMIN: GENERATE OR REGENERATE DRIVER TOKEN
# --------------------------------------------------

@router.post(
    "/api/v1/tracking/admin/ambulances/{ambulance_id}/token",
    status_code=201
)
def generate_driver_token(
    ambulance_id: UUID,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Tracking-Admin-Secret"
    )
):
    verify_admin_secret(admin_secret)

    try:
        ambulance = fetch_one("""
            SELECT id::text AS id, vehicle_code
            FROM public.ambulances
            WHERE id = %s
        """, (str(ambulance_id),))

        if not ambulance:
            raise HTTPException(
                status_code=404,
                detail="Ambulance not found."
            )

        # Generate a secure token.
        # The plain token is returned only once.
        plain_token = secrets.token_urlsafe(32)
        token_hash = hash_tracking_token(plain_token)

        execute_returning("""
            INSERT INTO public.ambulance_tracking_credentials (
                ambulance_id,
                token_hash,
                created_at,
                revoked_at,
                last_used_at
            )
            VALUES (%s, %s, NOW(), NULL, NULL)
            ON CONFLICT (ambulance_id)
            DO UPDATE SET
                token_hash = EXCLUDED.token_hash,
                created_at = NOW(),
                revoked_at = NULL,
                last_used_at = NULL
            RETURNING id::text AS id
        """, (
            str(ambulance_id),
            token_hash,
        ))

        return {
            "message": "Driver tracking token generated successfully.",
            "ambulance_id": ambulance["id"],
            "vehicle_code": ambulance["vehicle_code"],
            "tracking_token": plain_token,
            "security_notice": (
                "Copy this token now and share it securely with the "
                "assigned driver. It cannot be retrieved again."
            ),
        }

    except HTTPException:
        raise
    except Exception:
        logging.exception("Driver token generation failed.")
        raise HTTPException(
            status_code=503,
            detail="Could not generate the driver tracking token."
        )


# --------------------------------------------------
# 4. ADMIN: REVOKE DRIVER TOKEN
# --------------------------------------------------

@router.delete(
    "/api/v1/tracking/admin/ambulances/{ambulance_id}/token"
)
def revoke_driver_token(
    ambulance_id: UUID,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Tracking-Admin-Secret"
    )
):
    verify_admin_secret(admin_secret)

    try:
        row = execute_returning("""
            UPDATE public.ambulance_tracking_credentials
            SET revoked_at = NOW()
            WHERE ambulance_id = %s
              AND revoked_at IS NULL
            RETURNING ambulance_id::text AS ambulance_id
        """, (str(ambulance_id),))

        if not row:
            raise HTTPException(
                status_code=404,
                detail="No active tracking token exists for this ambulance."
            )

        return {
            "message": "Driver tracking token revoked successfully.",
            "ambulance_id": row["ambulance_id"],
            "tracking_enabled": False,
        }

    except HTTPException:
        raise
    except Exception:
        logging.exception("Driver token revocation failed.")
        raise HTTPException(
            status_code=503,
            detail="Could not revoke the driver tracking token."
        )


# --------------------------------------------------
# 5. DRIVER: SUBMIT GPS LOCATION
# --------------------------------------------------

@router.post("/api/v1/tracking/location")
def submit_driver_location(
    payload: GPSLocationUpdate,
    authorization: Optional[str] = Header(default=None)
):
    token = extract_driver_token(authorization)
    token_hash = hash_tracking_token(token)

    try:
        credential = fetch_one("""
            SELECT
                ambulance_id::text AS ambulance_id
            FROM public.ambulance_tracking_credentials
            WHERE token_hash = %s
              AND revoked_at IS NULL
        """, (token_hash,))

        if not credential:
            raise HTTPException(
                status_code=401,
                detail="Invalid or revoked driver tracking token."
            )

        location = execute_returning("""
            INSERT INTO public.ambulance_locations (
                ambulance_id,
                latitude,
                longitude,
                recorded_at
            )
            VALUES (%s, %s, %s, NOW())
            RETURNING
                id::text AS id,
                ambulance_id::text AS ambulance_id,
                latitude,
                longitude,
                recorded_at
        """, (
            credential["ambulance_id"],
            payload.latitude,
            payload.longitude,
        ))

        execute_returning("""
            UPDATE public.ambulance_tracking_credentials
            SET last_used_at = NOW()
            WHERE token_hash = %s
              AND revoked_at IS NULL
            RETURNING id::text AS id
        """, (token_hash,))

        return {
            "message": "GPS location received.",
            "location": location,
        }

    except HTTPException:
        raise
    except Exception:
        logging.exception("Driver GPS location submission failed.")
        raise HTTPException(
            status_code=503,
            detail="Could not save the GPS location."
        )


# --------------------------------------------------
# 6. DASHBOARD: GET LATEST VALID GPS LOCATIONS
# --------------------------------------------------

@router.get("/api/v1/tracking/locations")
def get_live_ambulance_locations(
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Tracking-Admin-Secret"
    )
):
    verify_admin_secret(admin_secret)

    try:
        return fetch_all("""
            SELECT DISTINCT ON (a.id)
                a.id::text AS ambulance_id,
                a.vehicle_code,
                a.vehicle_type,
                a.status,
                l.latitude,
                l.longitude,
                l.recorded_at,
                c.last_used_at
            FROM public.ambulances a
            INNER JOIN public.ambulance_tracking_credentials c
                ON c.ambulance_id = a.id
            INNER JOIN public.ambulance_locations l
                ON l.ambulance_id = a.id
            WHERE c.revoked_at IS NULL
            ORDER BY
                a.id,
                l.recorded_at DESC
        """)

    except Exception:
        logging.exception(
            "GPS tracking locations database query failed."
        )
        raise HTTPException(
            status_code=503,
            detail="Could not retrieve ambulance GPS locations."
        )


# --------------------------------------------------
# 7. ADMIN: VERIFY TRACKING DATABASE CONNECTION
# --------------------------------------------------

@router.get("/api/v1/tracking/admin/database-check")
def tracking_database_check(
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Tracking-Admin-Secret"
    )
):
    verify_admin_secret(admin_secret)

    try:
        return fetch_one("""
            SELECT
                current_database() AS database_name,
                current_schema() AS schema_name,
                current_user AS database_user,
                current_setting('search_path') AS search_path,
                to_regclass(
                    'public.ambulance_tracking_credentials'
                ) AS tracking_table
        """)
    except Exception:
        logging.exception("Tracking database diagnostic failed.")
        raise HTTPException(
            status_code=503,
            detail="Database diagnostic failed."
        )
