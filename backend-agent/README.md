# Backend Agent — Node.js

## Fungsi

Merancang dan membangun REST API yang terhubung ke PostgreSQL `bank_soal_db`, termasuk validasi input/upload soal, pengelolaan pilihan dan kunci jawaban. Soal baru otomatis `approved`; tidak ada versi maupun readiness (ADR-004/Fase 6j).

## Peta Direktori

| Path | Fungsi |
|---|---|
| `src/config/` | Konfigurasi lingkungan, port, batas upload, pool DB |
| `src/db/` | Koneksi `pg` pool, migrasi, query helper |
| `src/routes/` | Definisi endpoint |
| `src/controllers/` | Orkestrasi request/response |
| `src/services/` | Logika bisnis soal dan sumber (tanpa readiness) |
| `src/validators/` | Validasi input, MIME, ukuran file, mapel |
| `src/middlewares/` | Error envelope, auth dasar, logging |
| `openapi/` | Kontrak API yang dipakai frontend & QA |
| `tests/` | Unit test dan integration test |

## Mapel yang Didukung

Seed awal: `MTKA`, `BIND`, `IPAS`. Kode mapel unik tepat 4 karakter `^[A-Z0-9]{4}$`; sejak Fase 6aa kode mapel dipakai bersama kode jenjang pada format lembar `LS-<KODE_MAPEL>-<SD|SMP|SMA>-<mmyy>` dengan `mmyy` UTC, contoh `LS-MTKA-SD-1126`. Endpoint CRUD memakai permission `mapels.manage` (default admin).

Fase 6t (ADR-016, histori): satu tryout dapat memuat 1–10 mapel aktif yang unik. `POST /api/v1/tryouts` menerima `mapel_codes: ["MTKA", "IPAS"]`; field lama `mapel_code` tetap diterima sebagai satu elemen dan harus sama bila keduanya dikirim. Relasi tersimpan di tabel `public.tryout_session_mapels(session_id, mapel_id)` (PK gabungan, FK cascade) yang di-backfill oleh migrasi `db/migrations/029_tryout_multi_mapel.sql`. Kolom lama `tryout_sessions.mapel_id` hanya untuk kompatibilitas pembacaan dan diisi mapel pertama. `GET /api/v1/tryouts` dan `GET /api/v1/tryouts/{id}` mengembalikan `mapels: [{ id, code, name }]` (urutan kode) beserta `mapel_id`, `mapel_code`, `mapel_name` legacy. `tryout_count` pada `GET /api/v1/mapels` dihitung dari junction. `sheet_ids` harus berasal dari mapel terpilih; soal yang dikirim langsung lewat `question_ids` harus `approved`. Untuk data baru aturan "satu tryout banyak mapel" digantikan ADR-017: payload flat tetap dipecah menjadi satu sesi per mapel.

## Kontrak Fase 6aa (ADR-023) — Jenjang Wajib

- Migrasi `034_jenjang_soal_lembar_tryout_program.sql` menambah `jenjang_id BIGINT NOT NULL` dengan FK ke `public.jenjang` pada `questions`, `question_sheets`, `tryout_events`, dan `program_belajar`. Baris lama di-backfill ke `SD` sebelum kolom menjadi wajib; `question_sheets.code` diperlebar menjadi `VARCHAR(16)` dan `v_question_catalog` menyertakan `jenjang_kode`/`jenjang_nama`.
- `POST /api/v1/questions` dan `PUT /api/v1/questions/{id}` mewajibkan `jenjang` (`SD`/`SMP`/`SMA`, alias `jenjang_kode`). `GET /api/v1/questions` menerima filter opsional `jenjang` yang memakai `j.kode`. Template CSV/XLSX memuat 19 header dengan `jenjang` tepat setelah `mapel`; header lain atau payload `content`/`questions[]` ditolak `400 VALIDATION_ERROR`.
- Kode lembar hanya `^LS-[A-Z0-9]{4}-(SD|SMP|SMA)-[0-9]{4}$`. `GET /api/v1/question-sheets/generate-code?mapel=<4 karakter>&jenjang=<SD|SMP|SMA>` memakai UTC `mmyy`; kode eksplisit pada create/update wajib cocok dan jenjangnya sama dengan `jenjang` payload. `GET /api/v1/question-sheets/question-picker` mewajibkan `jenjang`; `GET /api/v1/question-sheets` menerima filter `jenjang` opsional.
- `POST /api/v1/tryouts` mewajibkan `jenjang` dan mengabaikan field `slug` dari payload; slug induk dibangkitkan backend dari nama + ID. Setiap `sheet_ids` sesi harus berjenjang sama dengan induk; daftar/detail tryout mengembalikan `jenjang_kode`/`jenjang_nama`. CMS menampilkan kolom `Jenjang` dan tidak memakai dialog `Atur CBT` terpisah.
- `GET`/`POST`/`PUT /api/v1/program-belajar` memakai `jenjang` wajib dengan kode tiga nilai tersebut; daftar/detail mengembalikan `jenjang_kode`/`jenjang_nama`.

## Hak Akses

`GET /api/v1/permissions` mengembalikan 80 permission aktif dari tabel `permissions`. Sejak migrasi `048` (ADR-028) semua CRUD dashboard diguard granular per operasi: `GET` → `<resource>.read`, `POST` → `<resource>.create`, `PUT/PATCH` → `<resource>.update`, `DELETE` → `<resource>.delete`, selalu dengan fallback payung lama (`authorizeAny('<resource>.<op>', '<resource>.manage')`; khusus soal juga menerima `questions.write`) sehingga role lama tetap berfungsi. Resource yang dicakup: `questions` (review tetap `questions.review`), `question_sheets`, `mapels` (termasuk jenjang dan `mapel-biaya`), `participants` (siswa/prospektus; ubah password peserta memakai `users.password.write`), `program_belajar` (termasuk sub-resource mapels), `tryouts` (sesi/peserta/registrasi; ekspor berkunci tetap `tryout_questions.key_export`), `roles`, `users`, `settings` (rekening & branding; metode tagihan baca `bimbel_billing_model.read`, ubah `bimbel_billing_model.manage`), `research_queries` (`read`/`update`), serta Bimbel per area: `bimbel_tutor`, `bimbel_room`, `bimbel_schedule` (enrollment/sesi/kehadiran), `bimbel_billing` (tagihan/pembayaran/diskon/laporan), `bimbel_payout` (generate/bayar/status/rekonsiliasi) — masing-masing dengan `create/read/update/delete`. `tryout_reports.read` tetap mengguard laporan tryout dan progres siswa; endpoint auth dan endpoint publik (pendaftaran tryout, branding publik) tidak memakai permission dashboard secara desain. `admin` memiliki 79 dari 80 permission; `tryout_questions.key_export` tidak otomatis diberikan ke role mana pun, termasuk `admin`, dan harus di-assign lewat Kelola Role. Menu frontend digerbang oleh kode `.read` dengan fallback payung yang sama pada helper `can()`. Menu **Download Dok API** dan **Download Panduan Dashboard** pada section Dokumentasi di sidebar khusus pemegang `docs.read` (migrasi `049`, saat ini hanya `admin`); kedua PDF disajikan backend lewat `GET /api/v1/docs/{file}` dari folder `openapi/` pada repo — bukan file statis publik.

