-- Fase 6aj (ADR-033): metadata topik/bab soal untuk analitik butir soal.
-- Kolom teks bebas opsional; NULL berarti topik belum diisi.
-- Idempotent: aman dijalankan ulang.

ALTER TABLE public.questions
    ADD COLUMN IF NOT EXISTS topic VARCHAR(128);

CREATE INDEX IF NOT EXISTS idx_questions_topic
    ON public.questions (topic)
    WHERE topic IS NOT NULL;
