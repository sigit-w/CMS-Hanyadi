# Decision Log — ADR-026

| Field | Isi |
|---|---|
| ID | ADR-026 |
| Tanggal | 2026-12-01 |
| Pemilik | PM |
| Status | accepted — brief pemilik diterima; siap dieksekusi BE/FE/TRY/QA/DOC/REL |
| Terkait task | PM-35, BE-50, FE-47, TRY-25, QA-47, DOC-18, REL-37 |
| Melanjutkan | Fase 6ad / `REL-36` GO; `REL-34` masih open; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Pemilik meminta perubahan flow pendaftaran peserta tryout menjadi **pendaftaran mandiri oleh peserta** melalui tautan publik, bukan hanya penambahan manual oleh admin. Brief pemilik:

1. Tambah field **biaya tryout** saat pembuatan tryout di CMS.
2. Tambah field **unggah bukti pembayaran** di form pendaftaran yang diakses peserta.
3. Tambah field **URL pendaftaran** yang dibuat otomatis oleh sistem dan dapat disalin untuk dibagikan ke publik.
4. Tambah **status pembayaran** di tabel peserta tryout; admin/operator dapat mengklik tombol untuk mengonfirmasi pembayaran.
5. Setelah pembayaran dikonfirmasi, **username dan password** dapat disalin untuk dibagikan ke publik/peserta.

Keputusan pemilik atas pertanyaan klarifikasi:

- Peserta **Umum dan Peserta Didik** sama-sama boleh mendaftar mandiri.
- Setelah submit, peserta **tidak langsung masuk**; tampilkan status/kredensial, bukan auto-login.
- Tautan pendaftaran menargetkan **satu tryout (event)** yang berisi beberapa sesi.
- Pendaftaran **perlu persetujuan admin** (dalam bentuk konfirmasi pembayaran) sebelum peserta bisa login.

Pemeriksaan awal 2026-12-01:

- `tryout_events` adalah induk tryout dan menampung beberapa sesi; `tryout_participants` adalah VIEW gabungan `siswa` dan `prospektus` (`db/migrations/024`, `031`).
- Login peserta mensyaratkan baris di `tryout_session_participants`; tanpa itu login ditolak (`authRoutes.js` `loadTryoutForParticipant`, `authMiddleware.js`).
- Penambahan peserta manual oleh admin melampirkan peserta ke **semua sesi** event (`tryoutRoutes.js:602-633`).
- Kredensial peserta sudah tersimpan sebagai `username`, `password_plain`, dan `pin_plain`; username dibuat dari jenjang + digit WA (`identity.js`).
- Tryout-agent adalah aplikasi statis dengan routing segmen pertama URL sebagai slug sesi (`tryout-agent/app.js` `resolveTryoutSlug`).
- Belum ada tabel/kolom biaya, bukti bayar, status bayar, maupun token pendaftaran.

## Keputusan

