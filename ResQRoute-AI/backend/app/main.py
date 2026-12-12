import os
from datetime import datetime
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict
from psycopg2 import Error as PsycopgError

from .db import fetch_all, fetch_one, execute_returning

app = FastAPI(
    title="ResQRoute AI API",
    description="Phase 1 prototype API for ambulance coordination in Pune.",
    version="1.0.0",
)

origins_raw = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
origins = [item.strip() for item in origins_raw.split(",") if item.strip()]
if origins == ["*"]:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )


class EmergencyRequestCreate(BaseModel):
    caller_name: str = Field(min_length=2, max_length=100)
    contact_number: str = Field(min_length=7, max_length=20)
    pickup_address: str = Field(min_length=5, max_length=300)
    emergency_type: str = Field(min_length=3, max_length=80)
    priority: str = Field(default="high", pattern="^(critical|high|medium|low)$")
    notes: Optional[str] = Field(default=None, max_length=500)


class EmergencyRequestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    caller_name: str
    contact_number: str
    pickup_address: str
    emergency_type: str
    priority: str
    status: str
    created_at: datetime


@app.get("/")
def root():
    return {"name": "ResQRoute AI API", "status": "running", "version": "1.0.0"}


@app.get("/health")
def health():
    try:
        row = fetch_one("SELECT NOW() AS database_time")
        return {
            "status": "ok",
            "database": "connected",
            "database_time": row["database_time"].isoformat() if row else None,
        }
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Database connection failed: {str(exc)}")


@app.get("/api/v1/overview")
def overview():
    try:
        row = fetch_one("""
            SELECT
              (SELECT COUNT(*) FROM ambulances) AS total_ambulances,
              (SELECT COUNT(*) FROM ambulances WHERE status = 'available') AS available_ambulances,
              (SELECT COUNT(*) FROM hospitals WHERE is_active = TRUE) AS active_hospitals,
              (SELECT COUNT(*) FROM emergency_requests WHERE status IN ('pending','assigned','en_route')) AS active_requests
        """)
        return {
            "city": "Pune",
            "metrics": row,
            "generated_at": datetime.utcnow().isoformat() + "Z",
            "mode": "prototype",
        }
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Could not load dashboard: {str(exc)}")


@app.get("/api/v1/ambulances")
def list_ambulances():
    try:
        return fetch_all("""
            SELECT id, vehicle_code, operator_name, status, vehicle_type, last_known_address
            FROM ambulances ORDER BY vehicle_code
        """)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Could not load ambulances: {str(exc)}")


@app.get("/api/v1/hospitals")
def list_hospitals():
    try:
        return fetch_all("""
            SELECT id, name, address, phone, emergency_capacity, is_active
            FROM hospitals WHERE is_active = TRUE ORDER BY name
        """)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Could not load hospitals: {str(exc)}")


@app.get("/api/v1/emergency-requests")
def list_emergency_requests(limit: int = 20):
    if limit < 1 or limit > 100:
        raise HTTPException(status_code=400, detail="limit must be between 1 and 100")
    try:
        return fetch_all("""
            SELECT id::text, caller_name, contact_number, pickup_address,
                   emergency_type, priority, status, created_at
            FROM emergency_requests
            ORDER BY created_at DESC
            LIMIT %s
        """, (limit,))
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Could not load requests: {str(exc)}")


@app.post("/api/v1/emergency-requests", status_code=201)
def create_emergency_request(payload: EmergencyRequestCreate):
    try:
        row = execute_returning("""
            INSERT INTO emergency_requests
              (caller_name, contact_number, pickup_address, emergency_type, priority, notes, status)
            VALUES (%s, %s, %s, %s, %s, %s, 'pending')
            RETURNING id::text, caller_name, contact_number, pickup_address,
                      emergency_type, priority, status, created_at
        """, (
            payload.caller_name.strip(),
            payload.contact_number.strip(),
            payload.pickup_address.strip(),
            payload.emergency_type.strip(),
            payload.priority,
            payload.notes.strip() if payload.notes else None,
        ))
        return row
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Could not create request: {str(exc)}")
