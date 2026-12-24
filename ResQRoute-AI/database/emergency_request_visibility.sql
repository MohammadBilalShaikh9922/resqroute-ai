
-- ResQRoute AI
-- Emergency request visibility and nearest-driver access
-- Additive migration: preserves existing tables and records.

CREATE TABLE IF NOT EXISTS public.driver_live_locations (
    driver_id UUID PRIMARY KEY
        REFERENCES public.drivers(id) ON DELETE CASCADE,

    latitude DOUBLE PRECISION NOT NULL
        CHECK (latitude >= -90 AND latitude <= 90),

    longitude DOUBLE PRECISION NOT NULL
        CHECK (longitude >= -180 AND longitude <= 180),

    is_available BOOLEAN NOT NULL DEFAULT TRUE,

    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_driver_live_locations_available
ON public.driver_live_locations (
    is_available,
    last_seen_at DESC
);

CREATE TABLE IF NOT EXISTS public.emergency_request_recipients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    emergency_request_id UUID NOT NULL
        REFERENCES public.emergency_requests(id) ON DELETE CASCADE,

    driver_id UUID NOT NULL
        REFERENCES public.drivers(id) ON DELETE CASCADE,

    distance_km DOUBLE PRECISION NOT NULL
        CHECK (distance_km >= 0),

    delivery_status VARCHAR(20) NOT NULL DEFAULT 'offered'
        CHECK (
            delivery_status IN (
                'offered',
                'accepted',
                'declined',
                'expired',
                'unavailable'
            )
        ),

    offered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    responded_at TIMESTAMPTZ,

    UNIQUE (emergency_request_id, driver_id)
);

CREATE INDEX IF NOT EXISTS idx_request_recipients_driver
ON public.emergency_request_recipients (
    driver_id,
    delivery_status,
    offered_at DESC
);

CREATE INDEX IF NOT EXISTS idx_request_recipients_request
ON public.emergency_request_recipients (
    emergency_request_id,
    delivery_status
);
