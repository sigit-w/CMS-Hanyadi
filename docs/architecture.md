# Architecture — Virtual Office Bank Soal

## 1. Konteks dan Tujuan

Sistem CMS bank soal untuk software house virtual. Fase 2 menyiapkan struktur kerja, spesifikasi, dan skema awal. Fase 3 mengimplementasikan API dan UI. Fase 4 menyajikan soal dalam beberapa versi; desain multi-versi itu sudah disederhanakan oleh ADR-004 / Fase 6j (data lama tetap ada sebagai histori).

Tujuan:

- Memisahkan tanggung jawab PM, Backend, Frontend, dan QA secara tegas.
- Menjadikan PostgreSQL sebagai satu-satunya sumber kebenaran data soal.
- Mendukung tiga kanal masuk soal: input manual, upload file, pengumpulan eksternal.
- Menyediakan penanda kesiapan multi-versi sejak awal (desain lama; kini nonaktif mengikuti ADR-004).

## 2. Batasan Lingkungan

| Item | Nilai / Keputusan |
|---|---|
| Database | PostgreSQL 16.15, `127.0.0.1:5432`, DB `bank_soal_db`, user `bank_soal_user` |
| RAM | 2GB (sekitar 489Mi tersedia saat dokumen ini dibuat), swap 3.9Gi aktif |
| Disk | 40GB, 40% terpakai, 23GB tersedia |
| Service lain | `hanyadi-api`, `n8n`, `nginx`, Postgres untuk proyek lama — tidak boleh diganggu |
| Runtime Fase 3 | Node.js 20 LTS + Express, React 18 + Vite (belum diinstal di Fase 2) |

Konsekuensi desain:

- Tidak ada service, container, atau dependency baru yang dipasang di Fase 2.
- Pool koneksi database maksimal 5 per proses, dengan `statement_timeout` 5 detik.
- Batas upload awal 5MB per file dengan whitelist MIME.
- Tidak ada ORM berat; query via `pg` dengan parameterized statement.
- Semua kredensial disimpan di `.env` (mode 600), tidak di repository.

## 3. Diagram Komponen

```
 [PM Agent]
   | backlog, prioritas, status, handoff
   v
  [Frontend React] --HTTP/JSON--> [Backend Node.js] --SQL--> [PostgreSQL]
    CMS input soal                 REST API + validator         bank_soal_db
    upload & filter                ingestion & answer key       db/migrations/030_*
         \                              |
          \------- QA Agent <-----------/
                    | uji API, UI, integritas data
                    v
              Release Gate --> PM
```

## 4. Struktur Direktori

| Path | Isi |
|---|---|
| `docs/` | Spesifikasi arsitektur, workflow, backlog Fase 3 |
| `db/` | `migrations/` (sumber kebenaran aktif), arsip `schema.sql`, dan petunjuk penerapan |
| `pm-agent/tasks/` | Backlog & template handoff |
| `pm-agent/progress/` | Status board progres antar agent |
| `pm-agent/decisions/` | Log keputusan arsitektur |
| `backend-agent/src/` | `config`, `routes`, `controllers`, `services`, `middlewares`, `validators`, `db` |
| `backend-agent/openapi/` | Kontrak API yang jadi acuan frontend & QA |
| `backend-agent/tests/` | Unit & integrasi test |
| `frontend-agent/src/` | `components`, `pages`, `hooks`, `services`, `stores`, `styles` |
| `frontend-agent/public/` | Aset statis |
| `frontend-agent/tests/` | Test komponen & alur UI |
| `qa-agent/checklists/` | Checklist fungsional, validasi data, API & UI |
| `qa-agent/test-cases/` | Test case Fase 3 |
| `qa-agent/reports/` | Laporan release gate |
| `scripts/` | Skrip operasional bersama |

## 5. Model Data

Sumber kebenaran skema aktif adalah rangkaian migrasi `db/migrations/` hingga `034_jenjang_soal_lembar_tryout_program.sql`, bukan `db/schema.sql` yang merupakan arsip Fase 3 dan sudah stale. Ringkasan entitas:

