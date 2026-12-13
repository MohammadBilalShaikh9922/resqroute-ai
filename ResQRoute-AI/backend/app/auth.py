
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from typing import Optional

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
                password_hash,
                is_active
            )
            VALUES (%s, NULL, %s, NULL, TRUE)
            RETURNING
                id::text AS id,
                username,
                full_name,
                is_active,
                created_at
            """,
            (
                username,
                full_name,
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
