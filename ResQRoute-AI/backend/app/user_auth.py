
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
import urllib.error
import urllib.request
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from .db import execute_returning, fetch_all, fetch_one


router = APIRouter(tags=["User Accounts and Profiles"])

TOKEN_LIFETIME_SECONDS = 12 * 60 * 60
PASSWORD_ITERATIONS = 310000
OTP_LIFETIME_SECONDS = 5 * 60
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_SECONDS = 60
OTP_MAX_REQUESTS_PER_HOUR = 5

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


class PhoneOtpRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=20)
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)


class PhoneOtpVerify(BaseModel):
    phone: str = Field(min_length=10, max_length=20)
    otp: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)


class UserProfileUpdate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    emergency_contact: Optional[str] = Field(default=None, max_length=30)
    home_address: Optional[str] = Field(default=None, max_length=2000)
    blood_group: Optional[str] = Field(default=None, max_length=10)
    medical_notes: Optional[str] = Field(default=None, max_length=5000)


# --------------------------------------------------
# PHONE NORMALIZATION
# --------------------------------------------------

def normalize_phone(phone: str) -> str:
    digits = re.sub(r"\D", "", phone or "")

    if len(digits) == 10:
        digits = "91" + digits
    elif len(digits) == 12 and digits.startswith("91"):
        pass
    else:
        raise HTTPException(
            status_code=422,
            detail="Enter a valid 10-digit Indian mobile number.",
        )

    if not digits[2:].startswith(tuple("6789")):
        raise HTTPException(
            status_code=422,
            detail="Enter a valid Indian mobile number.",
        )

    return "+" + digits


def phone_digits(phone: str) -> str:
    return re.sub(r"\D", "", phone)


# --------------------------------------------------
# EMAIL AND PASSWORD SECURITY
# Kept for existing desktop website accounts.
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
# USER SESSION TOKENS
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
        "email": user.get("email"),
        "phone": user.get("phone"),
        "emergency_contact": user.get("emergency_contact"),
        "home_address": user.get("home_address"),
        "blood_group": user.get("blood_group"),
        "medical_notes": user.get("medical_notes"),
    }


# --------------------------------------------------
# BREVO SMS
# --------------------------------------------------

def otp_hash(phone: str, otp: str) -> str:
    message = f"{phone}:{otp}".encode("utf-8")

    return hmac.new(
        token_secret(),
        message,
        hashlib.sha256,
    ).hexdigest()


def send_brevo_sms(phone: str, otp: str) -> None:
    api_key = os.getenv("BREVO_API_KEY", "").strip()
    sender = os.getenv("BREVO_SMS_SENDER", "").strip()

    if not api_key or not sender:
        raise HTTPException(
            status_code=503,
            detail="SMS service is not configured yet.",
        )

    recipient = phone_digits(phone)

    body = {
        "sender": sender,
        "recipient": recipient,
        "content": (
            f"Your ResQRoute AI verification code is {otp}. "
            "It expires in 5 minutes. Do not share this code."
        ),
        "type": "transactional",
    }

    request = urllib.request.Request(
        "https://api.brevo.com/v3/transactionalSMS/send",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            if response.status not in (200, 201, 202):
                raise HTTPException(
                    status_code=502,
                    detail="The SMS provider did not accept the message.",
                )

    except urllib.error.HTTPError as exc:
        # Do not expose provider credentials or response details.
        raise HTTPException(
            status_code=502,
            detail=(
                "SMS delivery could not be started. "
                "Check your Brevo SMS configuration and sender approval."
            ),
        ) from exc

    except urllib.error.URLError as exc:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to the SMS provider. Please try again.",
        ) from exc


# --------------------------------------------------
# REQUEST PHONE OTP
# --------------------------------------------------

@router.post("/api/v1/user-auth/phone/request-otp")
def request_phone_otp(payload: PhoneOtpRequest):
    phone = normalize_phone(payload.phone)
    otp = f"{secrets.randbelow(1000000):06d}"
    hashed = otp_hash(phone, otp)

    try:
        challenge = execute_returning(
            """
            INSERT INTO public.user_phone_otps (
                phone,
                otp_hash,
                expires_at,
                attempts,
                last_sent_at,
                request_count,
                request_window_started_at
            )
            VALUES (
                %s,
                %s,
                NOW() + INTERVAL '5 minutes',
                0,
                NOW(),
                1,
                NOW()
            )
            ON CONFLICT (phone)
            DO UPDATE SET
                otp_hash = EXCLUDED.otp_hash,
                expires_at = EXCLUDED.expires_at,
                attempts = 0,
                last_sent_at = NOW(),
                request_count = CASE
                    WHEN public.user_phone_otps.request_window_started_at
                         < NOW() - INTERVAL '1 hour'
                    THEN 1
                    ELSE public.user_phone_otps.request_count + 1
                END,
                request_window_started_at = CASE
                    WHEN public.user_phone_otps.request_window_started_at
                         < NOW() - INTERVAL '1 hour'
                    THEN NOW()
                    ELSE public.user_phone_otps.request_window_started_at
                END
            WHERE
                public.user_phone_otps.last_sent_at
                    <= NOW() - INTERVAL '60 seconds'
                AND (
                    public.user_phone_otps.request_window_started_at
                        < NOW() - INTERVAL '1 hour'
                    OR public.user_phone_otps.request_count < 5
                )
            RETURNING phone
            """,
            (phone, hashed),
        )

        if not challenge:
            raise HTTPException(
                status_code=429,
                detail=(
                    "Please wait before requesting another code. "
                    "The maximum is 5 codes per hour."
                ),
            )

        send_brevo_sms(phone, otp)

        return {
            "message": "Verification code sent if SMS delivery is available.",
            "phone": phone,
            "expires_in": OTP_LIFETIME_SECONDS,
            "resend_after": OTP_RESEND_SECONDS,
        }

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Could not request a verification code. Please try again.",
        ) from exc


