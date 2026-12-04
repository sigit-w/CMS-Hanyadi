-- BE-51 Fase 6af remediasi: ruang pada template jadwal recurring program belajar.
--
-- Menambah program_belajar_schedules.room_id (opsional). Bila diisi, sesi
-- bimbel yang memakai schedule_id wajib memakai ruang, hari, dan jam yang sama
-- dengan template. Tidak mengubah jadwal recurring yang sudah ada.
--
-- Idempotent: aman dijalankan ulang. BACKUP sebelum apply:
--   pg_dump -h 127.0.0.1 -U bank_soal_user -d bank_soal_db -Fc -f backup-pre-043.dump
-- lihat scripts/backup-db.sh.

ALTER TABLE public.program_belajar_schedules
  ADD COLUMN IF NOT EXISTS room_id BIGINT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'program_belajar_schedules_room_id_fkey'
      AND conrelid = 'public.program_belajar_schedules'::regclass
  ) THEN
    ALTER TABLE public.program_belajar_schedules
      ADD CONSTRAINT program_belajar_schedules_room_id_fkey
      FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_program_belajar_schedules_room
  ON public.program_belajar_schedules (room_id);