## Peserta Tryout

Saat membuat peserta Siswa (`jenis='siswa'`), `password` opsional. Jika kosong dan `wa_orang_tua` berisi 8–15 digit setelah formatted, sistem memakai digit WA sebagai password; jika tidak, sistem memakai default `nama depan@mmyy` (misalnya `Budi@1126`). Password dapat diganti saat pendaftaran maupun lewat reset; minimal 6 karakter.

Peserta Umum (`jenis='umum'`) dibuat dengan `nama`, `sekolah`, `wa_orang_tua`, dan `pin` opsional 8–15 digit; bila kosong, PIN = digit WA. Login memakai `username` yang dibangkitkan sistem dan `password = pin` dengan verifikasi `pin_hash` scrypt; PIN plaintext juga tersimpan di `pin_plain` untuk ditampilkan di endpoint detail. `username = [SD|SMP|SMA][4 digit (Hari_ke_dalam_tahun - 1) * 24 + Jam Asia/Jakarta][4 digit WA]`, dengan jam Asia/Jakarta dan empat digit terakhir WA. Endpoint login menerima `username` dan tetap menerima fallback `email`/`nama` untuk klien lama. Nama Umum unik tanpa memperhatikan huruf besar/kecil. Payload lama Siswa dan endpoint lama `/tryout-sessions` tetap diterima.

Fase 6p (ADR-008) menambahkan `DELETE /api/v1/tryouts/{id}/participants/{participantId}` untuk mengeluarkan peserta dari sebuah tryout. Peserta Siswa hanya kehilangan relasi `tryout_session_participants`; data siswa tidak diubah. Peserta Umum yang dikeluarkan mengalami hal yang sama dan ditandai `prospek=true`, `prospek_at` terisi, `is_active=false`, serta sesinya dicabut. Data tersebut muncul di `GET /api/v1/prospektus`. Untuk daftar peserta pada form tryout yang belum disimpan, `POST /api/v1/participants/{id}/prospek` melakukan hal yang sama tanpa memerlukan ID tryout; Siswa ditolak dengan `400`. Endpoint lama `DELETE /participants/{id}` tetap berarti nonaktifkan peserta secara global dan tidak dipakai untuk aksi tryout.

Fase 6q (ADR-009) menambahkan `POST /api/v1/tryouts/{id}/participants` dengan payload `{ "participant_ids": [1, 2] }` untuk melampirkan peserta yang sudah ada ke tryout tersimpan dari popup **Kelola Peserta**. Endpoint memakai `tryouts.manage`, menolak peserta nonaktif/prospek, dan melewati relasi yang sudah ada sehingga aman dipanggil ulang. Respons memuat `added_ids` serta daftar `participant_ids` terbaru. Tidak ada perubahan skema pada Fase 6q.

Fase 6r (ADR-010) memindahkan seluruh Peserta Umum ke `public.prospektus` dan mengganti nama tabel lama menjadi `public.siswa`; view `tryout_participants` tetap tersedia untuk kompatibilitas. Endpoint `GET /api/v1/participants/{id}/detail` menampilkan `password_plain`/`pin_plain`, `GET /api/v1/prospektus/{id}` menampilkan detail prospektus, dan `POST /api/v1/prospektus/{id}/daftar` menyalin prospektus ke `siswa` lalu menandai `bergabung=true`. Password user CMS di `contributors.password_hash` tetap scrypt dan tidak pernah dikembalikan oleh API.

Fase 6s (ADR-011), diperbarui Fase 6y (ADR-021): `POST /api/v1/auth/login` untuk Siswa/Peserta Umum wajib mengirim `tryout_slug` berupa **slug sesi** dari URL `/{slug}`; akun harus terdaftar pada sesi tersebut. Slug induk tryout ditolak dengan `401 TRYOUT_EVENT_SLUG` dan pesan meminta tautan sesi terbaru. Sesi dan JWT participant menyimpan `tryout_session_id`/`tryout_session_slug` (field `tryout_slug` lama tetap berisi slug grup untuk kompatibilitas); daftar soal serta submission dibatasi pada sesi yang terikat. `GET /api/v1/siswa` hanya mengembalikan `public.siswa`, `GET /api/v1/tryouts/{id}/participants` hanya peserta tryout, dan konversi prospektus tetap lewat `POST /api/v1/prospektus/{id}/daftar` yang dipicu eksplisit dari halaman Prospektus.

## Kontrak Fase 6u (ADR-017)

`tryout_events` adalah induk dari banyak `tryout_sessions` lewat `tryout_sessions.event_id` (FK cascade, migrasi `030`). Satu sesi tepat satu mapel karena `tryout_session_mapels` dibatasi `UNIQUE(session_id)`; kolom `tryout_sessions.mapel_id` hanya mirror legacy. `status` (`terjadwal`/`berlangsung`/`selesai`) adalah field turunan server dari `starts_at`/`ends_at`, **bukan kolom fisik**, dan tidak mengubah `is_active`.

**`POST /api/v1/tryouts`** membuat induk plus banyak sesi:

```json
{
  "jenjang": "SD",
  "name": "Tryout Contoh",
  "starts_at": "2026-11-25T08:00:00+07:00",
  "ends_at": "2026-11-25T10:00:00+07:00",
  "participant_ids": [11, 12],
  "sessions": [
    {
      "name": "Sesi MTKA",
      "mapel_code": "MTKA",
      "sheet_ids": [21],
      "cbt_enabled": true,
      "cbt_duration_minutes": 30
    },
    {
      "name": "Sesi IPAS",
      "mapel_code": "IPAS",
      "sheet_ids": [22],
      "cbt_enabled": true,
      "cbt_duration_minutes": 15,
      "cbt_max_violations": 3
    }
  ]
}
```

- Tiap elemen `sessions[]` memuat tepat satu `mapel_code` (wajib), minimal satu `sheet_ids` aktif (wajib), `name?`, `start_at?`/`end_at?` dalam rentang induk, serta `cbt_enabled`, `cbt_duration_minutes` (1–600 saat CBT), `cbt_shuffle_questions`, `cbt_shuffle_options`, `cbt_require_fullscreen`, dan `cbt_max_violations` (0–100) **per sesi**. `question_ids` dan `mapel_codes[]` di dalam sesi ditolak; mapel duplikat antarsesi ditolak; maksimal 20 sesi; `sheet_ids` harus ber-mapel sama dengan sesinya.
- Fase 6y menghapus dukungan payload flat legacy: `sessions[]` wajib berisi minimal satu sesi, dan field top-level `sheet_ids`/`question_ids`/`mapel_codes`/`session_date` ditolak. Respons `201` memuat `data.tryout` dengan `event_id` dan `sessions[]`; setiap `sessions[].slug` adalah URL peserta.
- Fase 6aa/ADR-023 menambahkan `jenjang` wajib di luar contoh historis di atas; field `slug` pada payload diabaikan karena slug induk dibangkitkan backend, dan lembar pada tiap sesi harus berjenjang sama.

