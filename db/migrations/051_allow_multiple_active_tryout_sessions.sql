-- Beberapa sesi tryout boleh aktif bersamaan per keputusan pemilik (2026-12-15).
-- Sebelumnya index unik parsial uq_tryout_sessions_active membatasi hanya satu
-- baris tryout_sessions dengan is_active = true di seluruh database.
-- Idempotent: aman dijalankan ulang.

DROP INDEX IF EXISTS public.uq_tryout_sessions_active;
