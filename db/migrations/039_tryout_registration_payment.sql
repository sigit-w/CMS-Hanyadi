-- Fase 6ae / ADR-026: pendaftaran mandiri peserta tryout berbayar.
-- Menambah biaya tryout, tabel registrasi, bukti & status pembayaran, token status.
-- Akun peserta mandiri dibuat saat konfirmasi admin (user id/password baru per registrasi).
-- Idempotent: aman dijalankan ulang.

ALTER TABLE public.tryout_events
    ADD COLUMN IF NOT EXISTS fee_amount INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE connamespace = 'public'::regnamespace
          AND conname = 'tryout_events_fee_amount_check'
    ) THEN
        ALTER TABLE public.tryout_events
            ADD CONSTRAINT tryout_events_fee_amount_check CHECK (fee_amount >= 0);
    END IF;
END $$;

ALTER TABLE public.siswa
    ADD COLUMN IF NOT EXISTS sumber_pendaftaran VARCHAR(16) NOT NULL DEFAULT 'admin';
ALTER TABLE public.prospektus
    ADD COLUMN IF NOT EXISTS sumber_pendaftaran VARCHAR(16) NOT NULL DEFAULT 'admin';
ALTER TABLE public.siswa
    ADD COLUMN IF NOT EXISTS tryout_registration_id BIGINT;
ALTER TABLE public.prospektus
    ADD COLUMN IF NOT EXISTS tryout_registration_id BIGINT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'siswa_sumber_pendaftaran_check') THEN
        ALTER TABLE public.siswa ADD CONSTRAINT siswa_sumber_pendaftaran_check
            CHECK (sumber_pendaftaran IN ('admin', 'mandiri'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'prospektus_sumber_pendaftaran_check') THEN
        ALTER TABLE public.prospektus ADD CONSTRAINT prospektus_sumber_pendaftaran_check
            CHECK (sumber_pendaftaran IN ('admin', 'mandiri'));
    END IF;
END $$;

-- Izinkan banyak akun mandiri dengan email/nama sama; keunikan admin tetap dijaga.
DROP INDEX IF EXISTS public.uq_tryout_participants_email;
CREATE UNIQUE INDEX IF NOT EXISTS uq_tryout_participants_email
    ON public.siswa (lower(email))
    WHERE email IS NOT NULL AND sumber_pendaftaran = 'admin';

DROP INDEX IF EXISTS public.uq_tryout_participants_umum_nama;
CREATE UNIQUE INDEX IF NOT EXISTS uq_tryout_participants_umum_nama
    ON public.siswa (lower(nama))
    WHERE jenis = 'umum' AND sumber_pendaftaran = 'admin';

DROP INDEX IF EXISTS public.uq_prospektus_email;
CREATE UNIQUE INDEX IF NOT EXISTS uq_prospektus_email
    ON public.prospektus (lower(email))
    WHERE email IS NOT NULL AND sumber_pendaftaran = 'admin';

DROP INDEX IF EXISTS public.uq_prospektus_nama;
CREATE UNIQUE INDEX IF NOT EXISTS uq_prospektus_nama
    ON public.prospektus (lower(nama))
    WHERE jenis = 'umum' AND sumber_pendaftaran = 'admin';

CREATE TABLE IF NOT EXISTS public.tryout_registrations (
    id BIGSERIAL PRIMARY KEY,
    event_id BIGINT NOT NULL REFERENCES public.tryout_events(id) ON DELETE CASCADE,
    participant_id BIGINT,
    jenis VARCHAR(16) NOT NULL,
    nama VARCHAR(128) NOT NULL,
    sekolah VARCHAR(255) NOT NULL,
    wa_orang_tua VARCHAR(20) NOT NULL,
    email VARCHAR(255),
    kelas INTEGER NOT NULL DEFAULT 0,
    password_hash TEXT,
    password_plain TEXT,
    pin_hash TEXT,
    pin_plain TEXT,
    jenjang_id BIGINT REFERENCES public.jenjang(id) ON DELETE SET NULL,
    fee_amount INTEGER NOT NULL DEFAULT 0,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    payment_proof_url TEXT,
    payment_proof_filename TEXT,
    status_token VARCHAR(64) NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    confirmed_at TIMESTAMPTZ,
    confirmed_by BIGINT REFERENCES public.contributors(id) ON DELETE SET NULL,
    rejected_at TIMESTAMPTZ,
    rejected_by BIGINT REFERENCES public.contributors(id) ON DELETE SET NULL,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT tryout_registrations_jenis_check CHECK (jenis IN ('siswa', 'umum')),
    CONSTRAINT tryout_registrations_status_check
        CHECK (payment_status IN ('pending', 'confirmed', 'rejected')),
    CONSTRAINT tryout_registrations_fee_check CHECK (fee_amount >= 0),
    CONSTRAINT tryout_registrations_kelas_check CHECK (kelas >= 0 AND kelas <= 100),
    CONSTRAINT tryout_registrations_status_token_key UNIQUE (status_token)
);

CREATE INDEX IF NOT EXISTS idx_tryout_registrations_event_status
    ON public.tryout_registrations (event_id, payment_status);
CREATE INDEX IF NOT EXISTS idx_tryout_registrations_participant
    ON public.tryout_registrations (participant_id) WHERE participant_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_tryout_registrations_updated_at ON public.tryout_registrations;
CREATE TRIGGER trg_tryout_registrations_updated_at
BEFORE UPDATE ON public.tryout_registrations
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'siswa_tryout_registration_id_fkey') THEN
        ALTER TABLE public.siswa
            ADD CONSTRAINT siswa_tryout_registration_id_fkey
            FOREIGN KEY (tryout_registration_id) REFERENCES public.tryout_registrations(id) ON DELETE SET NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'prospektus_tryout_registration_id_fkey') THEN
        ALTER TABLE public.prospektus
            ADD CONSTRAINT prospektus_tryout_registration_id_fkey
            FOREIGN KEY (tryout_registration_id) REFERENCES public.tryout_registrations(id) ON DELETE SET NULL;
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_siswa_tryout_registration
    ON public.siswa (tryout_registration_id) WHERE tryout_registration_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_prospektus_tryout_registration
    ON public.prospektus (tryout_registration_id) WHERE tryout_registration_id IS NOT NULL;

