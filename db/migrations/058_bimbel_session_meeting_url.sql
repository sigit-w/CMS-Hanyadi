-- Fase 6as (ADR-042): tautan meeting per sesi bimbel (kelas online).
-- Idempotent: aman dijalankan ulang.

ALTER TABLE public.bimbel_sessions
    ADD COLUMN IF NOT EXISTS meeting_url TEXT;