| Entitas | Fungsi |
|---|---|
| `contributors` | Pembuat/editor/reviewer soal dan validator |
| `mapels` | Mapel wajib: `MTKA`, `BIND`, `IPAS` (kode unik 4 kapital, ADR-005/D6) |
| `jenjang` | Master jenjang `SD`, `SMP`, `SMA` dari migrasi `031`; dipakai peserta sejak Fase 6w dan soal/lembar/tryout/program belajar sejak Fase 6aa |
| `source_types` | Jenis sumber: `manual`, `file_upload`, `external_collection` |
| `question_sources` | Detail sumber: nama file, path, MIME, referensi eksternal, metadata |
| `questions` | Batang soal, `jenjang_id` wajib, tipe, tingkat kesulitan, status (`approved`/`rejected`/`archived`); soal baru otomatis `approved` |
| `question_sheets` | Satu lembar soal dengan `jenjang_id` dan `mapel_id` wajib; `code` unik `LS-<mapel>-<jenjang>-<mmyy>` sejak migrasi `034` |
| `question_options` | Pilihan jawaban dengan `is_correct` dan urutan |
| `answer_keys` | Kunci jawaban (opsi benar atau teks) + pembahasan |
| `presentation_versions` | Daftar versi penyajian (`v1`, `v2`, `v3`) — data historis nonaktif (ADR-004) |
| `question_version_readiness` | Penanda kesiapan per soal per versi — data historis nonaktif (ADR-004) |
| `v_question_catalog` | View ringkas untuk daftar soal (frontend & QA) |
| `tryout_events` | Induk tryout: `id`, `name`, `slug` unik, `jenjang_id` wajib, `starts_at`, `ends_at`; satu induk memiliki banyak `tryout_sessions` (ADR-017/023) |
| `tryout_sessions` | Anak induk lewat `event_id` FK `ON DELETE CASCADE`; satu sesi tepat satu mapel, pengaturan CBT (termasuk `cbt_duration_minutes`) berlaku per sesi |
| `tryout_session_mapels` | Relasi sesi–mapel dengan `UNIQUE(session_id)` sejak migrasi `030`; menjamin tepat satu mapel per sesi. PK `(session_id, mapel_id)` warisan ADR-016 tetap ada |
| `v_tryout_events` | View induk yang menambahkan `status` turunan dari `tryout_event_status(bigint)` |

Relasi utama aktif: `jenjang -> questions`, `jenjang -> question_sheets`, `jenjang -> tryout_events`, `jenjang -> program_belajar`, `mapels -> questions`, `question_sources -> questions`, `questions -> question_options`, `questions -> answer_keys`, `tryout_events -> tryout_sessions -> tryout_session_mapels -> mapels`. Kolom `tryout_sessions.mapel_id` tetap ada sebagai mirror legacy; sumber kebenaran mapel sesi adalah junction yang dibatasi `UNIQUE(session_id)`. Relasi `questions -> question_version_readiness -> presentation_versions` hanya histori dan tidak dipakai UI/API.

## 6. Kontrak REST API (Rancangan Fase 3, diselaraskan Fase 6j)

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/v1/mapels` | Daftar mapel aktif |
| GET | `/api/v1/questions` | Daftar soal + filter `jenjang` (SD/SMP/SMA), `mapel`, `status`, `source`, pagination |
| POST | `/api/v1/questions` | Buat soal manual dengan `jenjang` wajib |
| GET | `/api/v1/questions/:id` | Detail soal + opsi + kunci |
| PUT | `/api/v1/questions/:id` | Update soal |
| DELETE | `/api/v1/questions/:id` | Arsipkan soal |
| POST | `/api/v1/questions/:id/options` | Tambah/replace opsi jawaban |
| PUT | `/api/v1/questions/:id/answer-key` | Simpan kunci jawaban & pembahasan |
| GET | `/api/v1/question-sheets/generate-code?mapel=&jenjang=` | Usulkan kode `LS-<mapel>-<jenjang>-<mmyy>` (UTC) |
| GET | `/api/v1/question-sheets?jenjang=` | Daftar lembar soal dengan filter jenjang opsional |
| GET | `/api/v1/program-belajar`, POST | Daftar/buat program belajar dengan `jenjang` wajib |
| GET | `/api/v1/sources` | Daftar sumber soal |
| POST | `/api/v1/sources/uploads` | Upload file soal |
| POST | `/api/v1/sources/external` | Catat pengumpulan eksternal |
| ~~PATCH~~ | ~~`/api/v1/questions/:id/readiness`~~ | **Deprecated (404)** — dihapus Fase 6j (ADR-004) |
| ~~GET~~ | ~~`/api/v1/presentation-versions`~~ | **Deprecated (404)** — dihapus Fase 6j (ADR-004) |
| ~~GET~~ | ~~`/api/v1/questions/:id/variants`~~ | **Deprecated (404)** — presentation service membaca tabel inti |
| POST | `/api/v1/tryouts` | Buat induk `tryout_events` dengan `jenjang` wajib dan `slug` otomatis backend + banyak sesi lewat `sessions[]` (masing-masing satu `mapel_code` dan lembar berjenjang sama); payload flat legacy tetap dipecah per mapel |
| GET | `/api/v1/tryouts` / `/api/v1/tryouts/:id` | Daftar/detail induk dengan `event_id`, `name`, `slug`, `jenjang_kode`/`jenjang_nama`, `starts_at`, `ends_at`, `status`, `sessions[]`, kompatibilitas `mapels[]`/`mapel_code`, dan `submission_count` (API only) |
| GET | `/api/v1/tryouts/:id/sessions` | Daftar sesi dari satu induk; `:id` boleh `event_id` atau `session_id` lama |
| GET | `/api/v1/participants?search=` / `/api/v1/prospektus?search=` | Picker peserta: cari nama, email, kelas, dan sekolah |
| GET | `/api/v1/tryout-sessions?search=&limit=` | Daftar sesi untuk filter laporan; `search` ILIKE partial pada induk/sesi/mapel, `limit` default 100 maks 200 (permission `tryout_reports.read`) |
| GET | `/api/v1/reports/tryout/export.xlsx?session_id=&tryout_name=` | Ekspor XLSX roster peserta/siswa (permission `tryout_reports.read`); format `Laporan Tryout` Fase 6v; tanpa kunci jawaban |
| GET | `/api/v1/presentation/sessions` | Daftar sesi yang tersedia untuk peserta (presentation-service `:8083`) |
| POST | `/api/v1/presentation/attempts/submit-all` | Submit seluruh jawaban non-CBT dalam satu transaksi per sesi; tanpa skor ke peserta |
| POST | `/api/v1/presentation/cbt/attempt/violation` | Catat pelanggaran; response menyertakan `type`, `violation_count`, `max_violations` |
| GET | `/health` | Status API & koneksi DB |

Konvensi:

- Semua respons JSON dengan envelope `{ ok, data|error, meta }`.
- Error membawa `code`, `message`, dan `status` HTTP yang konsisten.
- Pagination memakai `page` dan `limit` (default 20, maks 100); respons menyertakan `pagination: { page, limit, total }`.
- Validasi input di `validators/` sebelum menyentuh database.
- Semua query memakai parameter binding.

## 7. Alur Ingestion Soal

```
manual / file / eksternal
        |
        v
