# ADR-045 — Nama Cookie Sesi Terpisah per Aplikasi

| Field | Isi |
|---|---|
| Status | accepted — diterapkan Fase 6ay (2026-12-25) |
| Pemilik | Pemilik proyek (laporan bug: login siswa di portal menghilangkan akses admin di tab BO) |

## Konteks

Semua aplikasi (`bo`, `portal`, `tutor`, `tryout`) menulis cookie sesi dengan
nama yang sama (`access_token`/`refresh_token`) pada domain bersama
`.hanyadi.web.id`. Login di satu aplikasi menimpa cookie aplikasi lain:
admin yang login di BO lalu login sebagai siswa di portal akan dianggap
siswa saat kembali ke tab BO (dan sebaliknya).

## Keputusan

1. Nama cookie dipisah per aplikasi: BO/CMS tetap `access_token`/
   `refresh_token`; portal memakai `portal_access_token`/
   `portal_refresh_token`; tutor memakai `tutor_access_token`/
   `tutor_refresh_token`; tryout/peserta memakai `tryout_access_token`/
   `tryout_refresh_token` (termasuk presentation service).
2. Domain cookie tetap `.hanyadi.web.id` (satu aplikasi di satu subdomain;
   nama berbeda mencegah tabrakan tanpa mengubah cakupan domain).
3. Pembaca tiap aplikasi membaca nama barunya, dengan fallback membaca nama
   lama (`access_token`) agar sesi yang terbit sebelum rilis tetap berlaku
   sampai kedaluwarsa/refresh berikutnya. Logout hanya menghapus cookie
   milik aplikasinya sendiri.
4. Konsekuensi: satu browser dapat login admin (BO), siswa (portal), tutor,
   dan peserta (tryout) secara bersamaan tanpa saling menimpa.

## Dampak

- Sesi lama tetap jalan via fallback; tidak ada migrasi DB.
- Frontend tidak membaca cookie (HttpOnly) sehingga tidak ada perubahan UI.
