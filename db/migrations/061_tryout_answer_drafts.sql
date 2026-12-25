-- Fase 6bd (ADR-046): draft jawaban server untuk sesi tryout non-CBT.
-- Satu baris per (peserta/pengguna, sesi, soal); tidak pernah masuk skor.
-- Idempotent: aman dijalankan ulang.

CREATE TABLE IF NOT EXISTS public.tryout_answer_drafts (
    id BIGSERIAL PRIMARY KEY,
    owner_id BIGINT NOT NULL,
    session_id BIGINT NOT NULL REFERENCES public.tryout_sessions(id) ON DELETE CASCADE,
    question_id BIGINT NOT NULL,
    answer JSONB NOT NULL,
    saved_value JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (owner_id, session_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_tryout_answer_drafts_owner_session
    ON public.tryout_answer_drafts (owner_id, session_id);