question_sources (type + metadata)
        |
        v
questions (mapel wajib, otomatis approved)
        |
        v
question_options + answer_keys (sumber konten tunggal)
        |
        v
siap tampil di tryout (approved, bukan archived)
```

## 8. Kesiapan Multi-Versi (Data Historis, Nonaktif)

Desain multi-versi Fase 5 sudah disederhanakan ADR-004 / Fase 6j. Tabel `presentation_versions`, `question_version_readiness`, dan `question_presentation_variants` tidak dihapus (untuk rollback), tetapi tidak dipakai UI/API.

- Tidak ada pilihan versi, filter `ready_version`, query `version`, atau endpoint versi/readiness/varian; endpoint lama mengembalikan 404.
- Status soal langsung `approved` saat dibuat; `draft` dan `review` ditolak dan dimigrasikan oleh `015_simplify_question_status.sql`.
- Backend dan presentation service membaca `questions` + `question_options` + `answer_keys`. Gate tampil tryout: `questions.status='approved'` dan bukan `archived`.
- Stem soal dirender tanpa bold; daftar CMS memakai pagination `limit=20` dengan kontrol Prev/Next.

## 8a. Fase 6t — Tryout Multi-Mapel & Alur Peserta (ADR-016)

- Satu tryout dapat memuat 1–10 mapel aktif yang unik. Pilihan admin dikirim sebagai `mapel_codes[]`; duplikat dan mapel tidak aktif ditolak `400`.
- Lembar soal dipilih per mapel; backend memastikan setiap `sheet_id` termasuk mapel terpilih dan mengexpand soal aktif dari seluruh lembar.
- Peserta non-CBT mengirim seluruh jawaban sekali lewat `POST /api/v1/presentation/attempts/submit-all`; UI tidak lagi menyediakan submit per soal. Peserta CBT tetap memakai `finalize` attempt.
- Setiap pelanggaran CBT memunculkan toast berisi jenis dan `n/m`. Debounce 750 ms dan batas pelanggaran tidak diubah.
- ADR-016 tetap menjadi sejarah untuk data Fase 6t; untuk data baru aturan "satu tryout banyak mapel" digantikan ADR-017: induk memuat banyak sesi dan tiap sesi tepat satu mapel.

## 8b. Fase 6u — Model Induk–Sesi, Status, dan Alur Tryout-Agent (ADR-017)

- **Induk–sesi.** `tryout_events` adalah induk dengan `slug` unik dipakai URL undangan/login; `tryout_sessions.event_id` adalah FK `ON DELETE CASCADE`. Backfill awal 1:1 mempertahankan slug login, JWT, dan seluruh FK `session_id` existing. Slug sesi lama tetap diterima sebagai fallback; `auth_sessions` dan JWT menyimpan `tryout_event_id` di samping `tryout_session_id`.
- **Satu sesi = satu mapel.** `tryout_session_mapels` dibatasi `UNIQUE(session_id)` oleh migrasi `030`. Sesi lama multi-mapel hasil ADR-016 dipecah menjadi sesi anak; lembar, soal, peserta, attempt, draft, flag, dan pelanggaran dipindah/diduplikasi sesuai mapelnya tanpa menghapus baris `tryout_submissions`. `tryout_sessions.mapel_id` tetap sebagai mirror legacy.
- **Status turunan.** `terjadwal` bila `now() < starts_at`, `berlangsung` di dalam rentang, `selesai` bila `now() > ends_at`. Nilai dihitung server oleh `tryout_event_status(bigint)`/`v_tryout_events` dan dikembalikan di response API; **tidak ada kolom fisik `status`**. `is_active` tidak diubah otomatis agar constraint unik lama tetap aman.
- **Gate `ends_at`.** Batas akhir induk mengunci login/refresh dan seluruh akses soal/attempt (termasuk autosave dan submit); presentation-service memeriksa `tryout_event_is_open(bigint)`. Setelah batas terlampaui, login ditolak 401 netral dan permintaan sesi aktif ditolak 410 dengan pesan batas akhir. Sesi yang sudah `submitted` tetap terkunci.
- **Deadline efektif.** `cbt_duration_minutes` berlaku per sesi. Deadline attempt = `min(start_at sesi + durasi sesi, ends_at induk)` dan dikirim sebagai `effective_deadline_at` di samping `deadline_at`; autosave, flag, violation, dan finalize memakai deadline efektif yang sama.
- **Alur tryout-agent per sesi.** Peserta login memakai slug induk, lalu `GET /api/v1/presentation/sessions` memberi daftar sesi yang terdaftar untuknya. Agen menampilkan tab sesi dan hanya memuat soal sesi yang dipilih (`session_id` dikirim ke `/tryout/questions`, `/presentation/questions`, dan endpoint CBT/submit-all). Setelah sesi selesai muncul `Lanjut sesi berikutnya` dan `Keluar`; peserta boleh login ulang dan melanjutkan sesi lain selama `now() <= ends_at` induk. Aset dimuat sebagai `app.js?v=19`.
- **UI CMS.** Tidak ada opsi `jadikan sesi aktif`, tidak ada kolom `Lembar`, dan tidak ada kolom `Submission` pada tabel daftar tryout. Fieldset pemilih lembar soal di form tetap ada karena dipakai menyusun soal sesi; `submission_count` tetap dikembalikan API untuk laporan/internal saja.

## 8y. Fase 6y — Grouping Tryout dan URL Sesi (ADR-021)

- **Grouping vs eksekusi.** `tryout_events` tetap induk administratif (nama, jadwal, peserta, CBT, laporan). `tryout_sessions` adalah unit eksekusi dan satu-satunya sumber URL peserta: `https://tryout.hanyadi.web.id/{session_slug}`. Slug induk tidak lagi dipakai untuk undangan/login.
- **Login dan scope.** `POST /api/v1/auth/login` menerima `tryout_slug` berupa slug sesi. Backend mencari sesi terlebih dahulu; jika hanya slug induk yang cocok, respons `401 TRYOUT_EVENT_SLUG` meminta tautan sesi terbaru. JWT tetap membawa `tryout_session_id` sebagai scope utama (`tryout_slug` lama tetap berisi slug grup untuk kompatibilitas).
- **Sesi target saja.** `GET /api/v1/presentation/sessions` hanya mengembalikan sesi yang terikat URL/JWT; resolver soal, submit, dan CBT menolak `session_id` lain dengan 403. `tryout-agent` tidak merender tab sesi lain dan tombol `Lanjut sesi berikutnya` disembunyikan. Aset dimuat sebagai `app.js?v=23`.
- **Validasi create.** `POST /api/v1/tryouts` wajib memuat `sessions[]` minimal satu; tiap sesi wajib `mapel_code` dan minimal satu `sheet_ids` aktif. `question_ids`, `mapel_codes`, dan payload flat legacy ditolak. Laporan tryout/XLSX tetap dikelompokkan per tryout seperti `REL-28…REL-30`.

