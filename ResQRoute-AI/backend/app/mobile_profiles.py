
from uuid import UUID
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .db import fetch_one, execute_returning


router = APIRouter(tags=["Mobile Guest Profiles"])


class MobileProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    emergency_contact: Optional[str] = Field(default=None, max_length=30)
    home_address: Optional[str] = Field(default=None, max_length=1000)
    blood_group: Optional[str] = Field(default=None, max_length=10)
    medical_notes: Optional[str] = Field(default=None, max_length=2000)


def profile_response(row):
    if not row:
        raise HTTPException(
            status_code=500,
            detail="Could not load the mobile profile."
        )

    return {
        "profile_id": str(row["profile_id"]),
        "full_name": row["full_name"] or "",
        "phone": row["phone"] or "",
        "emergency_contact": row["emergency_contact"] or "",
        "home_address": row["home_address"] or "",
        "blood_group": row["blood_group"] or "",
        "medical_notes": row["medical_notes"] or "",
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


@router.get("/api/v1/mobile-profile/{profile_id}")
def get_mobile_profile(profile_id: UUID):
    try:
        execute_returning(
            """
            INSERT INTO public.mobile_guest_profiles (profile_id)
            VALUES (%s)
            ON CONFLICT (profile_id) DO NOTHING
            RETURNING profile_id
            """,
            (str(profile_id),)
        )

        row = fetch_one(
            """
            SELECT
                profile_id,
                full_name,
                phone,
                emergency_contact,
                home_address,
                blood_group,
                medical_notes,
                created_at,
                updated_at
            FROM public.mobile_guest_profiles
            WHERE profile_id = %s
            """,
            (str(profile_id),)
        )

        return profile_response(row)

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load the mobile profile."
        )


@router.patch("/api/v1/mobile-profile/{profile_id}")
def update_mobile_profile(
    profile_id: UUID,
    payload: MobileProfileUpdate,
):
    changes = payload.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=400,
            detail="No profile fields were provided."
        )

    if "full_name" in changes and changes["full_name"] is not None:
        changes["full_name"] = changes["full_name"].strip()

    for field in (
        "phone",
        "emergency_contact",
        "home_address",
        "blood_group",
        "medical_notes",
    ):
        if field in changes and changes[field] is not None:
            changes[field] = changes[field].strip() or None

    allowed_fields = {
        "full_name",
        "phone",
        "emergency_contact",
        "home_address",
        "blood_group",
        "medical_notes",
    }

    if not set(changes).issubset(allowed_fields):
        raise HTTPException(
            status_code=400,
            detail="One or more profile fields are not editable."
        )

    assignments = ", ".join(
        f"{field} = %s" for field in changes
    )
    values = list(changes.values())

    try:
        row = execute_returning(
            f"""
            INSERT INTO public.mobile_guest_profiles (
                profile_id,
                {", ".join(changes.keys())}
            )
            VALUES (
                %s,
                {", ".join(["%s"] * len(changes))}
            )
            ON CONFLICT (profile_id)
            DO UPDATE SET
                {assignments},
                updated_at = NOW()
            RETURNING
                profile_id,
                full_name,
                phone,
                emergency_contact,
                home_address,
                blood_group,
                medical_notes,
                created_at,
                updated_at
            """,
            tuple([str(profile_id)] + values + values)
        )

        return {
            "message": "Profile saved successfully.",
            "profile": profile_response(row),
        }

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not save the mobile profile."
        )