**`GET /api/v1/tryouts`** mengembalikan satu baris per induk: `event_id`, `name`, `slug`, `jenjang_kode`/`jenjang_nama` (ADR-023), `starts_at`, `ends_at`, `status`, dan `sessions[]`. Field kompatibilitas `mapels[]` (agregat mapel sesi), `mapel_code`/`mapel_id`/`mapel_name` (mapel pertama), `start_at`/`end_at`, `session_id`, dan `submission_count` tetap ada. `submission_count` hanya untuk kebutuhan API/laporan/internal. **`GET /api/v1/tryouts/:id`** menerima `event_id` maupun `session_id` lama dan mengembalikan bentuk yang sama; **`GET /api/v1/tryouts/:id/sessions`** mengembalikan `{ tryout_event_id, sessions[] }`. Slug induk hanya groupings admin; URL undangan/login memakai `sessions[].slug`, slug induk ditolak jelas, dan JWT/sesi menyimpan `tryout_session_id` sebagai scope utama.

**Picker peserta:** `GET /api/v1/participants?search=`, `GET /api/v1/siswa?search=`, dan `GET /api/v1/prospektus?search=` mencari nama, email, kelas, dan sekolah (case-insensitive). Dialog Peserta Umum menampilkan siswa aktif dan prospektus aktif; ID prospektus aktif boleh dilampirkan langsung, sedangkan yang `bergabung=true` dipetakan ke ID `siswa` hasil konversi agar tidak duplikat. Guard hanya menolak peserta `is_active=false`.

**Ekspor:** `GET /api/v1/reports/tryout/export.xlsx?session_id=...&tryout_name=...` memakai permission `tryout_reports.read` dan `exceljs`. Format `.xlsx` mengikuti Fase 6v / ADR-018 (sheet `Laporan Tryout`, header dua level, grup `B|S|NILAI` per mapel); rincian ada di bagian berikutnya. Termasuk peserta yang belum submit, tanpa kunci jawaban/pembahasan, dan tanpa pemotongan `LIMIT 500`; seluruh sesi yang cocok diambil tanpa paginasi 500.

**Presentation-service (`:8083`):** `GET /api/v1/presentation/sessions` mengembalikan hanya sesi yang terikat pada URL/JWT peserta (`id`, `tryout_event_id`, `name`, `slug`, `mapel_code`, `status`, jadwal, pengaturan CBT, `completed`/`submitted`). Endpoint soal, submit-all, dan CBT menolak `session_id` selain sesi yang terikat dengan `403 Tautan tryout hanya membuka sesi yang dituju`; hanya soal sesi itu yang dimuat. Deadline attempt = `min(start_at sesi + cbt_duration_minutes, ends_at induk)` dan dikirim sebagai `effective_deadline_at`. Setelah `ends_at` induk, login/refresh ditolak 401 netral dan akses sesi aktif ditolak 410; sebelum itu peserta boleh keluar dan login lagi lewat tautan sesinya. Sesi `submitted` terkunci.

**Batasan UI CMS:** tidak ada kolom `Submission` pada tabel daftar tryout (tidak ada pengganti), tidak ada opsi `jadikan sesi aktif`, dan tidak ada kolom `Lembar` pada daftar. Fieldset pemilih lembar soal di form tetap dipertahankan untuk menyusun soal sesi. Log pelanggaran di laporan tersembunyi sampai `Lihat detail` diklik.

## Kontrak Fase 6v (ADR-018) — Filter dan Format Laporan Tryout

Fase 6v melanjutkan `REL-27`, gate `REL-28`, tanpa migrasi database dan tanpa Fase 7. Halaman `#/reports/tryout` difokuskan pada baca, filter, dan ekspor; pembuatan/aktivasi sesi tetap di halaman manajemen tryout.

### Daftar sesi untuk filter laporan

`GET /api/v1/tryout-sessions?search=<teks>&limit=<n>` — permission `tryout_reports.read`.