## 8c. Fase 6v — Filter Laporan dan Format XLSX (ADR-018)

- **Sumber data filter.** `GET /api/v1/tryout-sessions` menggabungkan `tryout_sessions` dengan induk `tryout_events`, `tryout_session_mapels`, dan `mapels`. Parameter `search` (maks 128 karakter) memakai `ILIKE` partial case-insensitive pada `event_name`, `name` sesi, `mapel_name`, dan `mapel_code`, dengan escape backslash/`%`/`_`. `limit` default `100`, maksimal `200`. Respons `data.sessions[]` menambah `event_id`, `event_name`, `mapel_code`, dan `mapel_name`; `submission_count` adalah jumlah baris submission, bukan peserta.
- **Alur halaman laporan (final ADR-019).** Halaman `#/reports/tryout` memakai `Combobox` React yang dapat dicari untuk **Cari tryout**, dengan opsi nama unik dari `event_name` hasil `getTryoutSessions({ jenjang_id })`. Filter **Jenjang** memanggil ulang sesi dan laporan; filter **Sesi tryout** tetap memakai `getTryoutSessions({ search, jenjang_id })` server-side, dan tombol **Cari/Filter** menyalin `selectedSessionId` ke `appliedSessionId` untuk `getTryoutReport(appliedSessionId, jenjangId)`. Tabel layar tetap 7 kolom Fase 6u (`Nama`, `Sekolah`, `Mapel`, `Jumlah Soal`, `Benar`, `Salah`, `Nilai`) dan log pelanggaran tetap tersembunyi sampai `Lihat detail`.
- **Alur unduh.** Tombol **Unduh Excel** membuka popup berisi `Combobox` nama tryout. Setelah dipilih, frontend memanggil `downloadTryoutReportExcel(appliedSessionId, name, jenjangId)`, sehingga `GET /api/v1/reports/tryout/export.xlsx` menerima `tryout_name`, `session_id`, dan `jenjang_id`. `tryout_name` memakai `ILIKE` partial/escape terhadap `coalesce(event_name, session_name)`; bila keduanya ada, digabung `AND`. Permission `tryout_reports.read` tidak diubah, dan `Content-Disposition` memakai slug induk/sesi bila filter aktif, jika tidak `laporan-tryout-semua.xlsx`.
- **Format XLSX (final ADR-019).** Worksheet `Laporan Tryout` memuat baris 1 `HASIL TRYOUT <nama>` tanpa `NEW PRIMAGAMA YOGYAKARTA`, tanggal identitas, atau tanda tangan. Header dua level baris 6–7 memuat A–E `NO|NAMA SISWA|USER|ASAL SEKOLAH|WAKTU`, grup dinamis `B|S|NILAI` per mapel, lalu `TOTAL|RATA-RATA|RANKING`. `WAKTU` = `YYYY-MM-DD HH:mm:ss` Asia/Jakarta dari `max(submitted_at)` per peserta atau `-` bila belum submit. Data mulai baris 8 diurutkan `TOTAL` menurun, lalu catatan kaki `KETERANGAN`, aturan `B`/`S`, kriteria pengurutan, dan statistik `MAKSIMAL|MINIMAL|RATA-RATA` per mapel. Tidak ada kunci jawaban atau pembahasan.
- **Kompatibilitas dan gate.** `POST /api/v1/tryout-sessions` dan `PATCH /api/v1/tryout-sessions/{id}/activate` tetap dipertahankan untuk klien lama, tetapi section **Buat Sesi Tryout** dan **Sesi Tersedia** dihapus dari halaman laporan; operasi tulis berada di manajemen tryout. Regresi `REL-24`–`REL-27` tidak berubah, Fase 6w/ADR-019 final dengan `REL-29` GO, dan Fase 7 tetap dibatalkan.

