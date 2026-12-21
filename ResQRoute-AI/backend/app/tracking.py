
import hashlib
import hmac
import logging
import os
import secrets
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field
from psycopg2.extras import RealDictCursor

from .db import execute_returning, fetch_all, fetch_one, get_connection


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
# 5. DRIVER: SUBMIT GPS LOCATION USING TRACKING TOKEN
# --------------------------------------------------

@router.post("/api/v1/tracking/location")
def submit_driver_location(
    payload: GPSLocationUpdate,
    authorization: Optional[str] = Header(default=None)
):
    """
    Accept token-based GPS only when the ambulance has an active
    assignment and its driver has reported With Vehicle.

    Presence is self-reported, not physically verified.
    """

    token = extract_driver_token(authorization)
    token_hash = hash_tracking_token(token)

    try:
        with get_connection() as connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                cursor.execute("""
                    SELECT
                        c.id AS credential_id,
                        c.ambulance_id,
                        a.vehicle_code,
                        da.id AS assignment_id,
                        vp.presence_status

                    FROM public.ambulance_tracking_credentials c

                    INNER JOIN public.ambulances a
                        ON a.id = c.ambulance_id

                    INNER JOIN public.ambulance_vehicle_presence vp
                        ON vp.ambulance_id = a.id

                    INNER JOIN public.dispatch_assignments da
                        ON da.id = vp.assignment_id
                       AND da.ambulance_id = a.id
                       AND da.driver_id = vp.driver_id

                    INNER JOIN public.emergency_requests er
                        ON er.id = da.emergency_request_id

                    WHERE c.token_hash = %s
                      AND c.revoked_at IS NULL
                      AND a.is_demo = TRUE
                      AND er.is_demo = TRUE
                      AND vp.presence_status = 'with_vehicle'
                      AND da.status IN (
                          'assigned',
                          'en_route',
                          'arrived',
                          'transporting'
                      )

                    LIMIT 1
                    FOR UPDATE OF c, a, vp
                """, (token_hash,))

                credential = cursor.fetchone()

                if not credential:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "GPS submission is not permitted. The ambulance "
                            "must have an active demonstration assignment "
                            "and its driver must confirm With Vehicle."
                        )
                    )

                ambulance_id = credential["ambulance_id"]

                cursor.execute("""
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
                    ambulance_id,
                    payload.latitude,
                    payload.longitude,
                ))

                location = dict(cursor.fetchone())

                cursor.execute("""
                    UPDATE public.ambulances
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

                ambulance = dict(cursor.fetchone())

                cursor.execute("""
                    UPDATE public.ambulance_tracking_credentials
                    SET last_used_at = NOW()
                    WHERE id = %s
                """, (credential["credential_id"],))

                return {
                    "message": (
                        "Driver-reported GPS location received while "
                        "vehicle presence is marked With Vehicle."
                    ),
                    "location": location,
                    "ambulance": ambulance,
                    "assignment_id": str(credential["assignment_id"]),
                    "vehicle_presence_status": "with_vehicle",
                    "location_source": "driver_phone_gps_self_reported",
                    "real_world_dispatch": False,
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
# 6. DASHBOARD: GET LATEST GPS LOCATIONS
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

                COALESCE(
                    vp.presence_status,
                    'unconfirmed'
                ) AS vehicle_presence_status,

                vp.last_confirmed_at
                    AS vehicle_presence_confirmed_at,

                vp.updated_at
                    AS vehicle_presence_updated_at,

                CASE
                    WHEN vp.presence_status = 'with_vehicle'
                        THEN 'driver_reported_with_vehicle'
                    WHEN vp.presence_status = 'away_from_vehicle'
                        THEN 'driver_reported_away_from_vehicle'
                    ELSE 'unconfirmed'
                END AS location_presence_context,

                'driver_phone_gps_self_reported'
                    AS location_source,

                NULL::timestamptz AS last_used_at

            FROM public.ambulances a

            INNER JOIN public.ambulance_locations l
                ON l.ambulance_id = a.id

            LEFT JOIN public.ambulance_vehicle_presence vp
                ON vp.ambulance_id = a.id

            WHERE a.is_demo = TRUE

            ORDER BY
                a.id,
                l.recorded_at DESC
        """)

    except Exception:
        logging.exception("Admin ambulance location retrieval failed.")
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
                ) AS tracking_table,
                to_regclass(
                    'public.ambulance_vehicle_presence'
                ) AS vehicle_presence_table
        """)
    except Exception:
        logging.exception("Tracking database diagnostic failed.")
        raise HTTPException(
            status_code=503,
            detail="Database diagnostic failed."
        )
