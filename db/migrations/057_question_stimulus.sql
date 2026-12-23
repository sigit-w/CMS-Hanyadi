-- Fase 6ap (ADR-039): stimulus bersama per soal (bacaan/diagram teks
-- yang dipakai beberapa pertanyaan dalam satu kelompok).
-- Idempotent: aman dijalankan ulang.

ALTER TABLE public.questions
    ADD COLUMN IF NOT EXISTS stimulus TEXT;
