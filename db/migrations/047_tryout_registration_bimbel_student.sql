-- Pendaftar tryout menyatakan apakah sudah menjadi peserta didik bimbel dan
-- pengenalnya (username siswa). Pencocokan dilakukan terhadap tabel siswa
-- memakai username + nomor WA orang tua terdaftar; bila cocok,
-- matched_siswa_id menautkan registrasi ke akun siswa yang sudah ada.
-- Idempotent: aman dijalankan ulang.

ALTER TABLE public.tryout_registrations
    ADD COLUMN IF NOT EXISTS is_bimbel_student BOOLEAN,
    ADD COLUMN IF NOT EXISTS bimbel_identifier VARCHAR(255),
    ADD COLUMN IF NOT EXISTS matched_siswa_id BIGINT REFERENCES public.siswa(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tryout_registrations_matched_siswa
    ON public.tryout_registrations (matched_siswa_id);
