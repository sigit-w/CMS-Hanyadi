# Backlog Fase 6ae — Pendaftaran Mandiri Peserta Tryout (Berbayar)

| Field | Isi |
|---|---|
| Fase | 6ae |
| Tanggal | 2026-12-01 |
| ADR | `ADR-026-pendaftaran-mandiri-tryout-berbayar.md` |
| Gate target | `REL-37` (rollback ke `REL-36`) |
| Prasyarat | `REL-36` GO; migrasi terakhir `038` |

## Requirement

- **R1** — Tryout punya `fee_amount` (rupiah, ≥ 0) yang diisi saat buat/ubah tryout di CMS.
- **R2** — URL pendaftaran publik otomatis `https://tryout.hanyadi.web.id/daftar/{event_slug}` dapat disalin dari CMS.
- **R3** — Halaman publik menampilkan info tryout (nama, jenjang, jadwal, biaya) dan form pendaftaran untuk jenis Umum dan Didik.
- **R4** — Form Umum: nama, sekolah, WA orang tua → PIN dari digit WA + username otomatis. Form Didik: nama, email, kelas, sekolah, WA orang tua, password + konfirmasi → username otomatis.
- **R5** — Bukti pembayaran wajib bila biaya > 0 (gambar/PDF, ≤ 5 MB).
- **R6** — Submit membuat/memakai ulang peserta + registrasi `pending`; peserta belum dilampirkan ke sesi.
- **R7** — Setelah submit tampil status menunggu + cek status via token; kredensial hanya tampil setelah `confirmed`.
- **R8** — CMS Kelola Peserta menampilkan status bayar, bukti, tombol konfirmasi; setelah konfirmasi peserta terlampir ke semua sesi dan kredensial dapat disalin.
- **R9** — Konfirmasi idempotent.
- **R10** — Endpoint publik tanpa auth, validasi ketat, upload dibatasi; endpoint admin tetap butuh `tryouts.manage`.

## Acceptance Criteria

- **AC1** Buat tryout dengan biaya 50000 → tersimpan, tampil di daftar, URL pendaftaran dapat disalin.
- **AC2** Buka `/daftar/{slug}` → info dan form tampil; bukti wajib saat biaya > 0.
- **AC3** Submit Umum/Didik → registrasi `pending`, kredensial tersimpan, login peserta gagal sebelum konfirmasi.
- **AC4** Admin klik Konfirmasi → status `confirmed`, peserta muncul di daftar peserta tryout, kredensial dapat disalin.
- **AC5** Peserta login setelah konfirmasi → berhasil masuk ke sesi event.
- **AC6** Konfirmasi ulang tidak menggandakan keanggotaan/kredensial.
- **AC7** Endpoint admin tanpa sesi/izin → 401/403; endpoint publik tidak membocorkan data peserta lain.
- **AC8** Regresi lama tidak bertambah deviasi P0/P1.

## Breakdown Task

| Task ID | Owner | Prioritas | Dependency | Cakupan |
|---|---|---|---|---|
| PM-35 | PM | P1 | — | ADR-026, backlog 6ae, status board, README |
| BE-50 | Backend | P0 | PM-35 | Migrasi `039`; endpoint publik info/daftar/status + upload bukti; `fee_amount` di create/patch; endpoint admin list/konfirmasi; OpenAPI |
| FE-47 | Frontend | P0 | BE-50 | Field biaya create/ubah; kolom + salin URL pendaftaran; status bayar + bukti + konfirmasi + salin kredensial di Kelola Peserta |
| TRY-25 | Tryout | P0 | BE-50 | Halaman `/daftar/{slug}`, form Umum/Didik, upload bukti, status + cek status, tampil kredensial setelah confirmed |
| QA-47 | QA | P0 | BE-50, FE-47, TRY-25 | Skenario `Q6AE-01…Q6AE-10` 10/10; regresi penuh 241/257 dengan 16 deviasi lama dan 0 P0/P1 baru; cleanup fixture — done 2026-12-03 |
| DOC-18 | Dokumentasi | P1 | BE-50, FE-47 | OpenAPI, README backend/DB, laporan sistem, status board |
| REL-37 | Release | P0 | QA-47, DOC-18 | Backup pra-`039`, migrasi, build CMS, restart API, smoke, gate |

## Catatan Teknis

- `tryout_registrations.participant_id` tidak memakai FK karena peserta berasal dari VIEW gabungan; penghapusan mengikuti `cascade_participant_delete()`.
- Username harus unik lintas `siswa` + `prospektus`; bila bentrok, backend menambahkan suffix angka.
- `daftar` ditambahkan ke `TRYOUT_SLUG_RESERVED` (backend) dan `RESERVED_SLUGS` (tryout-agent).
- Konfirmasi melampirkan peserta ke seluruh sesi event, sama seperti `POST /tryouts/:id/participants`.
- Bukti bayar disajikan dari `/api/v1/uploads/{file}` yang sudah publik (UUID acak).
