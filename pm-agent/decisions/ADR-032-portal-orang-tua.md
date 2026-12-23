# Decision Log — ADR-032

| Field | Isi |
|---|---|
| ID | ADR-032 |
| Tanggal | 2026-12-22 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan setelah commit, portal orang tua dahulu) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-16 (sebagian); `pm-agent/tasks/phase6ai-backlog.md` |

## Konteks

Audit Fase 6ag mencatat belum ada permukaan untuk orang tua/wali: status
tagihan, jadwal bimbel, dan hasil tryout anak hanya dapat diketahui
lewat admin. Pemilik meminta portal orang tua dikerjakan lebih dahulu
pada batch Fase 2 berikutnya.

Auth peserta yang ada terikat sesi tryout (`loadAuth` dan presentation
middleware menolak JWT peserta tanpa sesi, refresh mati di `ends_at`
kecuali sesi rilis hasil), sehingga portal tidak bisa memakai login
tryout biasa. Akun peserta didik (`siswa`) sudah memiliki username +
password yang memang dibagikan ke orang tua (default digit WA orang
tua, dapat diganti), dan menjadi kunci relasi ke enrollment, invoice,
sesi belajar, dan attempt/submission tryout.

## Keputusan

1. **Portal statis baru** `parent-agent/` dilayani nginx sebagai
   `portal.hanyadi.web.id` (root folder repo, `/api/` proxy ke backend
   8082) — pola sama dengan `tryout.hanyadi.web.id`. Read-only: profil,
   program aktif, tagihan + status bayar + info rekening, jadwal
   bimbel (terdekat + kehadiran terakhir), ringkasan hasil tryout.
   Pembayaran/pembayaran-bukti dari portal ditunda (payment gateway
   batal per ADR-031; pencatatan pembayaran tetap admin).
2. **Login portal terpisah** — `POST /api/v1/parent/login` khusus akun
   `siswa` jenis `siswa`, dengan lockout/gagal-login yang sama seperti
   login peserta. Sesi auth dibuat dengan `tryout_session_id = NULL`
   dan klaim permission tambahan `parent.read` pada JWT. Middleware
   `requireParent` di router portal memverifikasi JWT + baris
   `auth_sessions` yang memang sesi portal, sehingga JWT tryout biasa
   (terikat sesi, tanpa `parent.read`) tertolak di semua endpoint
   portal, dan sebaliknya sesi portal tidak membuka endpoint tryout
   (muatan sesi tryout pada `loadAuth` tetap mensyaratkan ikatan sesi).
3. **Refresh khusus portal** — `POST /api/v1/parent/refresh` hanya
   memutar sesi portal (`tryout_session_id IS NULL`); refresh utama
   (`/auth/refresh`) tidak diubah perilakunya untuk sesi tryout.
4. **Hasil tryout mengikuti ADR-031** — portal menampilkan ringkasan
   hanya bila sesi mengizinkan rilis (`score`/`score_explanation` dan
   sudah waktunya); level `admin` tampil sebagai “menunggu rilis
   admin”. Detail per soal tetap melalui halaman tryout peserta.
5. **Tanpa tabel/permission CMS baru** — `parent.read` hanya klaim JWT
   login portal, bukan kode RBAC dashboard. Satu-satunya perubahan
   skema adalah migrasi `053` yang melonggarkan check constraint
   `auth_sessions_participant_tryout_check` agar sesi peserta tanpa
   ikatan tryout (portal) sah di samping bentuk tryout dan CMS yang
   sudah ada — ditemukan lewat uji integrasi QA-51 (tanpa migrasi ini
   login portal yang benar ditolak constraint). DNS
   `portal.hanyadi.web.id` ditambahkan pemilik di Cloudflare
   (CNAME ke `bo.hanyadi.web.id`, proxied); vhost dan sertifikat
   wildcard sudah disiapkan di origin.

## Konsekuensi

- Orang tua memakai kredensial peserta didik yang sama dengan login
  tryout (username + password/PIN siswa). Ini disengaja untuk v1 agar
  tidak ada provisioning akun baru; pemisahan identitas penuh
  (akun wali terpisah + relasi anak jamak) adalah pekerjaan lanjutan
  bila satu orang tua memiliki lebih dari satu anak di bimbel.
- Portal tidak dapat dipakai peserta umum/prospektus pada v1 (login
  dibatasi `jenis='siswa'`); peserta yang dikonversi menjadi siswa
  otomatis dapat masuk.

## Alternatif yang Dipertimbangkan

- Magic-link WA per tagihan/hasil: ditolak untuk v1 — portal login
  memberi satu tempat yang dapat ditemukan orang tua berulang kali.
- Memakai ulang login tryout slug: ditolak — terikat satu sesi dan
  kedaluwarsa mengikuti jadwal tryout induk.
- Portal sebagai halaman baru di frontend BO (React): ditolak —
  BO adalah CMS internal tim; portal publik harus ringan dan
  terpisah permukaan serangannya, mengikuti pola Tryout.
