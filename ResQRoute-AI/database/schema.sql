-- ResQRoute AI Phase 1 schema for Neon PostgreSQL.
-- Run once in a new/empty Neon database using Neon SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS ambulances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_code VARCHAR(30) NOT NULL UNIQUE,
    operator_name VARCHAR(120) NOT NULL,
    vehicle_type VARCHAR(60) NOT NULL DEFAULT 'BLS',
    status VARCHAR(20) NOT NULL DEFAULT 'available'
        CHECK (status IN ('available','busy','offline','maintenance')),
    last_known_address VARCHAR(300),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    is_demo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hospitals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(160) NOT NULL,
    address VARCHAR(300) NOT NULL,
    phone VARCHAR(30),
    emergency_capacity INTEGER NOT NULL DEFAULT 0 CHECK (emergency_capacity >= 0),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_demo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS emergency_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    caller_name VARCHAR(100) NOT NULL,
    contact_number VARCHAR(20) NOT NULL,
    pickup_address VARCHAR(300) NOT NULL,
    emergency_type VARCHAR(80) NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'high'
        CHECK (priority IN ('critical','high','medium','low')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','assigned','en_route','completed','cancelled')),
    notes VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ambulance_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ambulance_id UUID NOT NULL REFERENCES ambulances(id) ON DELETE CASCADE,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dispatch_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    emergency_request_id UUID NOT NULL REFERENCES emergency_requests(id) ON DELETE CASCADE,
    ambulance_id UUID NOT NULL REFERENCES ambulances(id),
    hospital_id UUID REFERENCES hospitals(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status VARCHAR(20) NOT NULL DEFAULT 'assigned'
        CHECK (status IN ('assigned','en_route','arrived','completed','cancelled')),
    estimated_arrival_minutes INTEGER CHECK (estimated_arrival_minutes IS NULL OR estimated_arrival_minutes >= 0)
);

CREATE TABLE IF NOT EXISTS route_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    emergency_request_id UUID REFERENCES emergency_requests(id) ON DELETE SET NULL,
    ambulance_id UUID REFERENCES ambulances(id) ON DELETE SET NULL,
    origin_text VARCHAR(300) NOT NULL,
    destination_text VARCHAR(300) NOT NULL,
    distance_km DOUBLE PRECISION CHECK (distance_km IS NULL OR distance_km >= 0),
    estimated_duration_minutes INTEGER CHECK (estimated_duration_minutes IS NULL OR estimated_duration_minutes >= 0),
    algorithm_name VARCHAR(80),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ambulances_status ON ambulances(status);
CREATE INDEX IF NOT EXISTS idx_hospitals_active ON hospitals(is_active);
CREATE INDEX IF NOT EXISTS idx_emergency_requests_status ON emergency_requests(status);
CREATE INDEX IF NOT EXISTS idx_emergency_requests_created ON emergency_requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ambulance_locations_ambulance_time ON ambulance_locations(ambulance_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_dispatch_request ON dispatch_assignments(emergency_request_id);

-- Fictional demonstration records only. Change/remove these before any real deployment.
INSERT INTO ambulances (vehicle_code, operator_name, vehicle_type, status, last_known_address, latitude, longitude)
VALUES
 ('PUN-DEMO-01','Demo Ambulance Operator','ALS','available','Shivajinagar, Pune',18.5308,73.8475),
 ('PUN-DEMO-02','Demo Ambulance Operator','BLS','busy','Kothrud, Pune',18.5074,73.8077),
 ('PUN-DEMO-03','Demo Ambulance Operator','BLS','available','Hadapsar, Pune',18.5089,73.9260)
ON CONFLICT (vehicle_code) DO NOTHING;

INSERT INTO hospitals (name, address, phone, emergency_capacity, latitude, longitude)
SELECT 'Demo General Hospital - Shivajinagar','Demonstration address, Shivajinagar, Pune',NULL,5,18.5308,73.8475
WHERE NOT EXISTS (SELECT 1 FROM hospitals WHERE name='Demo General Hospital - Shivajinagar');

INSERT INTO hospitals (name, address, phone, emergency_capacity, latitude, longitude)
SELECT 'Demo Medical Centre - Hadapsar','Demonstration address, Hadapsar, Pune',NULL,3,18.5089,73.9260
WHERE NOT EXISTS (SELECT 1 FROM hospitals WHERE name='Demo Medical Centre - Hadapsar');
