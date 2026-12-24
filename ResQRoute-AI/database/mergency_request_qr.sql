-- ResQRoute AI
-- Secure, single-use QR tokens for demonstration emergency requests.
-- QR tokens are stored as SHA-256 hashes, never as plain text.

CREATE TABLE IF NOT EXISTS public.emergency_request_qr_tokens (
    emergency_request_id UUID PRIMARY KEY
        REFERENCES public.emergency_requests(id)
        ON DELETE CASCADE,

    token_hash TEXT NOT NULL UNIQUE,

    expires_at TIMESTAMPTZ NOT NULL,

    used_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS
    idx_emergency_request_qr_tokens_expires_at
ON public.emergency_request_qr_tokens (expires_at);

CREATE INDEX IF NOT EXISTS
    idx_emergency_request_qr_tokens_used_at
ON public.emergency_request_qr_tokens (used_at);
