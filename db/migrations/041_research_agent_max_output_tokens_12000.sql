-- Fase 6af: naikkan batas atas max_output_tokens research agent dari 4000 ke 12000.
-- Alasan: model recursive/flint-v1.0:free memakai mandatory reasoning; token
-- reasoning ikut dihitung dalam max_tokens sehingga cap 4000 habis sebelum
-- content JSON dihasilkan. Batas free OpenRouter berbasis jumlah request,
-- bukan jumlah token, dan harga model ini 0 untuk prompt maupun completion.
-- Idempotent: aman dijalankan ulang.

DO $do$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'research_query_config_max_tokens_check'
          AND conrelid = 'public.research_query_config'::regclass
    ) THEN
        ALTER TABLE public.research_query_config
            DROP CONSTRAINT research_query_config_max_tokens_check;
    END IF;

    ALTER TABLE public.research_query_config
        ADD CONSTRAINT research_query_config_max_tokens_check
        CHECK (max_output_tokens BETWEEN 300 AND 12000);
END
$do$;
