-- BE-51 Fase 6af: Bimbel (tutor, ruang, program multi-mapel, enrollment, sesi,
-- kehadiran, tagihan paket, cicilan, fee/payout pengajar) + Branding app_settings.
--
-- Idempotent: aman dijalankan ulang. TIDAK menduplikasi master siswa/program;
-- memakai siswa, program_belajar, program_belajar_schedules, app_settings yang ada.
--
-- BACKUP sebelum apply:
--   pg_dump -h 127.0.0.1 -U bank_soal_user -d bank_soal_db -Fc -f backup-pre-042.dump
-- lihat scripts/backup-db.sh.

-- ---------- Billing paket pada program_belajar ----------
ALTER TABLE public.program_belajar ADD COLUMN IF NOT EXISTS billing_mode VARCHAR(16) NOT NULL DEFAULT 'monthly';
ALTER TABLE public.program_belajar ADD COLUMN IF NOT EXISTS monthly_amount NUMERIC(14,2);
ALTER TABLE public.program_belajar ADD COLUMN IF NOT EXISTS monthly_due_day INTEGER;
ALTER TABLE public.program_belajar ADD COLUMN IF NOT EXISTS billing_start_date DATE;
ALTER TABLE public.program_belajar ADD COLUMN IF NOT EXISTS upfront_installments INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'program_belajar_billing_mode_check') THEN
    ALTER TABLE public.program_belajar
      ADD CONSTRAINT program_belajar_billing_mode_check CHECK (billing_mode IN ('monthly','upfront'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'program_belajar_monthly_due_day_check') THEN
    ALTER TABLE public.program_belajar
      ADD CONSTRAINT program_belajar_monthly_due_day_check CHECK (monthly_due_day IS NULL OR monthly_due_day BETWEEN 1 AND 28);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'program_belajar_upfront_installments_check') THEN
    ALTER TABLE public.program_belajar
      ADD CONSTRAINT program_belajar_upfront_installments_check CHECK (upfront_installments >= 1);
  END IF;
END $$;

