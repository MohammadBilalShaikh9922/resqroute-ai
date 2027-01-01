-- ResQRoute AI: private requester/driver contact sharing
-- Run once in the Neon SQL Editor before deploying the backend changes.

ALTER TABLE public.drivers
ADD COLUMN IF NOT EXISTS phone_number TEXT;

ALTER TABLE public.emergency_requests
ADD COLUMN IF NOT EXISTS mobile_profile_id UUID;

CREATE INDEX IF NOT EXISTS idx_emergency_requests_mobile_profile
ON public.emergency_requests (mobile_profile_id);

-- Existing requests remain unlinked and will not reveal driver contact.