- `search` opsional, maksimal 128 karakter setelah trim. Pencarian memakai `ILIKE` partial (`%<teks>%`, case-insensitive) pada `tryout_events.name` (nama induk), `tryout_sessions.name` (nama sesi), `mapels.name`, dan `mapels.code`. Karakter backslash (`\`), `%`, dan `_` di-escape dengan backslash sebelum disusun menjadi pola. Kosong/null berarti tanpa filter.
- `limit` opsional, bilangan bulat positif, default `100`, maksimal `200`. Nilai bukan angka atau di luar rentang ditolak `400 VALIDATION_ERROR`.
- Sumber data: `tryout_sessions` di-join dengan `tryout_events`, `tryout_session_mapels`, dan `mapels`. Hasil diurutkan menurut `event_name`, lalu `id` sesi.
- `data.sessions[]` memuat `id`, `name`, `slug`, `session_date`, `is_active`, `submission_count`, `event_id`, `event_name`, `mapel_code`, dan `mapel_name`. `event_id` adalah `NOT NULL` dan `event_name` selalu terisi lewat join dengan induk `tryout_events`; `mapel_code`/`mapel_name` tetap boleh null bila mapel tidak tersedia. `submission_count` adalah jumlah baris `tryout_submissions`, bukan jumlah peserta.

### Ekspor XLSX dengan filter

`GET /api/v1/reports/tryout/export.xlsx?session_id=<id>&tryout_name=<teks>` — permission `tryout_reports.read` tidak diubah.

- `session_id` opsional (integer): membatasi ekspor pada satu sesi.
- `tryout_name` opsional, maksimal 128 karakter: `ILIKE` case-insensitive/partial terhadap `coalesce(tryout_events.name, tryout_sessions.name)`, dengan escape backslash/`%`/`_` yang sama seperti pada `search`. Bila `session_id` dan `tryout_name` keduanya diisi, keduanya digabung dengan `AND`.
- Kesalahan validasi mengembalikan `400 VALIDATION_ERROR`; tanpa keduanya, seluruh sesi diekspor.
- `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`. `Content-Disposition: attachment; filename="laporan-tryout-<event_slug>-<session_slug>.xlsx"` bila salah satu filter dipakai dan slug tersedia, jika tidak `laporan-tryout-semua.xlsx`. Nama file dengan demikian mencerminkan filter aktif.

### Format file XLSX

Satu worksheet bernama `Laporan Tryout`:

- Baris 1: `HASIL TRYOUT <NAMA TRYOUT>` (huruf besar). Sejak ADR-019/Fase 6w, baris 2–3 tidak lagi memuat `NEW PRIMAGAMA YOGYAKARTA` atau tanggal berformat `id-ID` dari `event_starts_at`/`session_date`.
- Baris 6–7: header dua level. Kolom A–E digabung vertikal menjadi `NO`, `NAMA SISWA`, `USER`, `ASAL SEKOLAH`, `WAKTU`. Setiap mapel membentuk grup tiga kolom: baris 6 berisi nama mapel dinamis (huruf besar; dari `mapel_name` atau `mapel_code`, bukan hardcode), baris 7 berisi `B`, `S`, `NILAI`. Grup ditutup kolom gabungan `TOTAL`, `RATA-RATA`, dan `RANKING`.
- Data mulai baris 8, satu baris per peserta. `WAKTU` = `YYYY-MM-DD HH:mm:ss` zona Asia/Jakarta dari `max(submitted_at)` submission peserta dalam filter, atau `-` bila belum submit. Urutan: `TOTAL` menurun, lalu `NILAI` tiap mapel menurun sesuai urutan grup, lalu `WAKTU` menaik, lalu nama menurut locale `id-ID`. `NILAI = 100 × B / (B + S)` (2 desimal, `0` bila tanpa jawaban), `TOTAL` adalah jumlah `NILAI`, `RATA-RATA = TOTAL / jumlah grup mapel`, dan `RANKING` adalah posisi setelah pengurutan.
- Setelah satu baris kosong, catatan kaki: `KETERANGAN :`, `1. Nilai di atas adalah nilai MURNI HASIL TRYOUT`, `2. B = Jumlah benar, S = jumlah salah`, `3. Nilai diurutkan berdasar :`, `- Jumlah nilai`, `- Nilai <mapel>` untuk setiap grup, dan `- Waktu`. Statistik `MAKSIMAL`, `MINIMAL`, `RATA-RATA` per mapel ditulis pada kolom `NILAI` masing-masing. Baris tanda tangan `Yogyakarta, <tanggal id-ID>` dan `New Primagama Yogyakarta` sudah dihapus oleh ADR-019.
- File tidak memuat kunci jawaban atau pembahasan. Tabel di layar CMS tetap 7 kolom Fase 6u (`Nama`, `Sekolah`, `Mapel`, `Jumlah Soal`, `Benar`, `Salah`, `Nilai`); format XLSX ini belum dipakai untuk tampilan layar.

### Kompatibilitas

`POST /api/v1/tryout-sessions` dan `PATCH /api/v1/tryout-sessions/{id}/activate` tetap dipertahankan untuk klien lama. Payload `POST /api/v1/tryout-sessions` wajib membawa `event_id` yang valid (alias `eventId` diterima). Section **Buat Sesi Tryout** dan **Sesi Tersedia** beserta checkbox `Jadikan sesi aktif` dan tombol `Aktifkan` sudah dihapus dari halaman laporan; operasi tulis pindah ke manajemen tryout. Gate regresi `REL-24`–`REL-27` (401 netral, debounce violation, submit global per sesi, laporan 7 kolom, log tersembunyi) tidak boleh berubah.

## Kontrak Fase 6w (ADR-019) — Jenjang dan Kredensial Peserta

- Migrasi `031` menambah tabel `public.jenjang` dengan seed `SD`, `SMP`, `SMA` serta kolom `jenjang_id`/`username` pada `siswa` dan `prospektus` (view `tryout_participants` mengikuti). Jenjang dikelola lewat `GET`/`POST /api/v1/jenjangs`, `PUT`/`DELETE /api/v1/jenjangs/{id}` dengan permission `mapels.manage`; jenjang yang masih dipakai peserta tidak bisa dihapus.
- `jenjang_id` wajib saat membuat Siswa maupun Peserta Umum. `GET /api/v1/siswa`, `/participants`, dan `/prospektus` menerima filter opsional `jenjang_id`. `username` dibangkitkan otomatis dari kode jenjang, jam Asia/Jakarta, dan empat digit WA, lalu tampil di detail peserta/prospektus.
- PIN/WA divalidasi 8–15 digit setelah pembersihan karakter. Login participant memakai `username` dan `password`, dengan fallback `email`/`nama` untuk payload lama; menu CMS `tryout-agent` setelah login mengarah ke `#/mapels`.
- Ekspor XLSX laporan hanya membatasi tryout yang dipilih lewat dropdown/popup dan tidak memuat `NEW PRIMAGAMA YOGYAKARTA`, tanggal identitas, maupun baris tanda tangan. `WAKTU` memakai `YYYY-MM-DD HH:mm:ss` Asia/Jakarta dari submission terakhir.

## Kontrak Fase 6x (ADR-020) — Edit Tryout dan Ekspor Soal PDF

- `PATCH /api/v1/tryouts/{id}` dengan permission `tryouts.manage` hanya menerima `name`, `starts_at`, dan `ends_at`; `slug`/URL tidak berubah, sesi/mapel/peserta tidak diubah, lembar soal hanya dibaca, dan JWT peserta lama tetap valid. Endpoint tersedia untuk semua status turunan (`terjadwal`, `berlangsung`, `selesai`).
- `GET /api/v1/tryouts/{id}/questions.zip` memakai permission `tryouts.manage`; `GET /api/v1/tryouts/{id}/questions-with-keys.zip` memakai permission baru `tryout_questions.key_export` dari migrasi `032`. Keduanya mengembalikan satu `application/zip` per klik, berisi satu PDF per sesi tryout.
- PDF dibangkitkan internal oleh `backend-agent/src/tryoutExport.js` tanpa dependency baru. Setiap PDF memuat `nama lembar soal`, `kode lembar soal`, `mapel`, dan `keterangan`; varian kunci juga menyertakan kunci jawaban dari `question_options.is_correct`. File tidak pernah membocorkan kunci pada varian `questions.zip`.

## Kontrak Fase 6ad (ADR-025) — Ringkasan Picker dan PDF Lembar Soal

- `GET /api/v1/question-sheets/question-picker` mengembalikan field `difficulty`, `has_answer_key`, `source_type`, `source_label`, `usage_count`, dan `sheets` dari `attachQuestionSheets()`. `usage_count` dan `sheets` hanya menghitung lembar aktif non-arsip; filter, `total`, dan pagination tetap berasal dari query yang sama.
- `GET /api/v1/question-sheets/{id}/questions.pdf` memakai permission `question_sheets.manage` dan menghasilkan satu file langsung dengan `Content-Type: application/pdf` serta `Content-Disposition: attachment; filename="<slug/kode/nama lembar>.pdf"`. Karena skema tidak memiliki `slug`, nama file memakai `code` lembar lalu fallback `name`. Isi PDF hanya header lembar dan soal berurutan; tidak ada `Kunci jawaban:` maupun `Pembahasan:`.
- `backend-agent/src/tryoutExport.js` memakai helper renderer yang sama untuk PDF tryout `soal`, tryout `soal + kunci`, dan PDF lembar soal: margin, leading, word-wrap, page break, serta indentasi opsi/pernyataan. Pengemasan ZIP dan permission `tryout_questions.key_export` tidak berubah; tidak ada dependency PDF/ZIP baru.

## Kontrak Fase 6z (ADR-022) — Daftar Soal, Impor CSV/XLSX, dan Peserta Umum

- `GET /api/v1/questions` dan `GET /api/v1/questions/{id}` mengembalikan `usage_count` berupa jumlah lembar soal aktif yang memuat soal tersebut. Lembar terarsip atau dihapus tidak dihitung.
- `POST /api/v1/import` hanya menerima multipart `file` dengan ekstensi/MIME `.csv` atau `.xlsx`. Payload `content`, `questions[]`, JSON, TXT, dan MIME lain ditolak `400 VALIDATION_ERROR`. Parser memakai `exceljs` untuk XLSX dan normalisasi header yang sama untuk kedua format.
- Template unduhan tersedia dalam dua file valid: `templates/template-soal.csv` dan `templates/template-soal.xlsx`; keduanya berisi contoh `multiple_choice`, `multiple_answer`, `true_false`, `true_false_single`, dan `short_answer` dengan 19 header identik.
- Endpoint daftar/detail `siswa`, `participants`, `prospektus`, dan `/tryouts/{id}/participants` yang dilindungi `tryouts.manage` menyertakan `username` berdampingan dengan `password_plain` atau `pin_plain`; UI menyediakan satu tombol copy yang ikut menyalin `nama`. Hash tidak pernah dikirim, kredensial tidak muncul di endpoint peserta/publik, dan user CMS tidak terpengaruh.
- Menu dan halaman CMS memakai label `Peserta Umum` pada `#/tryouts/peserta-umum`; rute lama `#/tryouts/prospektus` tetap menjadi alias redirect. Tidak ada migrasi database pada Fase 6z.

## Kontrak Fase 6ab — Antrean Review Soal Riset Agent

- `POST /api/v1/research-submissions` memakai permission `research_submissions.create` dan menyimpan draft berstatus `need_review` di `public.research_submissions`. Body mengikuti validasi soal yang sama dengan `POST /questions`, plus `external_ref`, `source_url`, dan `metadata` opsional. `external_ref` unik per `source_system='n8n'` sehingga pengiriman ulang ditolak `409`.
- `GET /research-submissions`, `GET /research-submissions/{id}`, `POST /{id}/approve`, dan `POST /{id}/reject` memakai permission `questions.review`. `GET /research-submissions` menampilkan satu antrean gabungan draft `n8n` dan `manual` yang dibedakan lewat `source_system`. Approve membuat soal `approved` lewat `insertQuestion()` dalam satu transaksi lalu mengisi `question_id`; reject hanya mencatat keputusan dan tidak membuat soal.
- Draft tidak pernah ditulis ke `questions` sebelum approve, sehingga picker lembar soal dan presentation-service tidak perlu diubah.
- `PUT /research-submissions/{id}` memakai permission `questions.update`/`questions.review`/`questions.create` dan hanya mengedit draft berstatus `need_review`. Body mengikuti validasi soal yang sama (JSON, atau `multipart/form-data` dengan field `payload` JSON + file `image` untuk mengganti gambar). `source_system` tidak berubah saat edit; file gambar lama tidak dihapus otomatis.

## Kontrak Fase 6c — Konfigurasi Query Research Agent

- `GET /api/v1/research-query-config` memakai permission `research_queries.read` dan mengembalikan `queries` sebagai array, `mapel`, `jenjang`, `max_questions`, serta jejak `updated_by`/`updated_at`. Endpoint ini dipakai n8n dengan akun service `research_agent` yang sudah ada.
- `PUT /api/v1/research-query-config` memakai permission `research_queries.manage` (admin CMS). `queries` boleh array atau string yang dipisah `|`/baris baru; maksimal 10 query unik @300 karakter, total 4000 karakter. `mapel` dan `jenjang` divalidasi terhadap data aktif, `max_questions` 1–10.
- Konfigurasi disimpan sebagai baris singleton `research_query_config.id = 1`. Nilai `RESEARCH_QUERY`, `DEFAULT_MAPEL`, `DEFAULT_JENJANG`, dan `MAX_QUESTIONS` di `/etc/n8n.env` tetap dipakai hanya sebagai fallback bila endpoint CMS gagal dihubungi.

## Kontrak Fase 6d — Soft Limit Research Agent

- `POST /api/v1/research-agent-usage/start` memesan satu siklus bulan berjalan dan mengembalikan konfigurasi aktif. Permintaan ditolak lewat `allowed=false` bila `is_enabled=false` atau `runs >= max_runs_per_month`; permission yang dipakai `research_submissions.create`.
- `POST /api/v1/research-agent-usage/finish` menambah `searches` dan `questions` yang benar-benar terjadi ke ledger bulanan. `GET /api/v1/research-agent-usage` dipakai admin (`research_queries.manage`) untuk menampilkan sisa kuota di CMS.
- Batas efektif per siklus: `max_searches` (1–5), `max_results_per_query` (1–10), `max_questions` (1–10), dan `max_output_tokens` (300–12000) untuk request LLM OpenAI-compatible/OpenRouter. Ini melengkapi hard limit yang diatur di dashboard Tavily dan OpenRouter.

## Kontrak Fase 6ac (ADR-024) — Tipe Baru, Draft Manual, dan Filter

- Tipe `true_false_single` (**Benar/Salah (1 Jawaban)**) memakai tepat dua `question_options` (`A = Benar`, `B = Salah`) dan tepat satu `correct_keys` berisi `A`/`B`, tanpa `statements`. Tipe `true_false` tetap **Benar/Salah (Multi Pernyataan)** dengan 1–5 pernyataan; tidak ada rename, tidak ada perubahan makna, dan tidak ada konversi data lama. Pada template impor, baris contoh memakai `option_a=Benar`, `option_b=Salah`, `correct_keys=A`, dan kolom `statement_*` kosong; label `Benar`/`Salah` hanya teks opsi dan importer menerjemahkannya ke kunci `A`/`B`.
- `POST /api/v1/question-drafts` dipakai form **Buat Soal** (Fase 6ac/BE-48). Guard memakai `questions.create` atau permission baru yang eksplisit, **bukan** `research_submissions.create` milik agent. Draft ditulis ke `public.research_submissions` dengan `source_system='manual'` dan `status='need_review'`; field soal mengikuti validasi `POST /questions`. `external_ref` opsional dan keunikan indeks dijaga per `source_system`, sehingga draft manual tidak bertabrakan dengan draft `n8n`. Draft lolos dipromosikan lewat tombol review yang memanggil `insertQuestion()` ke `questions` berstatus `approved`; draft ditolak menjadi `rejected`.
- `POST /api/v1/question-drafts` hanya menerima JSON tanpa gambar. `multipart/form-data` atau field `image`/`image_url`/`imageUrl`/`file`/`files` ditolak **sebelum** draft dibuat dengan kode `IMAGE_UPLOAD_NOT_SUPPORTED` (HTTP 400), bukan `VALIDATION_ERROR`. Draft manual tidak menyimpan atau meneruskan `image_url`; approve membuat soal dari payload tervalidasi tanpa gambar. Untuk soal bergambar, gunakan `POST /api/v1/questions`.
- `GET /api/v1/questions?usage=unused|used` memfilter di server: `used` berarti `usage_count > 0`, `unused` berarti `usage_count = 0`, dengan `usage_count` dihitung dari `question_sheet_questions` yang bergabung ke `question_sheets` ber-`archived = false`. Filter yang sama dipakai untuk query daftar dan count sehingga pagination tidak bergeser.
- `GET /api/v1/question-sheets` menerima parameter `name` dengan pencarian `ILIKE`, dapat digabung dengan `jenjang` dan `mapel`; list dan count memakai filter yang identik.
- Impor CSV/XLSX **belum** masuk antrean review pada Fase 6ac: `POST /api/v1/import` masih membuat soal `approved` langsung. Hanya form Buat Soal yang memakai draft manual `need_review`; n8n tetap mengirim `POST /api/v1/research-submissions` dengan `source_system='n8n'`.

## Jenis Soal

`question_type` yang didukung: `multiple_choice`, `true_false`, `true_false_single`, `multiple_answer`, `short_answer`, `essay`. Untuk `multiple_answer`, kirim `correct_keys` berisi minimal satu kunci opsi (boleh lebih dari satu), misalnya `["B"]` atau `["B", "D"]`; `correct_key` tetap diisi otomatis dengan kunci pertama untuk kompatibilitas lama. Kunci yang sama tidak boleh duplikat dan harus cocok dengan opsi yang tersedia. Importer CSV/XLSX juga menerima `Jawaban: B,D`.

Untuk `true_false`, kirim `statements: [{ "text": "...", "is_correct": true|false, "explanation": "..." }]` dengan 1–5 pernyataan; `stem`/`image_url` adalah cerita bersama. Tidak pakai `options`/`correct_keys`. Semua pernyataan benar membuat soal bernilai benar. Endpoint peserta tidak mengirim `is_correct`; submit memakai `answers: [{ "statement_id": 123, "value": true|false }]`. Laporan tryout menyertakan `statement_details` per submission.

Untuk `true_false_single` (**Benar/Salah (1 Jawaban)**), kirim `options: [{ "key": "A", "content": "Benar" }, { "key": "B", "content": "Salah" }]` dan tepat satu `correct_keys` berisi `A` atau `B`. Label `Benar`/`Salah` hanya dipakai sebagai teks opsi; importer CSV/XLSX menerjemahkannya ke kunci `A`/`B` berdasarkan isi `option_a`/`option_b`. Jangan kirim `statements`. Tipe ini memakai tabel `question_options` yang sama dengan pilihan ganda dan tidak menambah tabel baru.

Mode CBT (ADR-013) diaktifkan per tryout lewat `POST /api/v1/tryouts` atau `PATCH /api/v1/tryouts/{id}/cbt` dengan `cbt_enabled`, `cbt_duration_minutes` (1–600, wajib saat aktif), `cbt_shuffle_questions`, `cbt_shuffle_options`, `cbt_require_fullscreen`, dan `cbt_max_violations` (0–100). `GET /api/v1/tryouts` dan `GET /api/v1/tryouts/{id}` mengembalikan pengaturan tersebut. `GET /api/v1/reports/tryout` kini juga mengembalikan `attempts` (dari `v_cbt_attempt_report`) dan `violations`; keduanya hanya untuk admin. Endpoint penyajian peserta tidak pernah mengembalikan skor atau kunci.

## Aturan Implementasi

- Kontrak API ditulis di `openapi/` sebelum endpoint diimplementasikan.
- Semua query memakai parameterized statement; dilarang concat SQL.
- Pool koneksi maksimal 5, `statement_timeout` 5 detik.
- Upload maksimal 5MB, whitelist MIME, nama file disanitasi, path relatif.
- Error envelope: `{ ok: false, error: { code, message, status } }`.
- Kunci jawaban harus konsisten dengan `question_options.is_correct`; untuk multi-jawaban, semua `correct_keys` ditandai benar.
- Simpan kredensial di `.env` mode 600; jangan commit secret.

## Kontrak Fase 6j (ADR-004)

- Soal baru manual/import langsung `approved`; `draft` dan `review` ditolak, migrasi `015` merapikan data lama.
- Tanpa parameter `version`/`ready_version` dan tanpa field `readiness` pada respons; endpoint versi/readiness/varian mengembalikan 404.
- Daftar soal memakai `page`/`limit=20` dengan `pagination: { page, limit, total }`; stem tidak ditebalkan.
- Sumber konten penyajian: `questions` + `question_options` + `answer_keys`, bukan varian/readiness.

## Task Fase 3

Lihat `docs/phase3-tasks.md` rentang `BE-01` sampai `BE-09` (arsip Fase 3).

## Fase 6ah (2026-12-22)

- `PATCH /api/v1/tryouts/:id/result-visibility` mengatur level hasil peserta (`admin` default, `score`, `score_explanation`) + `result_release_at` opsional untuk semua sesi tryout; create tryout menerima field yang sama di level tryout/sesi.
- `GET /api/v1/tryout-gradings` dan `PUT /api/v1/tryout-gradings/:submissionId` (permission `tryout_grading.manage`) untuk antrean dan penilaian manual esai/jawaban singkat.
- Presentation: esai berstatus `pending` sampai dinilai manual; `GET /api/v1/presentation/result` mengembalikan hasil sesuai level visibilitas sesi (denominator skor = jawaban yang sudah dinilai).
- Laporan tryout/progres tidak menghitung submission `pending` sebagai jawaban salah.

## Fase 6ai (2026-12-22/23) — Portal Orang Tua

- Router baru `parentRoutes.js` terpasang di `/api/v1/parent`: `POST /login` (akun `siswa` jenis `siswa`, lockout sama seperti login peserta; sesi portal `tryout_session_id IS NULL` + klaim `parent.read`), `POST /refresh` dan `POST /logout` khusus sesi portal, serta `GET /me` (profil + program), `GET /invoices` (tagihan + info rekening), `GET /schedules` (jadwal + kehadiran siswa), `GET /results` (ringkasan mengikuti visibilitas hasil ADR-031). JWT tryout biasa ditolak (403) di semua endpoint portal.
- Frontend statis di `parent-agent/` dilayani nginx sebagai `portal.hanyadi.web.id` (read-only).

## Fase 6aj (2026-12-23) — Topik & Analisis Soal

- `questions.topic` dapat diisi lewat buat soal manual/edit soal (`topic`/`topik`) dan kolom opsional `topik` pada impor CSV/XLSX (template diperbarui, file lama tetap diterima).
- `GET /api/v1/reports/question-analysis` dan `GET /api/v1/reports/question-analysis/:id`: akurasi hanya dari submission dinilai, pemakaian lembar aktif, daya beda sederhana (selisih skor total kelompok benar vs salah), distribusi pilihan pengecoh PG dan akurasi per pernyataan TF. Guard `questions.read`/`questions.write`/`tryout_reports.read`.

## Fase 6ak (2026-12-23) — Keamanan Kredensial Peserta

- Password/PIN awal peserta dibuat acak (bukan digit WA) untuk akun baru, konversi, dan konfirmasi registrasi mandiri; semua akun berkredensial (termasuk hasil reset admin) diset `must_change_password=true` (migrasi `055`).
- `POST /api/v1/participant-account/change-password` menerima sesi peserta tryout maupun portal, memverifikasi kredensial aktif, mewajibkan password baru minimal 8 karakter, lalu menghapus `password_plain`/`pin_plain`.
- Login pertama peserta di Tryout dan Portal menampilkan gerbang ganti password; presentation service menolak start/submit dan endpoint data portal menolak dengan `403 PASSWORD_CHANGE_REQUIRED` selama flag aktif.
- Anti-bot pendaftaran publik: honeypot + waktu isi minimum; verifikasi Cloudflare Turnstile pada registrasi publik, login peserta, dan login portal bila `TURNSTILE_SECRET_KEY` di-set di env (site key diekspos lewat info registrasi/branding). Tanpa kunci, Turnstile tidak aktif.

## Fase 6al (2026-12-23) — Remedial Adaptif

- Service `remedial.js`: topik lemah dari submission dinilai (akurasi <60%, maks. 3 topik), rekomendasi soal approved belum dikerjakan peserta, pembuatan event/sesi remedial non-CBT 7 hari per mapel dengan `result_visibility='score_explanation'`.
- `GET /reports/student-progress/remedial` + `POST /reports/student-progress/remedial/assign` (BO Progres Siswa) dan `POST /participant-account/remedial` (peserta/portal membuat untuk dirinya sendiri).

## Fase 6am (2026-12-23) — Audit Log

- Tabel append-only `audit_logs` (migrasi `056`) mencatat aksi sensitif lewat helper `logAudit`: diskon & pembayaran invoice, status/bayar payout, konfirmasi/tolak registrasi tryout, approve/reject draft riset, reset password peserta, update permission role, dan ganti password peserta. Kredensial tidak pernah dicatat.
- `GET /api/v1/audit-logs` (guard `reports.read`, filter aksi/aktor/tanggal) dan halaman Log Aktivitas di BO (grup Setting).

## Fase 6an (2026-12-23) — Rekap Kehadiran

- `GET /api/v1/bimbel/reports/student-attendance?siswa_id=` (guard jadwal bimbel): total kehadiran siswa per status, persentase, rincian per program, dan sesi terakhir. Kartu rekap tampil di halaman Sesi & Jadwal BO.
- BO memakai code-split per halaman (lazy) + chunk vendor; aset Tryout/Portal dibangun ber-hash ke `dist/` oleh `npm run build` di folder masing-masing (nginx menyajikan `dist/` dengan cache immutable) — lihat README di `tryout-agent/` dan `parent-agent/`.

## Fase 6ao (2026-12-23) — Hub Sesi Peserta

- `POST /api/v1/participant-account/login-hub` membuat sesi peserta sesi-netral (tanpa klaim portal), `GET /participant-account/sessions` mendaftar sesi terikat peserta, `POST /participant-account/bind-session` mencabut sesi hub dan menerbitkan sesi terikat slug tujuan, `POST /participant-account/logout` mencabut sesi yang dipakai.
- Halaman utama Tryout tanpa slug kini menjadi hub: login → daftar sesi → klik sesi membuka tautan sesi seperti biasa. Gerbang wajib ganti password berlaku juga di hub (daftar/bind tertutup 403 `PASSWORD_CHANGE_REQUIRED` sampai diganti).

## Fase 6ap (2026-12-23) — Stimulus Soal

- Kolom `questions.stimulus` (migrasi `057`): teks stimulus bersama untuk kelompok soal, dapat diisi lewat form manual/edit BO dan kolom opsional `stimulus` pada impor (template diperbarui).
- Stimulus tampil sebagai blok terpisah di atas stem pada Tryout (CBT & non-CBT) dan panel hasil, ikut payload presentation service, serta tercetak sebelum stem pada PDF unduhan (soal, soal+kunci, lembar).

## Fase 6ar (2026-12-23) — Wali Multi-Anak di Portal

- Sesi portal menyelesaikan anak efektif per request: header `x-child-id` divalidasi ke keluarga WA orang tua yang sama (normalisasi digit, prefiks `+62` = `0`); tanpa header memakai pemilik sesi. Semua endpoint data portal memakai anak efektif dan `GET /parent/me` menyertakan daftar `children`.

## Fase 6as (2026-12-23) — Meeting URL & Feed iCal

- `bimbel_sessions.meeting_url` (migrasi `058`) dapat diisi pada form sesi manual BO, mewarisi duplikasi sesi, dan tampil di jadwal portal serta kalender sesi.
- `GET /api/v1/parent/calendar-link` (sesi portal) menerbitkan URL feed iCal bertoken HMAC per anak efektif; `GET /api/v1/parent/calendar.ics` menyajikan VCALENDAR 90 hari ke depan untuk langganan Google/Apple/Outlook tanpa OAuth. Sinkronisasi Google dua arah tetap menunggu kredensial pemilik.

## Fase 6at (2026-12-23) — Outbox WhatsApp

- Tabel `notification_outbox` (migrasi `059`) + `waNotify.js`: `enqueueWhatsApp` (normalisasi nomor ke format `62…`) dan `processWhatsAppOutbox` (POST `{to, body}` Bearer ke `${WA_API_BASE_URL}${WA_API_PATH}`; `WA_API_PATH` bawaan `/messages` — sesuaikan dengan path kirim provider Anda, mis. `/send` — Fase 6ay). Tanpa env `WA_API_BASE_URL`/`WA_API_TOKEN`, proses menandai baris `dry_run` dan tidak ada pesan terkirim — isi kedua env di service backend untuk mengaktifkan provider apa pun yang kompatibel kontrak itu.
- Pemicu: konfirmasi registrasi tryout untuk akun baru (pesan kredensial) dan generate tagihan bulanan (pengingat). Endpoint `GET /notifications/outbox` + `POST /notifications/process` (guard `reports.read`) dan halaman Antrean WhatsApp di BO.

## Fase 6au (2026-12-23) — Portal Tutor

- Kredensial tutor opsional pada tabel `tutors` (`username` unik, `password_hash`, `must_change_password`, lockout; migrasi `060`) diatur dari form Tutor BO; sesi memakai tabel terpisah `tutor_sessions` dengan JWT `account_type='tutor'`.
- Router `/api/v1/tutor`: `POST /login`, `/refresh`, `/logout`, `/change-password`, `GET /me`, `GET /schedules`, `GET /payouts` — hanya data tutor pemilik sesi; data jadwal/payout tertutup gerbang wajib ganti password. Frontend statis di `tutor-agent/` (`tutor.hanyadi.web.id`, DNS oleh pemilik).

## Fase 6aw (2026-12-24) — Picker Siswa Progres

- `GET /reports/student-progress/students` kini membatasi hasil ke 25 siswa pertama; ketikan di picker Progres Siswa diteruskan ke pencarian server yang sama (debounce), dan siswa terpilih tetap disematkan pada pilihan walau tak ada di hasil filter terbaru.

## Fase 6ay (2026-12-25) — Isolasi Cookie Sesi per Aplikasi (ADR-045)

- BO/CMS tetap memakai cookie `access_token`/`refresh_token`; portal memakai `portal_access_token`/`portal_refresh_token`, tutor memakai `tutor_access_token`/`tutor_refresh_token`, tryout/peserta memakai `tryout_access_token`/`tryout_refresh_token` (termasuk presentation service). Semua pembaca menerima fallback nama lama agar sesi sebelum rilis tetap berlaku sampai refresh berikutnya. Login di satu aplikasi tidak lagi menimpa sesi aplikasi lain pada domain `.hanyadi.web.id` yang sama. Endpoint bersama `/auth/refresh` dan `/auth/logout` menerima header `x-auth-scope: tryout` dari aplikasi tryout.

## Fase 6az (2026-12-25) — Topik Lemah per Mapel & Progres Portal

- Respons progres siswa (`GET /reports/student-progress`) kini menyertakan `weak_topics` dan `weak_topics_by_mapel`: seluruh topik berakurasi <60% (dinilai, `v1`, topik terisi, minimal 2 soal — definisi sama dengan remedial) dikelompokkan per mapel, terlemah lebih dulu; ekspor XLSX mendapat seksi "TOPIK PERLU DITINGKATKAN PER MAPEL".
- Endpoint baru `GET /parent/progress` untuk portal orang tua: progres tryout anak efektif dengan pembedaan `kind` = `terdaftar` (enrollment bimbel aktif — disertai `extras` berisi program aktif, rekap kehadiran per status, dan ringkasan tagihan terbuka) atau `tryout_saja` (tanpa enrollment aktif — `extras` null, progres tryout tetap tersedia).

## Fase 6bb (2026-12-25) — Dashboard Beranda (AUD-08)

- Endpoint baru `GET /dashboard/summary` (login CMS): widget agregat yang hanya disertakan untuk area yang permission-nya dimiliki pengguna — `sessions_today` (sesi bimbel hari ini + daftarnya), `registrations_pending`, `need_review`, `grading_pending`, `invoices_due` (jatuh tempo ≤7 hari + total sisa), `payouts_unpaid`. Halaman Beranda BO kini menjadi tujuan default (`#/`); sidebar menampilkan badge jumlah pada menu terkait.

## Fase 6be (2026-12-25) — Rapor PDF Portal & Slip Fee Tutor (AUD-16 lanjutan)

- `GET /parent/report.pdf?period=YYYY-MM` (sesi portal): rapor PDF bulanan — identitas & jenis siswa, aktivitas tryout periode ini (angka skor hanya untuk sesi yang lolos visibilitas/perilisan ADR-031), penguasaan & topik lemah keseluruhan, dan untuk siswa terdaftar: program aktif, kehadiran bulan itu, tagihan periode itu. Pemilih bulan + tombol unduh ada di panel Progres Belajar portal.
- `GET /tutor/payouts/:id/slip.pdf` (sesi tutor): slip fee satu payout milik tutor sendiri (404 untuk payout tutor lain) berisi periode, mode fee, sesi terlaksana, nominal/terbayar/sisa, status, dan riwayat pembayaran; tautan per payout ada di portal tutor.
- Kedua PDF dibangun dengan `exportHelpers.buildPdf` yang sudah ada. Semua respons PDF terproteksi (rapor, slip, dokumen `/docs`) kini mengirim `Cache-Control: private, no-store` — respons pertama sebelum perbaikan sempat ter-cache edge CDN (TTL bawaan `.pdf`) dan terverifikasi kemudian BYPASS; tautan unduh frontend memakai penanda `&v=2`.

## Pembaruan Desember 2026 — Staging, Cookie, dan Pembatasan Respons Tutor

- **Pemisahan lingkungan**: backend yang sama dijalankan sebagai dua service systemd (production port 8082, staging port 8182) dengan database terpisah (`bank_soal_db` vs `bank_soal_staging_db`). Detail operasional: `../docs/staging-production.md`.
- **Prefix cookie per lingkungan**: `AUTH_COOKIE_PREFIX` (opsional; hanya `[a-z0-9_]`, otomatis memakai akhiran `_`) memberi awalan pada semua nama cookie sesi — mis. `stg_access_token`, `stg_portal_access_token`, `stg_tutor_access_token`, `stg_tryout_access_token` di staging. Kosong (production) mempertahankan nama lama. Pembacaan cookie di semua jalur (middleware, auth, parent, tutor, participant) memakai nama berprefix yang sama.
- **`PUBLIC_TRYOUT_BASE_URL`**: URL publik aplikasi tryout yang dipakai tautan registrasi, remedial, dan pesan kredensial; wajib diisi per lingkungan (staging: `https://staging-tryout.hanyadi.web.id`).
- **Refresh token**: semua jalur rotasi kini menyimpan `hashToken(nextRefresh)` (sebelumnya portal orang tua dan tutor menyimpan token mentah sehingga refresh kedua gagal).
- **Respons tutor dibatasi**: daftar/detail/buat/ubah tutor hanya mengembalikan kolom `id, name, email, phone, notes, is_active, fee_mode, fee_amount, per_session_rate, created_at, updated_at, username, must_change_password` — tidak ada `password_hash`/`failed_login_count`/`locked_until`.
- **Presentation service mengikuti prefix cookie**: `presentation-service/src/auth.js` membaca `AUTH_COOKIE_PREFIX` dengan pola yang sama dan selalu menerima nama lama sebagai fallback, sehingga login peserta (cookie `tryout_*`) dikenali juga oleh presentation service di staging. `GET /auth/me` (authenticate) pun menerima token peserta dari cookie `tryout_access_token` sebagai fallback dari `access_token` — diperlukan karena login peserta ber-link sesi hanya menerbitkan cookie `tryout_*`, sedangkan `/auth/me` adalah pemeriksaan sesi yang dipakai aplikasi tryout di peramban.
- **Draft manual bergambar**: `POST /api/v1/question-drafts` menerima multipart dengan field `image` (png/jpg/webp/gif, maks. `MAX_UPLOAD_MB`) untuk semua sumber draft; berkas disimpan lewat `storeDraftImage` dan URL-nya masuk payload draft sebagai `image_url`. JSON dengan `image_url` mentah tetap hanya untuk sumber `fabricated`/`import`. Error multer (field tak dikenal, ukuran berlebih) dikonversi menjadi `VALIDATION_ERROR` 400 lewat wrapper `draftImageSingle` (dipakai juga di PUT submission).
- **Kalender tutor**: `GET /api/v1/tutor/calendar.ics` (sesi tutor) mengunduh jadwal mengajar terjadwal sebagai iCalendar, memakai helper `icsEscape`/`icsDateTime` yang sama dengan portal orang tua.
- **Ekspor analisis soal**: `GET /api/v1/reports/question-analysis/export.xlsx` memakai SQL bersama `QUESTION_ANALYSIS_SQL` dengan token `__QUESTION_ANALYSIS_SORT__` yang diganti per-request (template literal tidak dapat dievaluasi saat modul dimuat).
- **Audit log diperluas**: `logAudit` kini juga mencatat pembuatan/perubahan/pengarsipan soal, impor soal, penilaian manual, serta perubahan rekening bank, metode tagihan, dan branding.
- **Changelog lain**: guard kode lembar soal (`isSheetUsed`) kini benar-benar memeriksa `tryout_session_sheets`; presentation service memeriksa pencabutan sesi (`auth_sessions.revoked_at`) bila token membawa `sid`; `/auth/me` dan gerbang ganti password peserta menerima cookie `tryout_*`/`portal_*` sebagai fallback; runner migrasi `scripts/apply-migrations.sh` mencatat penerapan di tabel `schema_migrations` (mode `--baseline` untuk DB yang sudah terisi).
- **Endpoint yang kini terdokumentasi di OpenAPI 0.6.0**: `GET /parent/report.pdf`, `GET /tutor/payouts/{id}/slip.pdf`, `POST /tutor/refresh`, `POST /tutor/logout`, `GET|PUT /settings/bank-account`, `GET /presentation/questions`, `GET|POST /presentation/drafts`.