-- View peserta menambahkan marker sumber pendaftaran.
DROP VIEW IF EXISTS public.v_cbt_attempt_report;
DROP VIEW IF EXISTS public.tryout_participants;

CREATE VIEW public.tryout_participants AS
SELECT s.id, s.nama, s.jenis, s.email, s.password_hash, s.pin_hash,
       s.password_plain, s.pin_plain, s.is_active, s.failed_login_count,
       s.locked_until, s.last_login_at, s.kelas, s.sekolah,
       s.program_belajar_id, s.wa_orang_tua, s.jenjang_id,
       j.kode AS jenjang_kode, j.nama AS jenjang_nama, s.username,
       s.prospek, s.prospek_at,
       false::boolean AS bergabung, NULL::timestamptz AS bergabung_at,
       s.sumber_pendaftaran, s.tryout_registration_id,
       s.created_at, s.updated_at
FROM public.siswa s
LEFT JOIN public.jenjang j ON j.id = s.jenjang_id
UNION ALL
SELECT p.id, p.nama, p.jenis, p.email, p.password_hash, p.pin_hash,
       p.password_plain, p.pin_plain, p.is_active, p.failed_login_count,
       p.locked_until, p.last_login_at, p.kelas, p.sekolah,
       p.program_belajar_id, p.wa_orang_tua, p.jenjang_id,
       j.kode AS jenjang_kode, j.nama AS jenjang_nama, p.username,
       p.prospek, p.prospek_at, p.bergabung, p.bergabung_at,
       p.sumber_pendaftaran, p.tryout_registration_id,
       p.created_at, p.updated_at
FROM public.prospektus p
LEFT JOIN public.jenjang j ON j.id = p.jenjang_id;

CREATE OR REPLACE FUNCTION public.tryout_participants_view_delete() RETURNS trigger AS $$
BEGIN
  DELETE FROM public.siswa WHERE id = OLD.id;
  DELETE FROM public.prospektus WHERE id = OLD.id;
  RETURN OLD;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tryout_participants_view_delete ON public.tryout_participants;
CREATE TRIGGER trg_tryout_participants_view_delete
INSTEAD OF DELETE ON public.tryout_participants
FOR EACH ROW EXECUTE FUNCTION public.tryout_participants_view_delete();

CREATE OR REPLACE VIEW public.v_cbt_attempt_report AS
WITH scores AS (
  SELECT a.id AS attempt_id,
         count(s.id) AS question_count,
         count(s.id) FILTER (WHERE s.is_correct) AS correct_count,
         CASE WHEN count(s.id) = 0 THEN 0
              ELSE round(100.0 * count(s.id) FILTER (WHERE s.is_correct) / count(s.id), 2)
         END AS score
  FROM public.tryout_attempts a
  LEFT JOIN public.tryout_submissions s
    ON s.participant_id = a.participant_id
   AND s.session_id = a.session_id
   AND s.version = 'v1'
  GROUP BY a.id
)
SELECT a.id AS attempt_id,
       a.session_id,
       ts.name AS session_name,
       a.participant_id,
       p.nama AS participant,
       p.kelas,
       p.sekolah,
       a.seed,
       a.started_at,
       a.deadline_at,
       a.submitted_at,
       a.status,
       a.violation_count,
       coalesce(sc.question_count, 0) AS question_count,
       coalesce(sc.correct_count, 0) AS correct_count,
       sc.score
FROM public.tryout_attempts a
JOIN public.tryout_sessions ts ON ts.id = a.session_id
LEFT JOIN public.tryout_participants p ON p.id = a.participant_id
LEFT JOIN scores sc ON sc.attempt_id = a.id;

CREATE OR REPLACE FUNCTION public.cascade_participant_delete() RETURNS trigger AS $$
BEGIN
  DELETE FROM public.auth_sessions WHERE participant_id = OLD.id;
  DELETE FROM public.tryout_submissions WHERE participant_id = OLD.id;
  DELETE FROM public.tryout_session_participants WHERE participant_id = OLD.id;
  DELETE FROM public.tryout_attempts WHERE participant_id = OLD.id;
  UPDATE public.tryout_registrations SET participant_id = NULL WHERE participant_id = OLD.id;
  RETURN OLD;
END $$ LANGUAGE plpgsql;

ALTER TABLE public.tryout_registrations OWNER TO bank_soal_user;
ALTER SEQUENCE public.tryout_registrations_id_seq OWNER TO bank_soal_user;
ALTER VIEW public.tryout_participants OWNER TO bank_soal_user;
ALTER VIEW public.v_cbt_attempt_report OWNER TO bank_soal_user;
