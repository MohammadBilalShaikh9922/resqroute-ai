-- ResQRoute AI: request ownership and assignment lifecycle audit fields
-- Run once in the Neon SQL Editor.

ALTER TABLE public.dispatch_assignments
ADD COLUMN IF NOT EXISTS accepted_driver_name TEXT;

ALTER TABLE public.dispatch_assignments
ADD COLUMN IF NOT EXISTS accepted_driver_phone TEXT;

ALTER TABLE public.dispatch_assignments
ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;

ALTER TABLE public.dispatch_assignments
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- Backfill driver identity for existing assignments where possible.
UPDATE public.dispatch_assignments da
SET
    accepted_driver_name = COALESCE(da.accepted_driver_name, d.full_name),
    accepted_driver_phone = COALESCE(da.accepted_driver_phone, d.phone_number)
FROM public.drivers d
WHERE d.id = da.driver_id
  AND (
      da.accepted_driver_name IS NULL
      OR da.accepted_driver_phone IS NULL
  );

-- Existing records keep their original assigned_at timestamp.
UPDATE public.dispatch_assignments
SET started_at = assigned_at
WHERE status IN ('en_route', 'arrived', 'transporting', 'completed')
  AND started_at IS NULL;

UPDATE public.dispatch_assignments
SET completed_at = COALESCE(completed_at, assigned_at)
WHERE status = 'completed'
  AND completed_at IS NULL;