1. **D1 — Fase dan gate.** Pekerjaan dicatat sebagai Fase 6ae dengan target `REL-37`. `REL-36` tetap GO, `REL-34` tetap open, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan.
2. **D2 — Biaya per tryout.** `tryout_events` mendapat `fee_amount INTEGER NOT NULL DEFAULT 0` (rupiah). Field diisi/diubah di CMS saat buat/ubah tryout; divalidasi bilangan bulat ≥ 0.
3. **D3 — URL pendaftaran otomatis.** URL publik per event memakai slug event yang sudah dibuat sistem: `https://tryout.hanyadi.web.id/daftar/{event_slug}`. CMS menampilkan URL ini di daftar tryout dengan tombol salin. Tidak ada slug pendaftaran terpisah; slug event tetap satu-satunya identitas publik.
4. **D4 — Registrasi sebagai entitas terpisah.** Dibuat tabel `tryout_registrations` (event, participant, jenis, fee, status bayar, bukti, token status, waktu konfirmasi). Satu peserta hanya punya satu registrasi per event (`UNIQUE(event_id, participant_id)`).
5. **D5 — Belum bisa login sebelum konfirmasi.** Registrasi hanya membuat peserta + baris registrasi `pending`; peserta **tidak** dilampirkan ke sesi. Konfirmasi admin yang melampirkan peserta ke seluruh sesi event sehingga login menjadi mungkin.
6. **D6 — Bukti pembayaran.** Jika `fee_amount > 0`, bukti pembayaran wajib. Format gambar (PNG/JPEG/WebP/GIF) atau PDF, maksimal mengikuti `MAX_UPLOAD_MB` (default 5 MB). File disimpan di `uploads/` dengan nama acak dan URL `/api/v1/uploads/{file}`.
7. **D7 — Form pendaftaran.** Peserta memilih jenis:
   - **Umum**: nama, sekolah, WA orang tua (8–15 digit) → PIN = digit WA, username otomatis.
   - **Didik**: nama, email, kelas, sekolah, WA orang tua, password + konfirmasi → username otomatis.
   Jenjang mengikuti jenjang event dan tidak dipilih ulang oleh peserta.
8. **D8 — Status dan kredensial.** Setelah submit, peserta melihat status "menunggu konfirmasi pembayaran" dan dapat mengecek status memakai token acak. Kredensial (username + PIN/password) hanya ditampilkan setelah status `confirmed`.
9. **D9 — Konfirmasi admin.** Di halaman Kelola Peserta, registrasi `pending` tampil bersama peserta lain dengan status bayar, tautan bukti, dan tombol **Konfirmasi**. Konfirmasi idempotent: jika sudah `confirmed`, endpoint mengembalikan kredensial tanpa menggandakan keanggotaan sesi.
10. **D10 — Tanpa auto-login.** Baik sebelum maupun sesudah konfirmasi, pendaftaran tidak membuat sesi login; peserta tetap login manual di halaman tryout memakai kredensial yang dibagikan.

## Konsekuensi

- Migrasi baru `039` menambah kolom biaya, tabel registrasi, indeks, trigger, dan memperbarui `cascade_participant_delete()`.
- Endpoint publik baru di bawah `/api/v1/public/tryout-registration/*` (tanpa auth) dan endpoint admin di `tryoutRoutes.js` (`GET /tryouts/:id/registrations`, `POST /tryouts/:id/registrations/:registrationId/confirm`).
- `GET /tryouts` dan `GET /tryouts/:id` membawa `fee_amount` dan `registration_url`.
- CMS `TryoutManagement` menambah field biaya (buat/ubah) dan kolom URL pendaftaran; `TryoutParticipantsPage` menambah status bayar, bukti, konfirmasi, dan salin kredensial.
- Tryout-agent menambah halaman `/daftar/{event_slug}`; `daftar` ditambahkan ke daftar slug terpakai agar tidak dianggap slug sesi.
- Bukti pembayaran memakai direktori upload yang sudah ada; tidak menambah service baru.

## Alternatif yang Dipertimbangkan

- **Menambahkan kolom pembayaran langsung ke `siswa`/`prospektus`.** Ditolak karena pembayaran bersifat per-event dan peserta bisa mengikuti lebih dari satu tryout.
- **Melampirkan peserta ke sesi saat registrasi lalu memblokir lewat status.** Ditolak karena login peserta sudah bergantung pada keanggotaan sesi; melampirkan hanya saat konfirmasi lebih sederhana dan aman.
- **Auto-login setelah daftar.** Ditolak pemilik (pilih "tampilkan kredensial dulu") dan bertentangan dengan gate pembayaran.
- **Verifikasi pembayaran otomatis/payment gateway.** Di luar lingkup; konfirmasi manual oleh admin/operator.
- **Slug pendaftaran terpisah.** Ditolak karena slug event sudah unik dan otomatis.
