
-- ResQRoute AI
-- Persistent ambulance selection for demonstration drivers.
-- Simulation only; this does not reserve real emergency vehicles.

CREATE TABLE IF NOT EXISTS public.driver_ambulance_selections (
    driver_id UUID PRIMARY KEY
        REFERENCES public.drivers(id) ON DELETE CASCADE,

    ambulance_id UUID NOT NULL UNIQUE
        REFERENCES public.ambulances(id) ON DELETE CASCADE,

    selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_driver_ambulance_selection_ambulance
ON public.driver_ambulance_selections (ambulance_id);

CREATE INDEX IF NOT EXISTS idx_driver_ambulance_selection_updated
ON public.driver_ambulance_selections (updated_at DESC);
