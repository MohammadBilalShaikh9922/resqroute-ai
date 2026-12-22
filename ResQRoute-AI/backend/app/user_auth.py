
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from .db import execute_returning, fetch_one


router = APIRouter(
    tags=["User Accounts and Profiles"],
)

TOKEN_LIFETIME_SECONDS = 12 * 60 * 60
PASSWORD_ITERATIONS = 310000

bearer_scheme = HTTPBearer(auto_error=False)


# --------------------------------------------------
# REQUEST MODELS
# --------------------------------------------------

class UserRegisterPayload(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)


class UserLoginPayload(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)


class UserProfileUpdate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    emergency_contact: Optional[str] = Field(default=None, max_length=30)
    home_address: Optional[str] = Field(default=None, max_length=2000)
    blood_group: Optional[str] = Field(default=None, max_length=10)
    medical_notes: Optional[str] = Field(default=None, max_length=5000)


# --------------------------------------------------
# EMAIL AND PASSWORD SECURITY
# --------------------------------------------------

def normalize_email(email: str) -> str:
    value = email.strip().lower()

    if not re.fullmatch(
        r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}",
        value,
    ):
        raise HTTPException(
            status_code=422,
            detail="Enter a valid email address.",
        )

    return value


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)

    password_hash = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PASSWORD_ITERATIONS,
    )

    return (
        f"pbkdf2_sha256${PASSWORD_ITERATIONS}$"
        f"{base64.urlsafe_b64encode(salt).decode()}$"
        f"{base64.urlsafe_b64encode(password_hash).decode()}"
    )


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algorithm, iterations, salt_value, hash_value = (
            stored_hash.split("$", 3)
        )

        if algorithm != "pbkdf2_sha256":
            return False

        salt = base64.urlsafe_b64decode(salt_value)
        expected = base64.urlsafe_b64decode(hash_value)

        actual = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt,
            int(iterations),
        )

        return hmac.compare_digest(actual, expected)

    except Exception:
        return False


# --------------------------------------------------
# SIGNED USER SESSION TOKENS
# --------------------------------------------------

def token_secret() -> bytes:
    secret = os.getenv("APP_USER_AUTH_SECRET", "").strip()

    if len(secret) < 32:
        raise HTTPException(
            status_code=503,
            detail="User authentication is not configured.",
        )

    return secret.encode("utf-8")


def encode_token(payload: dict) -> str:
    encoded = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode()
    ).decode().rstrip("=")

    signature = hmac.new(
        token_secret(),
        encoded.encode("ascii"),
        hashlib.sha256,
    ).digest()

    signature_encoded = base64.urlsafe_b64encode(
        signature
    ).decode().rstrip("=")

    return f"{encoded}.{signature_encoded}"


def create_user_token(user: dict) -> str:
    now = int(time.time())

    return encode_token({
        "sub": user["id"],
        "ver": int(user["token_version"]),
        "iat": now,
        "exp": now + TOKEN_LIFETIME_SECONDS,
    })


def read_user_token(token: str) -> dict:
    try:
        encoded, supplied_signature = token.split(".", 1)

        expected_signature = hmac.new(
            token_secret(),
            encoded.encode("ascii"),
            hashlib.sha256,
        ).digest()

        supplied = base64.urlsafe_b64decode(
            supplied_signature + "=" * (-len(supplied_signature) % 4)
        )

        if not hmac.compare_digest(expected_signature, supplied):
            raise ValueError("Invalid signature")

        payload = json.loads(
            base64.urlsafe_b64decode(
                encoded + "=" * (-len(encoded) % 4)
            )
        )

        if int(payload.get("exp", 0)) <= int(time.time()):
            raise ValueError("Expired token")

        if not payload.get("sub"):
            raise ValueError("Missing user ID")

        return payload

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid or expired. Please log in again.",
        )


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(
        bearer_scheme
    ),
) -> dict:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Please log in to access your profile.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = read_user_token(credentials.credentials)

    user = fetch_one(
        """
        SELECT
            id::text AS id,
            full_name,
            email,
            phone,
            emergency_contact,
            home_address,
            blood_group,
            medical_notes,
            token_version,
            is_active
        FROM public.app_users
        WHERE id = %s
        """,
        (payload["sub"],),
    )

    if not user or not user["is_active"]:
        raise HTTPException(
            status_code=401,
            detail="This user account is unavailable.",
        )

    if int(payload.get("ver", -1)) != int(user["token_version"]):
        raise HTTPException(
            status_code=401,
            detail="Your session has been signed out. Please log in again.",
        )

    return user


