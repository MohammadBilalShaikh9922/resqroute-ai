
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
from pydantic import BaseModel, Field

from .db import execute_returning, fetch_one


router = APIRouter(
    prefix="/api/v1/driver-auth",
    tags=["Driver Authentication"],
)

TOKEN_LIFETIME_SECONDS = 12 * 60 * 60
PBKDF2_ITERATIONS = 310_000


class DriverLoginPayload(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=200)


class DriverCreatePayload(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=10, max_length=200)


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


def _hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)

    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )

    return (
        f"pbkdf2_sha256${PBKDF2_ITERATIONS}"
        f"${_b64encode(salt)}"
        f"${_b64encode(derived)}"
    )


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        algorithm, iterations, salt_text, digest_text = (
            stored_hash.split("$", 3)
        )

        if algorithm != "pbkdf2_sha256":
            return False

        actual = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            _b64decode(salt_text),
            int(iterations),
        )

        return hmac.compare_digest(
            actual,
            _b64decode(digest_text),
        )

    except (ValueError, TypeError):
        return False


def _create_token(
    driver_id: str,
    email: str,
    token_version: int,
) -> str:
    now = int(time.time())

    payload = {
        "sub": driver_id,
        "email": email,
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
    authorization: Optional[str] = Header(default=None),
) -> dict:
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Driver login is required.",
        )

    scheme, separator, token = authorization.partition(" ")

    if (
        not separator
        or scheme.lower() != "bearer"
        or not token.strip()
    ):
        raise HTTPException(
            status_code=401,
            detail="A valid Bearer token is required.",
        )

    payload = _read_token(token.strip())

    driver = fetch_one(
        """
        SELECT
            id::text AS id,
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
            detail=(
                "Driver account administration is not configured."
            ),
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
    email = payload.email.strip().lower()

    if not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+",
        email,
    ):
        raise HTTPException(
            status_code=422,
            detail="Enter a valid email address.",
        )

    driver = fetch_one(
        """
        SELECT
            id::text AS id,
            email,
            full_name,
            password_hash,
            is_active,
            token_version
        FROM public.drivers
        WHERE email = %s
        """,
        (email,),
    )

    # Use the same error for unknown email and incorrect password.
    if (
        not driver
        or not _verify_password(
            payload.password,
            driver["password_hash"],
        )
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password.",
        )

    if not driver["is_active"]:
        raise HTTPException(
            status_code=403,
            detail="This driver account has been disabled.",
        )

    token = _create_token(
        driver["id"],
        driver["email"],
        int(driver["token_version"]),
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": TOKEN_LIFETIME_SECONDS,
        "driver": {
            "id": driver["id"],
            "email": driver["email"],
            "full_name": driver["full_name"],
        },
    }


@router.get("/me")
def current_driver(
    driver: dict = Depends(get_current_driver),
):
    return {
        "driver": {
            "id": driver["id"],
            "email": driver["email"],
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

    email = payload.email.strip().lower()

    if not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+",
        email,
    ):
        raise HTTPException(
            status_code=422,
            detail="Enter a valid email address.",
        )

    password_hash = _hash_password(payload.password)

    try:
        created = execute_returning(
            """
            INSERT INTO public.drivers (
                email,
                full_name,
                password_hash,
                is_active
            )
            VALUES (%s, %s, %s, TRUE)
            RETURNING
                id::text AS id,
                email,
                full_name,
                is_active,
                created_at
            """,
            (
                email,
                payload.full_name.strip(),
                password_hash,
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
                detail=(
                    "A driver account with this email "
                    "already exists."
                ),
            )

        raise HTTPException(
            status_code=503,
            detail="Could not create the driver account.",
        )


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
            updated_at = NOW()
        WHERE id = %s
        RETURNING
            id::text AS id,
            email,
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
