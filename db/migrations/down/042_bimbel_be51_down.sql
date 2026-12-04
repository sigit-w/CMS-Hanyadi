-- Down resmi migrasi 042 (Bimbel BE-51 + branding app_settings).
--
-- Idempotent dan defensif: semua objek memakai IF EXISTS. Jalankan 043 down
-- terlebih dahulu, lalu 042 down ini. Backup wajib lebih dulu karena down
-- menghapus tabel/data bimbel dan kolom billing pada program_belajar.
--
--   pg_dump -h 127.0.0.1 -U bank_soal_user -d bank_soal_db -Fc -f backup-before-down.dump

-- 1) Trigger updated_at (reverse creation order).
DROP TRIGGER IF EXISTS trg_tutor_payouts_updated_at ON public.tutor_payouts;
DROP TRIGGER IF EXISTS trg_bimbel_invoices_updated_at ON public.bimbel_invoices;
DROP TRIGGER IF EXISTS trg_bimbel_sessions_updated_at ON public.bimbel_sessions;
DROP TRIGGER IF EXISTS trg_bimbel_enrollments_updated_at ON public.bimbel_enrollments;
DROP TRIGGER IF EXISTS trg_rooms_updated_at ON public.rooms;
DROP TRIGGER IF EXISTS trg_tutors_updated_at ON public.tutors;

-- 2) Tabel bimbel, anak -> induk (reverse dependency order).
DROP TABLE IF EXISTS public.tutor_payout_payments;
DROP TABLE IF EXISTS public.tutor_payouts;
DROP TABLE IF EXISTS public.bimbel_payments;
DROP TABLE IF EXISTS public.bimbel_invoices;
DROP TABLE IF EXISTS public.bimbel_attendance;
DROP TABLE IF EXISTS public.bimbel_session_students;
DROP TABLE IF EXISTS public.bimbel_sessions;
DROP TABLE IF EXISTS public.bimbel_enrollments;
DROP TABLE IF EXISTS public.program_belajar_mapel;
DROP TABLE IF EXISTS public.rooms;
DROP TABLE IF EXISTS public.tutors;

-- 3) Permission & pemetaan role.
DELETE FROM public.role_permissions
WHERE permission_id IN (
  SELECT id FROM public.permissions WHERE code IN (
    'bimbel_tutor.manage',
    'bimbel_room.manage',
    'bimbel_schedule.manage',
    'bimbel_billing.manage',
    'bimbel_payout.manage'
  )
);
DELETE FROM public.permissions WHERE code IN (
  'bimbel_tutor.manage',
  'bimbel_room.manage',
  'bimbel_schedule.manage',
  'bimbel_billing.manage',
  'bimbel_payout.manage'
);

-- 4) Branding rows yang dibuat 042.
DELETE FROM public.app_settings WHERE key IN ('branding_cms', 'branding_tryout');

-- 5) Kolom billing pada program_belajar (constraint dulu, lalu kolom).
ALTER TABLE IF EXISTS public.program_belajar
  DROP CONSTRAINT IF EXISTS program_belajar_billing_mode_check;
ALTER TABLE IF EXISTS public.program_belajar
  DROP CONSTRAINT IF EXISTS program_belajar_monthly_due_day_check;
ALTER TABLE IF EXISTS public.program_belajar
  DROP CONSTRAINT IF EXISTS program_belajar_upfront_installments_check;

ALTER TABLE IF EXISTS public.program_belajar DROP COLUMN IF EXISTS upfront_installments;
ALTER TABLE IF EXISTS public.program_belajar DROP COLUMN IF EXISTS billing_start_date;
ALTER TABLE IF EXISTS public.program_belajar DROP COLUMN IF EXISTS monthly_due_day;
ALTER TABLE IF EXISTS public.program_belajar DROP COLUMN IF EXISTS monthly_amount;
ALTER TABLE IF EXISTS public.program_belajar DROP COLUMN IF EXISTS billing_mode;
