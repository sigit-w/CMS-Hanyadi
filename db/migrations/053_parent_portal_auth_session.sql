-- Fase 6ai (ADR-032): sesi portal orang tua adalah sesi peserta tanpa
-- ikatan tryout (tryout_session_id dan tryout_event_id sama-sama NULL).
-- Constraint lama mewajibkan sesi peserta selalu terikat tryout, sehingga
-- insert sesi portal ditolak. Definisi baru mempertahankan dua bentuk lama
-- dan menambahkan bentuk ketiga khusus portal. Idempotent.
-- Idempotent: aman dijalankan ulang.

ALTER TABLE public.auth_sessions
    DROP CONSTRAINT IF EXISTS auth_sessions_participant_tryout_check;

ALTER TABLE public.auth_sessions
    ADD CONSTRAINT auth_sessions_participant_tryout_check CHECK (
        (participant_id IS NULL AND tryout_session_id IS NULL)
        OR (participant_id IS NOT NULL AND tryout_session_id IS NOT NULL)
        OR (participant_id IS NOT NULL AND tryout_session_id IS NULL AND tryout_event_id IS NULL)
    );
