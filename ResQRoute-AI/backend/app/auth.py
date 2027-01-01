import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from .db import execute_returning, fetch_all, fetch_one


router = APIRouter(
    prefix="/api/v1/driver-auth",
    tags=["Driver Authentication"],
)

TOKEN_LIFETIME_SECONDS = 12 * 60 * 60

# Enables the Bearer Authorize button in Swagger.
bearer_scheme = HTTPBearer(auto_error=False)


class DriverLoginPayload(BaseModel):
    username: str = Field(min_length=3, max_length=50)


class DriverCreatePayload(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    full_name: str = Field(min_length=2, max_length=120)
    phone_number: str = Field(min_length=7, max_length=20)


def _normalize_username(username: str) -> str:
    username = username.strip().lower()

    if not re.fullmatch(r"[a-z0-9._-]{3,50}", username):
        raise HTTPException(
            status_code=422,
            detail=(
                "Username must contain 3-50 characters: "
                "letters, numbers, dots, underscores or hyphens."
            ),
        )

    return username


def _b64encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).decode("ascii").rstrip("=")


def _b64decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(
        value + "=" * (-len(value) % 4)
    )


def _token_secret() -> bytes:
    secret = os.getenv("DRIVER_AUTH_SECRET", "").strip()

    if len(secret) < 32:
        raise HTTPException(
            status_code=503,
            detail="Driver authentication is not configured correctly.",
        )

    return secret.encode("utf-8")


def _create_token(
    driver_id: str,
    username: str,
    token_version: int,
) -> str:
    now = int(time.time())

    payload = {
        "sub": driver_id,
        "username": username,
        "ver": token_version,
        "iat": now,
        "exp": now + TOKEN_LIFETIME_SECONDS,
    }

    encoded = _b64encode(
        json.dumps(
            payload,
            separators=(",", ":"),
        ).encode()
    )

    signature = hmac.new(
        _token_secret(),
        encoded.encode("ascii"),
        hashlib.sha256,
    ).digest()

    return f"{encoded}.{_b64encode(signature)}"


def _read_token(token: str) -> dict:
    try:
        encoded, supplied_signature = token.split(".", 1)

        expected_signature = hmac.new(
            _token_secret(),
            encoded.encode("ascii"),
            hashlib.sha256,
        ).digest()

        if not hmac.compare_digest(
            expected_signature,
            _b64decode(supplied_signature),
        ):
            raise ValueError("Invalid signature")

        payload = json.loads(_b64decode(encoded))

        if int(payload.get("exp", 0)) <= int(time.time()):
            raise ValueError("Expired token")

        if not payload.get("sub"):
            raise ValueError("Missing subject")

        return payload

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=401,
            detail=(
                "Your driver session is invalid or has expired. "
                "Please log in again."
            ),
        )


def get_current_driver(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(
        bearer_scheme
    ),
) -> dict:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Driver login is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = _read_token(credentials.credentials)

    driver = fetch_one(
        """
        SELECT
            id::text AS id,
            username,
            email,
            full_name,
            is_active,
            token_version
        FROM public.drivers
        WHERE id = %s
        """,
        (payload["sub"],),
    )

    if not driver or not driver["is_active"]:
        raise HTTPException(
            status_code=401,
            detail="This driver account is inactive or unavailable.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if int(payload.get("ver", -1)) != int(
        driver["token_version"]
    ):
        raise HTTPException(
            status_code=401,
            detail=(
                "This driver session has been signed out. "
                "Please log in again."
            ),
            headers={"WWW-Authenticate": "Bearer"},
        )

    return driver


def _verify_admin_secret(
    provided_secret: Optional[str],
) -> None:
    configured = os.getenv(
        "DRIVER_ADMIN_SECRET",
        "",
    ).strip()

    if len(configured) < 32:
        raise HTTPException(
            status_code=503,
            detail="Driver account administration is not configured.",
        )

    if (
        not provided_secret
        or not secrets.compare_digest(
            provided_secret,
            configured,
        )
    ):
        raise HTTPException(
            status_code=401,
            detail="Driver administrator authorization failed.",
        )


# --------------------------------------------------
# 1. DRIVER LOGIN
# --------------------------------------------------

