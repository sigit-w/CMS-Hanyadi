CREATE TABLE IF NOT EXISTS public.program_belajar_sessions (
    id BIGSERIAL PRIMARY KEY,
    program_id BIGINT NOT NULL REFERENCES public.program_belajar(id) ON DELETE CASCADE,
    name VARCHAR(128) NOT NULL DEFAULT 'Sesi 1',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT program_belajar_sessions_name_not_blank CHECK (length(btrim(name)) > 0)
);
CREATE INDEX IF NOT EXISTS idx_program_belajar_sessions_program
    ON public.program_belajar_sessions (program_id, position, id);

ALTER TABLE public.program_belajar_schedules
    ADD COLUMN IF NOT EXISTS session_id BIGINT REFERENCES public.program_belajar_sessions(id) ON DELETE CASCADE;

INSERT INTO public.program_belajar_sessions (program_id, name, position)
SELECT p.id, 'Sesi 1', 0 FROM public.program_belajar p
WHERE NOT EXISTS (SELECT 1 FROM public.program_belajar_sessions s WHERE s.program_id = p.id);

UPDATE public.program_belajar_schedules sch
SET session_id = s.id
FROM public.program_belajar_sessions s
WHERE s.program_id = sch.program_id
  AND sch.session_id IS NULL
  AND s.position = 0;

UPDATE public.program_belajar_schedules sch
SET session_id = (
    SELECT s.id FROM public.program_belajar_sessions s
    WHERE s.program_id = sch.program_id ORDER BY s.position, s.id LIMIT 1
)
WHERE sch.session_id IS NULL;

ALTER TABLE public.program_belajar_schedules
    DROP CONSTRAINT IF EXISTS program_belajar_schedules_unique;
CREATE UNIQUE INDEX IF NOT EXISTS program_belajar_schedules_session_unique
    ON public.program_belajar_schedules (session_id, day, start_time, end_time);

ALTER TABLE public.siswa
    ADD COLUMN IF NOT EXISTS program_belajar_session_id BIGINT
        REFERENCES public.program_belajar_sessions(id) ON DELETE SET NULL;

UPDATE public.siswa siswa
SET program_belajar_session_id = (
    SELECT s.id FROM public.program_belajar_sessions s
    WHERE s.program_id = siswa.program_belajar_id ORDER BY s.position, s.id LIMIT 1
)
WHERE siswa.program_belajar_id IS NOT NULL
  AND siswa.program_belajar_session_id IS NULL;