def public_user(user: dict) -> dict:
    return {
        "id": user["id"],
        "full_name": user["full_name"],
        "email": user["email"],
        "phone": user.get("phone"),
        "emergency_contact": user.get("emergency_contact"),
        "home_address": user.get("home_address"),
        "blood_group": user.get("blood_group"),
        "medical_notes": user.get("medical_notes"),
    }


# --------------------------------------------------
# REGISTER
# --------------------------------------------------

@router.post("/api/v1/user-auth/register", status_code=201)
def register_user(payload: UserRegisterPayload):
    full_name = payload.full_name.strip()
    email = normalize_email(payload.email)

    if len(full_name) < 2:
        raise HTTPException(
            status_code=422,
            detail="Enter your full name.",
        )

    password_hash = hash_password(payload.password)

    try:
        user = execute_returning(
            """
            INSERT INTO public.app_users (
                full_name,
                email,
                password_hash
            )
            VALUES (%s, %s, %s)
            RETURNING
                id::text AS id,
                full_name,
                email,
                token_version
            """,
            (full_name, email, password_hash),
        )

        if not user:
            raise HTTPException(
                status_code=503,
                detail="Could not create your account.",
            )

        token = create_user_token(user)

        return {
            "message": "Your account has been created.",
            "access_token": token,
            "token_type": "bearer",
            "expires_in": TOKEN_LIFETIME_SECONDS,
            "user": {
                "id": user["id"],
                "full_name": user["full_name"],
                "email": user["email"],
            },
        }

    except HTTPException:
        raise

    except Exception as exc:
        if "unique" in str(exc).lower() or "duplicate" in str(exc).lower():
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists.",
            )

        raise HTTPException(
            status_code=503,
            detail="Could not create your account. Please try again.",
        )


# --------------------------------------------------
# LOGIN
# --------------------------------------------------

@router.post("/api/v1/user-auth/login")
def login_user(payload: UserLoginPayload):
    email = normalize_email(payload.email)

    user = fetch_one(
        """
        SELECT
            id::text AS id,
            full_name,
            email,
            password_hash,
            token_version,
            is_active
        FROM public.app_users
        WHERE LOWER(email) = %s
        """,
        (email,),
    )

    if (
        not user
        or not user["is_active"]
        or not verify_password(payload.password, user["password_hash"])
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password.",
        )

    return {
        "message": "Login successful.",
        "access_token": create_user_token(user),
        "token_type": "bearer",
        "expires_in": TOKEN_LIFETIME_SECONDS,
        "user": {
            "id": user["id"],
            "full_name": user["full_name"],
            "email": user["email"],
        },
    }


# --------------------------------------------------
# CURRENT USER
# --------------------------------------------------

@router.get("/api/v1/user-auth/me")
def current_user(user: dict = Depends(get_current_user)):
    return {"user": public_user(user)}


# --------------------------------------------------
# GET PROFILE
# --------------------------------------------------

@router.get("/api/v1/user-profile")
def get_user_profile(user: dict = Depends(get_current_user)):
    return {
        "profile": public_user(user),
    }


# --------------------------------------------------
# UPDATE PROFILE
# --------------------------------------------------

@router.patch("/api/v1/user-profile")
def update_user_profile(
    payload: UserProfileUpdate,
    user: dict = Depends(get_current_user),
):
    full_name = payload.full_name.strip()

    if len(full_name) < 2:
        raise HTTPException(
            status_code=422,
            detail="Enter your full name.",
        )

    updated = execute_returning(
        """
        UPDATE public.app_users
        SET
            full_name = %s,
            phone = %s,
            emergency_contact = %s,
            home_address = %s,
            blood_group = %s,
            medical_notes = %s,
            updated_at = NOW()
        WHERE id = %s
        RETURNING
            id::text AS id,
            full_name,
            email,
            phone,
            emergency_contact,
            home_address,
            blood_group,
            medical_notes
        """,
        (
            full_name,
            payload.phone,
            payload.emergency_contact,
            payload.home_address,
            payload.blood_group,
            payload.medical_notes,
            user["id"],
        ),
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Profile not found.",
        )

    return {
        "message": "Profile saved to your account.",
        "profile": public_user(updated),
    }


# --------------------------------------------------
# LOGOUT
# --------------------------------------------------

@router.post("/api/v1/user-auth/logout")
def logout_user(user: dict = Depends(get_current_user)):
    execute_returning(
        """
        UPDATE public.app_users
        SET
            token_version = token_version + 1,
            updated_at = NOW()
        WHERE id = %s
        RETURNING id
        """,
        (user["id"],),
    )

    return {"message": "You have been signed out."}