@router.post("/login")
def driver_login(payload: DriverLoginPayload):
    username = _normalize_username(payload.username)

    driver = fetch_one(
        """
        SELECT
            id::text AS id,
            username,
            full_name,
            is_active,
            token_version
        FROM public.drivers
        WHERE LOWER(username) = %s
        """,
        (username,),
    )

    if not driver:
        raise HTTPException(
            status_code=401,
            detail="Username not found or not authorized.",
        )

    if not driver["is_active"]:
        raise HTTPException(
            status_code=403,
            detail="This driver account has been disabled.",
        )

    token = _create_token(
        driver["id"],
        driver["username"],
        int(driver["token_version"]),
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": TOKEN_LIFETIME_SECONDS,
        "mode": "demo_username_only",
        "driver": {
            "id": driver["id"],
            "username": driver["username"],
            "full_name": driver["full_name"],
        },
        "security_notice": (
            "Username-only access is for prototype demonstrations "
            "and is not secure real-world driver authentication."
        ),
    }


# --------------------------------------------------
# 2. CURRENT DRIVER
# --------------------------------------------------

@router.get("/me")
def current_driver(
    driver: dict = Depends(get_current_driver),
):
    return {
        "driver": {
            "id": driver["id"],
            "username": driver["username"],
            "full_name": driver["full_name"],
        }
    }


# --------------------------------------------------
# 3. DRIVER LOGOUT
# --------------------------------------------------

@router.post("/logout")
def driver_logout(
    driver: dict = Depends(get_current_driver),
):
    execute_returning(
        """
        UPDATE public.drivers
        SET
            token_version = token_version + 1,
            updated_at = NOW()
        WHERE id = %s
        RETURNING id
        """,
        (driver["id"],),
    )

    return {
        "message": "Driver session signed out."
    }


# --------------------------------------------------
# 4. ADMIN: CREATE DRIVER
# --------------------------------------------------