## 8d. Fase 6w — Jenjang dan Kredensial Peserta (ADR-019)

- **Master jenjang.** Migrasi `031` membuat `public.jenjang` dengan seed `SD`, `SMP`, `SMA`, menambah `jenjang_id`/`username` pada `siswa` dan `prospektus`, serta memperbarui view `tryout_participants`. Halaman `#/mapels` dinamai **Kelola Mapel & Jenjang** dan memiliki section jenjang; filter jenjang tersedia di laporan, Siswa, Peserta Umum, dan Prospektus.
- **Kredensial.** `jenjang_id` wajib untuk peserta baru. Username berbentuk `[kode jenjang][4 digit (Hari_ke_dalam_tahun - 1) * 24 + Jam Asia/Jakarta][4 digit WA]`; PIN/password default memakai digit WA 8–15. `tryout-agent` mengirim `username` saat login; backend menerima fallback `email`/`nama` untuk klien lama dan mengarahkan peserta ke `#/mapels` setelah login.
- **Gate.** Migrasi `031` dijalankan setelah backup `/tmp/opencode/bank_soal_db-pre6wx-2026-11-24.dump`; regresi penuh 194/194, build frontend sukses, services sehat, dan Fase 6w final dengan `REL-29` **GO**. `REL-01…REL-28` tidak dibuka ulang.

## 8e. Fase 6x — Edit Tryout dan Ekspor Soal PDF (ADR-020)

