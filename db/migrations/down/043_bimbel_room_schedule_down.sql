-- Down resmi migrasi 043 (ruang pada template jadwal).
-- Idempotent; jalankan SEBELUM down 042. Backup wajib lebih dulu.

DROP INDEX IF EXISTS public.idx_program_belajar_schedules_room;
ALTER TABLE IF EXISTS public.program_belajar_schedules
  DROP CONSTRAINT IF EXISTS program_belajar_schedules_room_id_fkey;
ALTER TABLE IF EXISTS public.program_belajar_schedules
  DROP COLUMN IF EXISTS room_id;
