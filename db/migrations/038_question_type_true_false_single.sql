-- Fase 6ac / BE-48: tipe soal baru true_false_single (Benar/Salah satu jawaban).
-- Idempotent: aman dijalankan ulang. Tidak ada konversi atau perubahan data lama.

DO $do$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'questions_question_type_check'
          AND conrelid = 'public.questions'::regclass
    ) THEN
        ALTER TABLE public.questions
            DROP CONSTRAINT questions_question_type_check;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'questions_question_type_check'
          AND conrelid = 'public.questions'::regclass
    ) THEN
        ALTER TABLE public.questions
            ADD CONSTRAINT questions_question_type_check
            CHECK (question_type::text = ANY (ARRAY[
                'multiple_choice', 'true_false', 'true_false_single',
                'multiple_answer', 'short_answer', 'essay'
            ]));
    END IF;

    IF EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'research_submissions_question_type_check'
          AND conrelid = 'public.research_submissions'::regclass
    ) THEN
        ALTER TABLE public.research_submissions
            DROP CONSTRAINT research_submissions_question_type_check;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'research_submissions_question_type_check'
          AND conrelid = 'public.research_submissions'::regclass
    ) THEN
        ALTER TABLE public.research_submissions
            ADD CONSTRAINT research_submissions_question_type_check
            CHECK (question_type::text = ANY (ARRAY[
                'multiple_choice', 'true_false', 'true_false_single',
                'multiple_answer', 'short_answer', 'essay'
            ]));
    END IF;
END
$do$;
