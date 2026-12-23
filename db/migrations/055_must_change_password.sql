-- Fase 6ak (ADR-034): wajib ganti password pada login pertama peserta.
-- Kolom must_change_password pada siswa + prospektus, backfill akun
-- berkredensial = true, dan view tryout_participants memuat kolom baru
-- di akhir daftar kolom. Aditif dan idempotent.

ALTER TABLE public.siswa
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.prospektus
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false;

UPDATE public.siswa
   SET must_change_password = true
 WHERE (password_hash IS NOT NULL OR pin_hash IS NOT NULL)
   AND must_change_password = false;

UPDATE public.prospektus
   SET must_change_password = true
 WHERE (password_hash IS NOT NULL OR pin_hash IS NOT NULL)
   AND must_change_password = false;

CREATE OR REPLACE VIEW public.tryout_participants AS
SELECT s.id,
    s.nama,
    s.jenis,
    s.email,
    s.password_hash,
    s.pin_hash,
    s.password_plain,
    s.pin_plain,
    s.is_active,
    s.failed_login_count,
    s.locked_until,
    s.last_login_at,
    s.kelas,
    s.sekolah,
    s.program_belajar_id,
    s.wa_orang_tua,
    s.jenjang_id,
    j.kode AS jenjang_kode,
    j.nama AS jenjang_nama,
    s.username,
    s.prospek,
    s.prospek_at,
    false AS bergabung,
    NULL::timestamp with time zone AS bergabung_at,
    s.sumber_pendaftaran,
    s.tryout_registration_id,
    s.created_at,
    s.updated_at,
    s.must_change_password
   FROM siswa s
     LEFT JOIN jenjang j ON j.id = s.jenjang_id
UNION ALL
 SELECT p.id,
    p.nama,
    p.jenis,
    p.email,
    p.password_hash,
    p.pin_hash,
    p.password_plain,
    p.pin_plain,
    p.is_active,
    p.failed_login_count,
    p.locked_until,
    p.last_login_at,
    p.kelas,
    p.sekolah,
    p.program_belajar_id,
    p.wa_orang_tua,
    p.jenjang_id,
    j.kode AS jenjang_kode,
    j.nama AS jenjang_nama,
    p.username,
    p.prospek,
    p.prospek_at,
    p.bergabung,
    p.bergabung_at,
    p.sumber_pendaftaran,
    p.tryout_registration_id,
    p.created_at,
    p.updated_at,
    p.must_change_password
   FROM prospektus p
     LEFT JOIN jenjang j ON j.id = p.jenjang_id;;