- **Edit terbatas.** `PATCH /api/v1/tryouts/{id}` dengan `tryouts.manage` menerima hanya `name`, `starts_at`, dan `ends_at`, tersedia untuk semua status turunan, dan tidak mengubah `slug`/URL. Sesi, mapel, peserta, dan lembar soal tidak diubah; JWT peserta lama tetap valid. Tombol **Ubah** per baris membuka form sesuai kontrak tersebut.
- **Ekspor ZIP.** `GET /api/v1/tryouts/{id}/questions.zip` memakai `tryouts.manage`; `GET /api/v1/tryouts/{id}/questions-with-keys.zip` memakai `tryout_questions.key_export` dari migrasi `032`. Satu klik menghasilkan satu ZIP berisi satu PDF per sesi. PDF memuat `nama lembar soal`, `kode lembar soal`, `mapel`, dan `keterangan`; kunci diambil dari `question_options.is_correct`, bukan kolom `correct_keys`.
- **Gate.** Permission baru tidak otomatis melekat pada role lama, termasuk `admin`, dan diberikan lewat Kelola Role. Generator `backend-agent/src/tryoutExport.js` dibangun internal tanpa dependency PDF/ZIP baru. Migrasi `032` dijalankan setelah backup yang sama seperti Fase 6w; regresi penuh 194/194 dan Fase 6x final dengan `REL-30` **GO**. Fase 7 tetap dibatalkan.

## 8z. Fase 6z — Daftar Soal, Impor Terbatas, dan Peserta Umum (ADR-022)

- **Pemakaian soal.** `GET /api/v1/questions` dan detail soal mengembalikan `usage_count` dari jumlah lembar soal aktif yang memuat soal. `question_sheets.archived = true` tidak dihitung; Dashboard menampilkan angka tersebut per baris.
- **Impor.** UI dan API hanya menerima file `.csv`/`.xlsx`. Body `content`, `questions[]`, JSON, dan TXT ditolak `400 VALIDATION_ERROR`. Dua template (`template-soal.csv` dan `template-soal.xlsx`) memuat contoh lengkap empat tipe soal dan keduanya lolos import tanpa perubahan.
- **Kredensial.** Daftar/detail Siswa, Peserta Umum, dan peserta tryout menampilkan `username` berdekatan dengan `password_plain`/`pin_plain` serta satu tombol copy yang menyalin `Nama`, `username`, dan PIN/password sekaligus. Endpoint publik/user CMS tidak mengirim plaintext atau hash.
- **Kelola Peserta per tryout.** Tombol `Kelola Peserta` pada tryout tersimpan mengarah ke `#/tryouts/{id}/peserta`, bukan popup. Halaman `TryoutParticipantsPage.jsx` memakai komponen UI dan gaya tabel Peserta Umum, menggabungkan Peserta Didik dan Peserta Umum dalam satu tabel, serta menyediakan detail, hapus, dan form tambah inline A/B dengan API yang sama seperti alur draft.
- **Rename dan gate.** Label, judul, hash, dan marker QA memakai `Peserta Umum`; `#/tryouts/prospektus` tetap redirect ke `#/tryouts/peserta-umum`. Tanpa migrasi skema, regresi penuh 206/206, build frontend sukses, services sehat, backup `/tmp/opencode/bank_soal_db-pre032-2026-11-25.dump`, dan `REL-32` **GO**. `REL-01…REL-31` tidak dibuka ulang.

## 8f. Fase 6aa — Jenjang Wajib pada Konten dan Tryout (ADR-023)

- **Migrasi `034`.** Menambah `jenjang_id BIGINT NOT NULL` dengan FK `ON DELETE RESTRICT` ke `public.jenjang` pada `questions`, `question_sheets`, `tryout_events`, dan `program_belajar`. Seluruh baris lama di-backfill ke `SD` sebelum kolom menjadi wajib; index dibuat pada keempat kolom dan `question_sheets.code` diperlebar menjadi `VARCHAR(16)`. `v_question_catalog` menyertakan `jenjang_kode`/`jenjang_nama`.
- **Kode lembar.** Format tunggal `LS-<KODE_MAPEL 4 karakter>-<SD|SMP|SMA>-<mmyy>` dengan `mmyy` UTC, cocok dengan `^LS-[A-Z0-9]{4}-(SD|SMP|SMA)-[0-9]{4}$`, contoh `LS-MTKA-SD-1126`. Generator menerima `?mapel=&jenjang=`; kode lama 12 karakter dan varian tanpa jenjang ditolak.
- **Soal dan impor.** Form Buat Soal menaruh Jenjang sebelum Mapel; `GET /api/v1/questions` menerima filter `jenjang`. Template CSV/XLSX memuat 19 header dengan `jenjang` tepat setelah `mapel`; importer menolak header yang hilang atau salah urutan, sementara payload `content`/`questions[]` tetap ditolak seperti Fase 6z.
- **Lembar soal.** Urutan form Nama → Jenjang → Mapel → Kode → Waktu → Keterangan. Picker mensyaratkan jenjang dan menolak soal berjenjang beda. `GET /api/v1/question-sheets` menerima filter `jenjang` opsional; Daftar Lembar Soal menampilkan kolom `Jenjang`.
- **Tryout dan program belajar.** `POST /api/v1/tryouts` mewajibkan `jenjang` dan mengabaikan `slug` payload; slug induk dibangkitkan backend dari nama + ID. Lembar tiap sesi wajib berjenjang sama dengan induk. `GET /api/v1/tryouts` mengembalikan `jenjang_kode`/`jenjang_nama`; daftar CMS menampilkan `Jenjang` dan tidak memakai dialog `Atur CBT` terpisah. Program belajar memakai jenjang wajib pada form, tabel, dan API.
- **Gate.** Marker statis `Q6AA-01…Q6AA-08` ditambahkan tanpa akses/mutasi DB; regresi penuh akhir 216/216 lolos, 0 fail, termasuk non-regresi TRY-23. Rollback ke `REL-32` memakai dump pra-`034`. Gate `REL-33` **GO** tanpa membuka ulang `REL-01…REL-32`, dan Fase 7 tetap dibatalkan.

