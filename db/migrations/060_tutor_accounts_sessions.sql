-- Fase 6au (ADR-044): akun login portal tutor + sesi tutor terpisah.
-- Tutor lama tanpa username tetap valid dan tidak dapat login portal.
-- Idempotent: aman dijalankan ulang.

ALTER TABLE public.tutors
    ADD COLUMN IF NOT EXISTS username VARCHAR(64),
    ADD COLUMN IF NOT EXISTS password_hash TEXT,
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS failed_login_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS uq_tutors_username_lower
    ON public.tutors (lower(username))
    WHERE username IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.tutor_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tutor_id BIGINT NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
    refresh_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tutor_sessions_tutor
    ON public.tutor_sessions (tutor_id, expires_at);