-- ---------- Tutor / Pengajar ----------
CREATE TABLE IF NOT EXISTS public.tutors (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(128) NOT NULL CHECK (length(btrim(name)) > 0),
  email VARCHAR(255),
  phone VARCHAR(32),
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  fee_mode VARCHAR(16) NOT NULL DEFAULT 'flat_monthly' CHECK (fee_mode IN ('flat_monthly','per_session')),
  fee_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (fee_amount >= 0),
  per_session_rate NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (per_session_rate >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Ruang kelas + kapasitas ----------
CREATE TABLE IF NOT EXISTS public.rooms (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(128) NOT NULL CHECK (length(btrim(name)) > 0),
  capacity INTEGER NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Program multi-mapel ----------
CREATE TABLE IF NOT EXISTS public.program_belajar_mapel (
  program_id BIGINT NOT NULL REFERENCES public.program_belajar(id) ON DELETE CASCADE,
  mapel_id BIGINT NOT NULL REFERENCES public.mapels(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (program_id, mapel_id)
);
CREATE INDEX IF NOT EXISTS idx_program_belajar_mapel_mapel ON public.program_belajar_mapel (mapel_id);

-- ---------- Enrollment siswa ke paket ----------
CREATE TABLE IF NOT EXISTS public.bimbel_enrollments (
  id BIGSERIAL PRIMARY KEY,
  siswa_id BIGINT NOT NULL REFERENCES public.siswa(id) ON DELETE CASCADE,
  program_id BIGINT NOT NULL REFERENCES public.program_belajar(id) ON DELETE CASCADE,
  tutor_id BIGINT REFERENCES public.tutors(id) ON DELETE SET NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','cancelled','completed')),
  admin_override BOOLEAN NOT NULL DEFAULT false,
  started_at DATE,
  ended_at DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bimbel_enrollments_siswa ON public.bimbel_enrollments (siswa_id);
CREATE INDEX IF NOT EXISTS idx_bimbel_enrollments_program ON public.bimbel_enrollments (program_id);
-- satu siswa biasanya 1 paket aktif; exception multi-paket hanya admin override
CREATE UNIQUE INDEX IF NOT EXISTS uq_bimbel_one_active_enrollment
  ON public.bimbel_enrollments (siswa_id)
  WHERE status = 'active' AND NOT admin_override;

-- ---------- Sesi belajar (satu pengajar per sesi) ----------
CREATE TABLE IF NOT EXISTS public.bimbel_sessions (
  id BIGSERIAL PRIMARY KEY,
  program_id BIGINT NOT NULL REFERENCES public.program_belajar(id) ON DELETE CASCADE,
  tutor_id BIGINT NOT NULL REFERENCES public.tutors(id) ON DELETE RESTRICT,
  room_id BIGINT NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  schedule_id BIGINT REFERENCES public.program_belajar_schedules(id) ON DELETE SET NULL,
  session_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL CHECK (end_time > start_time),
  status VARCHAR(16) NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled','completed','cancelled','rescheduled','no_show')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bimbel_sessions_tutor ON public.bimbel_sessions (tutor_id, session_date);
CREATE INDEX IF NOT EXISTS idx_bimbel_sessions_room ON public.bimbel_sessions (room_id, session_date);
CREATE INDEX IF NOT EXISTS idx_bimbel_sessions_program ON public.bimbel_sessions (program_id, session_date);

CREATE TABLE IF NOT EXISTS public.bimbel_session_students (
  session_id BIGINT NOT NULL REFERENCES public.bimbel_sessions(id) ON DELETE CASCADE,
  siswa_id BIGINT NOT NULL REFERENCES public.siswa(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, siswa_id)
);
CREATE INDEX IF NOT EXISTS idx_bimbel_session_students_siswa ON public.bimbel_session_students (siswa_id);

-- ---------- Kehadiran pengajar & siswa per sesi ----------
CREATE TABLE IF NOT EXISTS public.bimbel_attendance (
  id BIGSERIAL PRIMARY KEY,
  session_id BIGINT NOT NULL REFERENCES public.bimbel_sessions(id) ON DELETE CASCADE,
  kind VARCHAR(8) NOT NULL CHECK (kind IN ('tutor','siswa')),
  siswa_id BIGINT REFERENCES public.siswa(id) ON DELETE CASCADE,
  status VARCHAR(16) NOT NULL DEFAULT 'present' CHECK (status IN ('present','absent','excused')),
  notes TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((kind = 'tutor' AND siswa_id IS NULL) OR (kind = 'siswa' AND siswa_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_bimbel_attendance_tutor
  ON public.bimbel_attendance (session_id) WHERE kind = 'tutor';
CREATE UNIQUE INDEX IF NOT EXISTS uq_bimbel_attendance_siswa
  ON public.bimbel_attendance (session_id, siswa_id) WHERE kind = 'siswa';

-- ---------- Tagihan paket (bulanan / cicilan upfront) ----------
CREATE TABLE IF NOT EXISTS public.bimbel_invoices (
  id BIGSERIAL PRIMARY KEY,
  siswa_id BIGINT NOT NULL REFERENCES public.siswa(id) ON DELETE CASCADE,
  program_id BIGINT NOT NULL REFERENCES public.program_belajar(id) ON DELETE CASCADE,
  enrollment_id BIGINT REFERENCES public.bimbel_enrollments(id) ON DELETE SET NULL,
  kind VARCHAR(24) NOT NULL DEFAULT 'monthly' CHECK (kind IN ('monthly','upfront_installment')),
  period_month DATE,
  due_date DATE,
  installment_no INTEGER,
  installment_total INTEGER,
  amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  status VARCHAR(16) NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','partial','paid','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bimbel_invoices_siswa ON public.bimbel_invoices (siswa_id);
CREATE INDEX IF NOT EXISTS idx_bimbel_invoices_period ON public.bimbel_invoices (period_month);
-- idempotent generate bulanan
CREATE UNIQUE INDEX IF NOT EXISTS uq_bimbel_invoice_monthly
  ON public.bimbel_invoices (siswa_id, program_id, period_month) WHERE kind = 'monthly';
CREATE UNIQUE INDEX IF NOT EXISTS uq_bimbel_invoice_upfront
  ON public.bimbel_invoices (siswa_id, program_id, installment_no) WHERE kind = 'upfront_installment';

-- ---------- Pembayaran siswa ----------
CREATE TABLE IF NOT EXISTS public.bimbel_payments (
  id BIGSERIAL PRIMARY KEY,
  invoice_id BIGINT NOT NULL REFERENCES public.bimbel_invoices(id) ON DELETE CASCADE,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  method VARCHAR(32) NOT NULL DEFAULT 'cash',
  reference VARCHAR(128),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bimbel_payments_invoice ON public.bimbel_payments (invoice_id);

-- ---------- Payout pengajar bulanan ----------
CREATE TABLE IF NOT EXISTS public.tutor_payouts (
  id BIGSERIAL PRIMARY KEY,
  tutor_id BIGINT NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  period_month DATE NOT NULL,
  fee_mode VARCHAR(16) NOT NULL CHECK (fee_mode IN ('flat_monthly','per_session')),
  performed_sessions INTEGER NOT NULL DEFAULT 0 CHECK (performed_sessions >= 0),
  amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tutor_id, period_month)
);
CREATE INDEX IF NOT EXISTS idx_tutor_payouts_tutor ON public.tutor_payouts (tutor_id);

-- riwayat pembayaran payout
CREATE TABLE IF NOT EXISTS public.tutor_payout_payments (
  id BIGSERIAL PRIMARY KEY,
  payout_id BIGINT NOT NULL REFERENCES public.tutor_payouts(id) ON DELETE CASCADE,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  reference VARCHAR(128),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tutor_payout_payments_payout ON public.tutor_payout_payments (payout_id);

-- ---------- Branding app_settings (key terpisah, tidak menyentuh rekening) ----------
INSERT INTO public.app_settings (key, value) VALUES
  ('branding_cms', '{"name":"Bank Soal","logo_url":null}'::jsonb),
  ('branding_tryout', '{"name":"Tryout Bank Soal","logo_url":null}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ---------- RBAC eksplisit (TIDAK otomatis program_belajar.manage) ----------
INSERT INTO public.permissions (code, description) VALUES
  ('bimbel_tutor.manage', 'Kelola master pengajar/tutor'),
  ('bimbel_room.manage', 'Kelola ruang kelas dan kapasitas'),
  ('bimbel_schedule.manage', 'Kelola sesi, jadwal, enrollment, kehadiran'),
  ('bimbel_billing.manage', 'Kelola tagihan paket dan pembayaran siswa'),
  ('bimbel_payout.manage', 'Kelola fee, payout pengajar, dan rekonsiliasi')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN
  ('bimbel_tutor.manage','bimbel_room.manage','bimbel_schedule.manage','bimbel_billing.manage','bimbel_payout.manage')
WHERE r.code = 'admin'
ON CONFLICT DO NOTHING;

DROP TRIGGER IF EXISTS trg_tutors_updated_at ON public.tutors;
CREATE TRIGGER trg_tutors_updated_at BEFORE UPDATE ON public.tutors FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_rooms_updated_at ON public.rooms;
CREATE TRIGGER trg_rooms_updated_at BEFORE UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_bimbel_enrollments_updated_at ON public.bimbel_enrollments;
CREATE TRIGGER trg_bimbel_enrollments_updated_at BEFORE UPDATE ON public.bimbel_enrollments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_bimbel_sessions_updated_at ON public.bimbel_sessions;
CREATE TRIGGER trg_bimbel_sessions_updated_at BEFORE UPDATE ON public.bimbel_sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_bimbel_invoices_updated_at ON public.bimbel_invoices;
CREATE TRIGGER trg_bimbel_invoices_updated_at BEFORE UPDATE ON public.bimbel_invoices FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_tutor_payouts_updated_at ON public.tutor_payouts;
CREATE TRIGGER trg_tutor_payouts_updated_at BEFORE UPDATE ON public.tutor_payouts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
