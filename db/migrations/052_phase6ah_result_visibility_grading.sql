-- Fase 6ah (ADR-031): visibilitas hasil per sesi + penilaian manual esai.
-- Aditif dan idempotent. Default mempertahankan perilaku lama:
-- hasil hanya admin, submission existing bergrading otomatis.
-- Idempotent: aman dijalankan ulang.

ALTER TABLE public.tryout_sessions
    ADD COLUMN IF NOT EXISTS result_visibility VARCHAR(20) NOT NULL DEFAULT 'admin',
    ADD COLUMN IF NOT EXISTS result_release_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_tryout_sessions_result_visibility'
    ) THEN
        ALTER TABLE public.tryout_sessions
            ADD CONSTRAINT ck_tryout_sessions_result_visibility
            CHECK (result_visibility IN ('admin', 'score', 'score_explanation'));
    END IF;
END $$;

ALTER TABLE public.tryout_submissions
    ADD COLUMN IF NOT EXISTS grading_status VARCHAR(20) NOT NULL DEFAULT 'auto',
    ADD COLUMN IF NOT EXISTS graded_by BIGINT REFERENCES public.contributors(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS graded_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS grade_note TEXT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_tryout_submissions_grading_status'
    ) THEN
        ALTER TABLE public.tryout_submissions
            ADD CONSTRAINT ck_tryout_submissions_grading_status
            CHECK (grading_status IN ('auto', 'pending', 'manual'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tryout_submissions_grading_pending
    ON public.tryout_submissions (grading_status, session_id)
    WHERE grading_status = 'pending';

-- Submission esai existing belum pernah dinilai manusia: tandai pending.
UPDATE public.tryout_submissions ts
   SET grading_status = 'pending'
  FROM public.questions q
 WHERE q.id = ts.question_id
   AND q.question_type = 'essay'
   AND ts.grading_status = 'auto';

INSERT INTO public.permissions (code, description)
VALUES ('tryout_grading.manage', 'Nilai jawaban esai/jawaban singkat secara manual')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r, public.permissions p
 WHERE r.code = 'admin' AND p.code = 'tryout_grading.manage'
ON CONFLICT DO NOTHING;
