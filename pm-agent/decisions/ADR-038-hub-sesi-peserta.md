# Decision Log — ADR-038

| Field | Isi |
|---|---|
| ID | ADR-038 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-14; `pm-agent/tasks/phase6ao-backlog.md` |

## Konteks

Login tryout selama ini terikat satu tautan slug sesi: peserta
multi-sesi harus login terpisah per tautan, dan kode klien peserta
masih menyimpan sisa alur tab sesi yang tidak aktif
(`renderSessions` stub, `continueNextSession` selalu false).
Peserta juga tidak punya cara menemukan sesi-sesinya dari halaman
utama `tryout.hanyadi.web.id`.

## Keputusan

1. **Login hub sesi-netral** — `POST /participant-account/login-hub`
   memakai kredensial peserta yang sama (termasuk lockout dan
   Turnstile bila aktif) dan membuat sesi auth dengan
   `tryout_session_id NULL` tanpa klaim `parent.read`. Sesi ini
   hanya dapat memakai endpoint participant-account (daftar sesi,
   bind, ganti password, remedial, logout) — middleware presentation
   dan portal tetap menolaknya untuk pengerjaan soal dan data portal.
2. **Daftar & bind sesi** — `GET /participant-account/sessions`
   menampilkan sesi terikat peserta (status, selesai, ringkasan bila
   visibilitas mengizinkan); `POST /participant-account/bind-session`
   mencabut sesi hub dan menerbitkan sesi terikat slug sesi tujuan.
   Klien lalu membuka URL sesi seperti alur yang sudah ada.
3. **Halaman utama tanpa slug menjadi hub** — `tryout.hanyadi.web.id/`
   tanpa slug menampilkan login hub + daftar sesi; tautan slug
   per sesi tetap berfungsi persis seperti sebelumnya, termasuk
   gerbang ganti password pertama (ADR-034) yang juga berlaku di hub.
4. **Tanpa migrasi skema dan tanpa perubahan presentation service** —
   sesi hub memakai bentuk sesi peserta tanpa tryout yang sudah
   disahkan migrasi `053` untuk portal.

## Konsekuensi

- Peserta multi-sesi cukup satu login dari halaman utama dan memilih
  sesi; tautan slug lama tetap menjadi jalan pintas yang valid.
- Daftar sesi yang tampil dibatasi keanggotaan peserta
  (`tryout_session_participants`), tidak ada enumerasi sesi publik.
- Sesi hub yang ditinggalkan tanpa bind kedaluwarsa mengikuti TTL
  refresh yang ada; bind mencabut sesi hub yang dipakai.

## Alternatif yang Dipertimbangkan

- JWT multi-sesi (klaim berisi banyak sesi): ditolak — presentation
  service dan seluruh alur pengerjaan dibangun di atas ikatan satu
  sesi yang tidak berubah; bind-saat-klik mempertahankan kontrak itu.
- Menghapus tautan slug: ditolak — tautan per sesi adalah kebutuhan
  operasional admin (dibagikan per mapel/sesi) dan tetap berguna.