## 9. Non-Fungsional dan Keamanan

- Pool koneksi kecil dan `statement_timeout` untuk melindungi RAM 2GB.
- Upload: batas 5MB, whitelist MIME, nama file disanitasi, path disimpan relatif.
- Mapel, tipe soal, dan status dibatasi `CHECK` agar tidak ada nilai liar.
- Kunci jawaban harus konsisten dengan `question_options.is_correct` (divalidasi QA).
- Tidak ada secret di source code; gunakan `.env` dengan permission 600.
- Audit perubahan lewat `updated_at` dan `created_by`/`updated_by`.

## 10. Roadmap

| Fase | Fokus | Status |
|---|---|---|
| 2 | Struktur, dokumentasi, schema awal, backlog Fase 3 | Selesai |
| 3 | Implementasi backend Node.js, frontend React, pengujian QA | Siap jalan |
| 4 | Penyajian soal multi-versi & optimasi | Selesai (desain disederhanakan ADR-004) |
| 6j | Penyederhanaan status soal & pagination | Dokumen aktif diselaraskan dengan ADR-004 |
| 6t | Tryout multi-mapel & submit global per sesi | histori (ADR-016) |
| 6u | Induk–sesi, status turunan, ekspor, dan lanjut sesi | Dokumen aktif diselaraskan dengan ADR-017; gate `REL-27` |
| 6v | Filter sesi laporan, filter `tryout_name`, dan format XLSX baru | Selesai; dokumen aktif diselaraskan dengan ADR-018, gate `REL-28` GO |
| 6w | Laporan tryout-only, jenjang, username, dan kredensial WA | Selesai; ADR-019 diimplementasikan, migrasi `031`, gate `REL-29` GO |
| 6x | Edit tryout dan ekspor soal PDF per sesi | Selesai; ADR-020 diimplementasikan, migrasi `032`, gate `REL-30` GO |
| 6aa | Jenjang wajib pada soal, lembar, tryout, dan program belajar | Dokumen aktif diselaraskan dengan ADR-023, migrasi `034`, gate `REL-33` |

## 11. Deployment Production & Staging (2026-12-26)

Satu server fisik menjalankan dua lingkungan yang terpisah penuh di level aplikasi, database, dan konfigurasi, agar pekerjaan pengembangan dan pengujian tidak menyentuh database production.

| Aspek | Production | Staging |
| --- | --- | --- |
| Folder server | `/opt/bo-bimbel` | `/opt/bo-bimbel-staging` |
| Branch git | `main` | `staging` |
| Database | `bank_soal_db` (user `bank_soal_user`) | `bank_soal_staging_db` (user `bank_soal_staging_user`) |
| API backend | `127.0.0.1:8082` (`bank-soal-api`) | `127.0.0.1:8182` (`bank-soal-api-staging`) |
| Presentation | `127.0.0.1:8083` (`bank-soal-presentation`) | `127.0.0.1:8183` (`bank-soal-presentation-staging`) |
| Domain | `bo/portal/tryout/tutor/api.hanyadi.web.id` | `staging-bo/staging-portal/staging-tryout/staging-tutor/staging-api.hanyadi.web.id` |
| Cookie sesi | `access_token` dkk | `stg_access_token` dkk (`AUTH_COOKIE_PREFIX=stg`) |

