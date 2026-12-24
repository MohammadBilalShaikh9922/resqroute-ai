from typing import Optional

from fastapi import APIRouter, Header, HTTPException

from .auth import _verify_admin_secret
from .db import fetch_all


router = APIRouter(tags=["Admin Emergency Requests"])


@router.get("/api/v1/emergency-requests")
def list_emergency_requests(
    limit: int = 20,
    admin_secret: Optional[str] = Header(
        default=None,
        alias="X-Driver-Admin-Secret",
    ),
):
    # Require administrator authorization before returning caller details.
    _verify_admin_secret(admin_secret)

    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="limit must be between 1 and 100",
        )

    try:
        requests = fetch_all(
            """
            SELECT
                id::text AS id,
                caller_name,
                contact_number,
                pickup_address,
                emergency_type,
                priority,
                status,
                created_at,
                latitude,
                longitude,
                is_demo
            FROM public.emergency_requests
            ORDER BY created_at DESC
            LIMIT %s
            """,
            (limit,),
        )

        return requests

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not load emergency requests.",
        )