@router.post("/admin/drivers", status_code=201)
def create_driver_account(
    payload: DriverCreatePayload,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    _verify_admin_secret(admin_secret)

    username = _normalize_username(payload.username)
    full_name = payload.full_name.strip()
    phone_number = payload.phone_number.strip()

    if len(full_name) < 2:
        raise HTTPException(
            status_code=422,
            detail="Enter a valid driver name.",
        )

    try:
        created = execute_returning(
            """
            INSERT INTO public.drivers (
                username,
                email,
                full_name,
                phone_number,
                password_hash,
                is_active
            )
            VALUES (%s, NULL, %s, %s, NULL, TRUE)
            RETURNING
                id::text AS id,
                username,
                full_name,
                phone_number,
                is_active,
                created_at
            """,
            (
                username,
                full_name,
                phone_number,
            ),
        )

        return {
            "message": "Driver account created.",
            "driver": created,
        }

    except Exception as exc:
        if (
            "unique" in str(exc).lower()
            or "duplicate" in str(exc).lower()
        ):
            raise HTTPException(
                status_code=409,
                detail="A driver with this username already exists.",
            )

        raise HTTPException(
            status_code=503,
            detail="Could not create the driver account.",
        )


# --------------------------------------------------
# 5. ADMIN: LIST DRIVERS
# --------------------------------------------------

@router.get("/admin/drivers")
def list_driver_accounts(
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    _verify_admin_secret(admin_secret)

    drivers = fetch_all(
        """
        SELECT
            id::text AS id,
            username,
            full_name,
            phone_number,
            is_active,
            created_at,
            updated_at
        FROM public.drivers
        ORDER BY created_at DESC
        """
    )

    return {
        "total": len(drivers),
        "drivers": drivers,
    }


# --------------------------------------------------
# 6. ADMIN: DISABLE DRIVER
# --------------------------------------------------

@router.patch("/admin/drivers/{driver_id}/disable")
def disable_driver_account(
    driver_id: str,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    _verify_admin_secret(admin_secret)

    updated = execute_returning(
        """
        UPDATE public.drivers
        SET
            is_active = FALSE,
            token_version = token_version + 1,
            updated_at = NOW()
        WHERE id = %s
        RETURNING
            id::text AS id,
            username,
            full_name,
            is_active
        """,
        (driver_id,),
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Driver account not found.",
        )

    return {
        "message": "Driver account disabled.",
        "driver": updated,
    }


# --------------------------------------------------
# 6A. ADMIN: UPDATE DRIVER PHONE
# --------------------------------------------------

class DriverPhoneUpdatePayload(BaseModel):
    phone_number: str = Field(min_length=7, max_length=20)


@router.patch("/admin/drivers/{driver_id}/phone")
def update_driver_phone(
    driver_id: UUID,
    payload: DriverPhoneUpdatePayload,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    _verify_admin_secret(admin_secret)
    updated = execute_returning(
        """
        UPDATE public.drivers
        SET phone_number = %s, updated_at = NOW()
        WHERE id = %s
        RETURNING
            id::text AS id,
            username,
            full_name,
            phone_number,
            is_active
        """,
        (payload.phone_number.strip(), str(driver_id)),
    )
    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Driver account not found.",
        )
    return {
        "message": "Driver phone number updated.",
        "driver": updated,
    }


# --------------------------------------------------
# 7. ADMIN: REGISTER / REGENERATE AMBULANCE QR
# --------------------------------------------------

@router.post("/admin/ambulances/{ambulance_id}/qr", status_code=201)

def register_ambulance_qr(
    ambulance_id: UUID,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    """
    Generate a unique QR token for a demonstration ambulance.

    Only the SHA-256 hash is stored in the database.
    The raw token is returned once for QR image generation.

    Calling this endpoint again replaces the previous token.
    """

    _verify_admin_secret(admin_secret)

    ambulance = fetch_one(
        """
        SELECT
            id::text AS ambulance_id,
            vehicle_code,
            is_demo,
            status
        FROM public.ambulances
        WHERE id = %s
        """,
        (str(ambulance_id),),
    )

    if not ambulance:
        raise HTTPException(
            status_code=404,
            detail="Ambulance not found.",
        )

    if not ambulance["is_demo"]:
        raise HTTPException(
            status_code=403,
            detail="QR registration is restricted to demo ambulances.",
        )

    if ambulance["status"] == "maintenance":
        raise HTTPException(
            status_code=409,
            detail="This ambulance is under maintenance.",
        )

    # Generate a cryptographically random QR token.
    qr_token = secrets.token_urlsafe(32)

    # Store only the SHA-256 hash.
    qr_token_hash = hashlib.sha256(
        qr_token.encode("utf-8")
    ).hexdigest()

    try:
        registered = execute_returning(
            """
            INSERT INTO public.ambulance_presence_qr (
                ambulance_id,
                qr_token_hash,
                is_active,
                created_at,
                updated_at
            )
            VALUES (%s, %s, TRUE, NOW(), NOW())

            ON CONFLICT (ambulance_id)
            DO UPDATE SET
                qr_token_hash = EXCLUDED.qr_token_hash,
                is_active = TRUE,
                updated_at = NOW()

            RETURNING
                ambulance_id::text AS ambulance_id,
                is_active,
                created_at,
                updated_at
            """,
            (
                str(ambulance_id),
                qr_token_hash,
            ),
        )

        if not registered:
            raise HTTPException(
                status_code=503,
                detail="Could not register the ambulance QR code.",
            )

        return {
            "success": True,
            "message": (
                "Ambulance QR token generated. "
                "The previous token, if any, is no longer valid."
            ),
            "ambulance": {
                "ambulance_id": ambulance["ambulance_id"],
                "vehicle_code": ambulance["vehicle_code"],
            },
            "qr_token": qr_token,
            "qr_payload": qr_token,
            "qr_registration": registered,
            "security_notice": (
                "The raw QR token is returned only during generation. "
                "Store or print the QR code securely. "
                "Generating another QR code invalidates the previous one."
            ),
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not register the ambulance QR code.",
        )


# --------------------------------------------------
# 8. ADMIN: REVOKE AMBULANCE QR
# --------------------------------------------------

@router.patch("/admin/ambulances/{ambulance_id}/qr/revoke")
def revoke_ambulance_qr(
    ambulance_id: UUID,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    """Deactivate an ambulance QR token."""

    _verify_admin_secret(admin_secret)

    try:
        revoked = execute_returning(
            """
            UPDATE public.ambulance_presence_qr
            SET
                is_active = FALSE,
                updated_at = NOW()
            WHERE ambulance_id = %s
              AND is_active = TRUE
            RETURNING
                ambulance_id::text AS ambulance_id,
                is_active,
                updated_at
            """,
            (str(ambulance_id),),
        )

        if not revoked:
            raise HTTPException(
                status_code=404,
                detail="No active QR registration was found for this ambulance.",
            )

        return {
            "success": True,
            "message": "Ambulance QR registration has been revoked.",
            "qr_registration": revoked,
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not revoke the ambulance QR registration.",
        )