Aturan dan langkah deploy dirinci di `docs/staging-production.md`. Secara garis besar: pengembangan di-deploy ke staging, diverifikasi, lalu branch `staging` di-merge ke `main` untuk rilis production. Frontend bersifat statis (build `dist` per folder) dan memanggil API relatif (`/api/...`), sehingga satu hasil build dapat disajikan domain production maupun staging melalui vhost nginx masing-masing. Sertifikat origin satu level (`*.hanyadi.web.id`) mencakup kedua pola domain.

### 11.1 Fresh install database

Kedua database dibuat baru dari struktur production (`pg_dump --schema-only`) ditambah data master minimal (roles, permissions, role_permissions, jenjang, mapels, app_settings, research_query_config nonaktif), lalu admin dibuat dengan `backend-agent/scripts/seed-admin.mjs`. `db/schema.sql` adalah arsip Fase 3 yang stale; sumber kebenaran struktur adalah rangkaian `db/migrations/` sampai `061`. Database lama production disimpan sebagai `bank_soal_db_old_20261226` sampai masa rollback berakhir.

### 11.2 Backup terjadwal dan pulih

`scripts/` di server memiliki pasangan operasional di `/usr/local/bin/bo-bimbel-backup.sh` (cron `/etc/cron.d/bo-bimbel-backup`): dump DB harian (`nice`, retensi 14 dump) dan arsip `uploads` mingguan (retensi 4). Uji restore berkala dilakukan dengan me-restore dump terbaru ke database temp dan membandingkan hitungan tabel kunci. Backup manual sebelum migrasi tetap memakai `scripts/backup-db.sh`.

### 11.3 Keamanan sesi antarlingkungan

Nama cookie dapat diberi prefix lewat `AUTH_COOKIE_PREFIX` (divalidasi `[a-z0-9_]`, default kosong = perilaku production). Refresh token selalu disimpan sebagai hash (`hashToken`) di semua jalur (staf, portal, tutor, peserta). `AUTH_JWT_SECRET` berbeda antarlingkungan sehingga token tidak saling berlaku. Respons API tutor dibatasi kolom non-rahasia.

### 11.4 Batasan yang masih berlaku

- Satu server ditanggung berdua: seluruh service dibatasi `MemoryMax`/`CPUQuota` systemd; build frontend dan regresi QA dijalankan serial dengan batas memori.
- Suite QA integrasi mengasumsikan fixture UAT (mis. tryout aktif); regresi penuh memerlukan seed fixture khusus di staging agar dapat hijau penuh.
- Payment gateway dan provider WA berada di luar cakupan dokumen ini; integrasi WA saat ini berhenti di antrean `notification_outbox`.
- Flow proses bisnis ujung ke ujung untuk pengguna akhir didokumentasikan di `docs/flow-bisnis-proses.md` (PDF: `reff/FLOW-BISNIS-PROSES-BIMBEL.pdf`).

### 11.5 Pembaruan lanjutan (2026-12-27)

- **Runner migrasi**: `scripts/apply-migrations.sh` menerapkan `db/migrations/*.sql` berurutan dengan pencatatan di tabel `schema_migrations`, membuat dump pra-migrasi otomatis, dan aman dijalankan ulang. Mode `--baseline` mencatat migrasi yang sudah terpasang pada DB yang sudah terisi (60 berkas sampai `061`).
- **Healthcheck terjadwal**: `scripts/bo-healthcheck.sh` (cron tiap 5 menit di server) memeriksa empat endpoint `/health` dan ruang disk, hanya menulis log saat gagal.
- **Draft manual bergambar** diterima lewat multipart `image` pada `POST /question-drafts`; error multer dikonversi menjadi 400 yang rapi.
- **Kalender tutor** (`GET /tutor/calendar.ics`) menyamai langganan ICS portal orang tua khusus untuk tutor yang login.
- **Ekspor analisis soal** XLSX memakai SQL bersama dengan token sortir yang diganti per-request.
- **Audit log** kini mencakup mutasi soal (buat/ubah/arsip/impor), penilaian manual, dan perubahan pengaturan (rekening, metode tagihan, branding).
- **Guard lembar soal** yang sebelumnya stub kini benar-benar menolak perubahan kode lembar yang sudah dipakai tryout (409).
- **Pencabutan sesi di presentation service**: bila token membawa `sid`, sesi diperiksa ke `auth_sessions` (revoke/expired ditolak segera, tidak menunggu kedaluwarsa JWT).
- **Pemilih siswa Progres Siswa** dapat langsung digulir untuk memilih siswa, dan juga dapat dicari dengan mengetik nama/sekolah (pencarian server, batas 25), sehingga tetap nyaman untuk ribuan siswa.
- **Regression staging**: dengan data dummy fixture yang menetap di staging (termasuk tryout aktif), suite integrasi jangka panjang yang semula gagal karena fixture kosong kini lulus pada bagian yang relevan; sisa kegagalan baseline didokumentasikan pada laporan regresi 2026-12-27.