# --------------------------------------------------
# VERIFY PHONE OTP AND SIGN IN / REGISTER
# --------------------------------------------------

@router.post("/api/v1/user-auth/phone/verify-otp")
def verify_phone_otp(payload: PhoneOtpVerify):
    phone = normalize_phone(payload.phone)

    challenge = fetch_one(
        """
        SELECT otp_hash, expires_at, attempts
        FROM public.user_phone_otps
        WHERE phone = %s
        """,
        (phone,),
    )

    if (
        not challenge
        or challenge["expires_at"] is None
        or challenge["attempts"] >= OTP_MAX_ATTEMPTS
    ):
        raise HTTPException(
            status_code=400,
            detail="The verification code is invalid or expired. Request a new code.",
        )

    expected_hash = challenge["otp_hash"]
    supplied_hash = otp_hash(phone, payload.otp)

    if not hmac.compare_digest(expected_hash, supplied_hash):
        execute_returning(
            """
            UPDATE public.user_phone_otps
            SET attempts = attempts + 1
            WHERE phone = %s
            RETURNING phone
            """,
            (phone,),
        )

        raise HTTPException(
            status_code=400,
            detail="Incorrect verification code.",
        )

    # Check both the normalized format and legacy 10-digit formats.
    # This helps existing users retain accounts that stored their
    # phone number without the +91 country prefix.
    matching_users = fetch_all(
        """
        SELECT
            id::text AS id,
            full_name,
            email,
            phone,
            token_version,
            is_active
        FROM public.app_users
        WHERE RIGHT(
            REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g'),
            10
        ) = %s
        ORDER BY created_at ASC
        LIMIT 2
        """,
        (phone_digits(phone)[-10:],),
    )

    if len(matching_users) > 1:
        raise HTTPException(
            status_code=409,
            detail=(
                "More than one account uses this mobile number. "
                "Please contact support to resolve the duplicate accounts."
            ),
        )

    if matching_users:
        user = matching_users[0]

        if not user["is_active"]:
            raise HTTPException(
                status_code=403,
                detail="This account is currently unavailable.",
            )

        try:
            user = execute_returning(
                """
                UPDATE public.app_users
                SET
                    phone = %s,
                    phone_verified = TRUE,
                    updated_at = NOW()
                WHERE id = %s
                RETURNING
                    id::text AS id,
                    full_name,
                    email,
                    phone,
                    token_version,
                    is_active
                """,
                (phone, user["id"]),
            )
        except Exception as exc:
            raise HTTPException(
                status_code=409,
                detail="This phone number is already linked to another account.",
            ) from exc

    else:
        full_name = (payload.full_name or "").strip()

        if len(full_name) < 2:
            raise HTTPException(
                status_code=422,
                detail="Enter your full name to create a new account.",
            )

        try:
            user = execute_returning(
                """
                INSERT INTO public.app_users (
                    full_name,
                    phone,
                    phone_verified
                )
                VALUES (%s, %s, TRUE)
                RETURNING
                    id::text AS id,
                    full_name,
                    email,
                    phone,
                    token_version,
                    is_active
                """,
                (full_name, phone),
            )
        except Exception as exc:
            raise HTTPException(
                status_code=409,
                detail="Could not create this account. Please try again.",
            ) from exc

    # Consume the OTP after successful verification.
    execute_returning(
        """
        DELETE FROM public.user_phone_otps
        WHERE phone = %s
        RETURNING phone
        """,
        (phone,),
    )

    return {
        "message": "Phone number verified. Login successful.",
        "access_token": create_user_token(user),
        "token_type": "bearer",
        "expires_in": TOKEN_LIFETIME_SECONDS,
        "user": public_user(user),
    }


# --------------------------------------------------
# REGISTER
# Kept for existing desktop website accounts.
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

        return {
            "message": "Your account has been created.",
            "access_token": create_user_token(user),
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
            ) from exc

        raise HTTPException(
            status_code=503,
            detail="Could not create your account. Please try again.",
        ) from exc


# --------------------------------------------------
# LOGIN
# Kept for existing desktop website accounts.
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
        or not user["password_hash"]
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
    return {"profile": public_user(user)}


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

    try:
        updated = execute_returning(
            """
            UPDATE public.app_users
            SET
                full_name = %s,
                phone = %s,
                phone_verified = CASE
                    WHEN phone IS DISTINCT FROM %s THEN FALSE
                    ELSE phone_verified
                END,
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
                payload.phone,
                payload.emergency_contact,
                payload.home_address,
                payload.blood_group,
                payload.medical_notes,
                user["id"],
            ),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=409,
            detail="Could not save this profile. Check whether the phone number is already in use.",
        ) from exc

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
