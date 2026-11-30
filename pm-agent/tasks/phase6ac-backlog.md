# Backlog — Fase 6ac: Flow Manajemen Soal, Tab, Need Review, Pagination & Notifikasi

| Field | Isi |
|---|---|
| Fase | Fase 6ac |
| Gate | `REL-35` (**GO** 2026-11-30; 16 deviasi lama diterima pemilik) |
| Tanggal | 2026-11-30 |
| ADR | `ADR-024` |
| Status | released — handoff BE/FE/TRY/N8N/QA/DOC diterima dan gate `REL-35` GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ab / `REL-34` masih open; `REL-01…REL-33` tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks / Masukan Pemilik

Pemilik meminta delapan perubahan pada 2026-11-30:

1. Tambah tipe soal Benar/Salah baru yang hanya menerima satu jawaban, tanpa mengganti tipe Benar/Salah multi jawaban yang sekarang.
2. Halaman Daftar & Buat Soal menjadi tab **Buat Soal** dan **Daftar Soal**.
3. Tab Daftar Soal menjadi dua tab: soal belum pernah dipakai dan soal pernah dipakai di lembar soal.
4. Buat soal masuk **need review** dulu; setelah lolos baru pindah ke Daftar Soal.
5. Halaman Lembar Soal menjadi tab **Buat Lembar Soal** dan **Daftar Lembar Soal**.
6. Daftar Lembar Soal diberi filter nama, jenjang, dan mapel.
7. Semua halaman pagination memberi pilihan jumlah data per halaman.
8. Semua notifikasi CMS dan tryout menjadi pop-up, bukan `alert`.

Pemeriksaan awal 2026-11-30:

- Tipe `true_false` saat ini adalah multi pernyataan (`backend-agent/src/validate.js:6`, `:119-140`); tipe lama satu jawaban tersedia sebagai blueprint di commit `d3a7918`.
- Halaman soal dan lembar soal masih menggabungkan form + daftar (`frontend-agent/src/App.jsx:173-183`, `QuestionSheets.jsx:328-526`).
- `usage_count` sudah dihitung dari lembar aktif (`backend-agent/src/questionSheetRoutes.js:188-213`) tetapi belum ada filter `usage` di `GET /questions`.
- `insertQuestion()` masih menulis `status='approved'` (`backend-agent/src/questions.js:21-25`); alur review sudah ada di `research_submissions` (`db/migrations/035_research_submission_review.sql`).
- `GET /question-sheets` sudah punya filter `jenjang`/`mapel` tetapi belum `name` (`questionSheetRoutes.js:257-288`).
- `PAGE_SIZE=20` di-hardcode di `Dashboard.jsx:24`, `NeedReview.jsx:25`, `QuestionSheets.jsx:27`.
- Tidak ada `alert()` native; yang diganti adalah 10 `window.confirm` CMS, 42 `<Alert>` inline, dan 2 `askConfirmation()` tryout.

Keputusan lengkap ada di `pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`.

## Requirement

| ID | Requirement | PM | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Tambah tipe `true_false_single` (1 jawaban Benar/Salah) dan pertahankan `true_false` multi pernyataan tanpa mengubah maknanya | PM-33 | done | REL-35 | ADR-024 |
| R2 | Halaman soal memakai tab Buat Soal / Daftar Soal dengan rute lama tetap kompatibel | PM-33 | done | REL-35 | ADR-024 |
| R3 | Daftar Soal punya sub-tab Belum Dipakai / Sudah Dipakai dengan filter `usage` server-side | PM-33 | done | REL-35 | ADR-024 |
| R4 | Input manual soal masuk `need_review` dengan `source_system='manual'`; approve memindahkan ke Daftar Soal | PM-33 | done | REL-35 | ADR-024 |
| R5 | Halaman Lembar Soal memakai tab Buat Lembar Soal / Daftar Lembar Soal | PM-33 | done | REL-35 | ADR-024 |
| R6 | Daftar Lembar Soal punya filter nama, jenjang, dan mapel yang memengaruhi count/pagination | PM-33 | done | REL-35 | ADR-024 |
| R7 | Semua halaman berpagination punya pemilih jumlah data per halaman 10/20/50/100 yang tersimpan per halaman | PM-33 | done | REL-35 | ADR-024 |
| R8 | Notifikasi CMS dan tryout memakai pop-up/toast/modal; `window.confirm`, `askConfirmation()`, dan inline alert hasil aksi diganti | PM-33 | done | REL-35 | ADR-024 |
| R9 | OpenAPI, migrasi, template CSV/XLSX, prompt n8n, laporan sistem, QA marker, dan backup pra-rilis tersinkron sebelum `REL-35` | PM-33 | done | REL-35 | ADR-024 |

## Keputusan

| ID | Keputusan | Status |
|---|---|---|
| D1 | Fase 6ac / gate target `REL-35`; `REL-34` tetap open; gate lama tidak dibuka ulang | final |
| D2 | Tipe baru bernama `true_false_single`, label “Benar/Salah (1 Jawaban)”; `true_false` tetap multi pernyataan | final |
| D3 | Tipe baru memakai `question_options` + satu `answer_key`; tanpa tabel baru dan tanpa konversi data lama | final |
| D4 | Rute lama tetap: `#/questions` → tab Daftar, `#/questions/new` → tab Buat; pola sama untuk lembar soal | final |
| D5 | “Sudah dipakai” = `usage_count > 0` pada lembar aktif non-arsip, mengikuti definisi Fase 6z | final |
| D6 | Draft manual memakai `research_submissions` dengan `source_system='manual'`; import CSV/XLSX belum masuk review | final |
| D7 | Preferensi pagination per halaman disimpan di `localStorage`, default 20 | final |
| D8 | Tryout sudah punya toast; hanya konfirmasi native yang diganti modal dan versi aset dibump | final |
| D9 | Tidak mengubah login, URL sesi, format laporan, kredensial, gate lama, atau ledger usage n8n | final |

## Acceptance Criteria

- **AC1 (R1):** Migrasi baru memperluas CHECK `question_type` di `questions` dan `research_submissions`; `POST/PUT /questions` menerima `true_false_single` dengan tepat dua opsi Benar/Salah dan tepat satu `answer_key`; `true_false` tetap memakai 1–5 pernyataan.
- **AC2 (R2):** `#/questions` menampilkan dua tab; `#/questions/new` langsung membuka tab Buat Soal; kedua tab tetap dapat diakses tanpa reload yang menghilangkan state.
- **AC3 (R3):** Tab Belum Dipakai hanya menampilkan `usage_count=0`; tab Sudah Dipakai hanya `usage_count>0`; total dan pagination dihitung server-side dengan filter `usage`.
- **AC4 (R4):** Form Buat Soal tidak lagi menulis ke `public.questions` saat submit; draft muncul di Need Review dengan penanda sumber manual; tombol lolos membuat soal `approved` dan tombol tolak menandai draft `rejected`.
- **AC5 (R5):** `#/question-sheets` menampilkan tab Buat/Daftar; `#/question-sheets/new` membuka tab Buat; form edit tetap dapat diakses dari tab Daftar.
- **AC6 (R6):** Filter nama, jenjang, dan mapel bekerja bersama; query count dan list memakai filter yang sama; filter kosong kembali ke perilaku lama.
- **AC7 (R7):** Pemilih 10/20/50/100 tersedia di semua halaman berpagination CMS; nilai tersimpan per halaman setelah reload; default 20 untuk pengguna baru.
- **AC8 (R8):** Tidak ada lagi `window.confirm`, `askConfirmation()`, atau `<Alert>` untuk hasil aksi di CMS/tryout; semua sukses/gagal/konfirmasi tampil sebagai pop-up/toast/modal; versi `app.js` dan `styles.css` tryout dibump.
- **AC9 (R9):** Skenario `Q6AC-01…Q6AC-10` lolos, regresi penuh minimal setara baseline 211 pass dengan 0 P0/P1 baru, `git diff --check`/build/OpenAPI/YAML OK, backup pra-`REL-35` tersedia, dan laporan sistem + status board tersinkron.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status | ADR |
|---|---|---|---|---|---|---|
| PM-33 | PM | ADR-024, backlog Fase 6ac, status board, README, dan 7 handoff | R1–R9 | REL-35 | done (dokumen) | ADR-024 |
| BE-48 | Backend | Migrasi tipe baru, validator/importer/OpenAPI, endpoint draft manual, filter `usage` dan `name` | AC1, AC3, AC4, AC6, AC9 | REL-35 | done | ADR-024 |
| FE-45 | Frontend | Tab soal, sub-tab usage, tab lembar, filter lembar, pagination selector, toast/confirm modal CMS | AC2, AC3, AC5, AC6, AC7, AC8, AC9 | REL-35 | done | ADR-024 |
| TRY-24 | Tryout | Modal konfirmasi pengganti `askConfirmation()`, verifikasi tipe baru, bump versi aset | AC8, AC9 | REL-35 | done | ADR-024 |
| N8N-02 | n8n/Ops | Prompt research agent mengenal `true_false_single`, source `manual` tidak bentrok dengan `n8n` | AC4, AC9 | REL-35 | done | ADR-024 |
| QA-45 | QA | Skenario `Q6AC-01…Q6AC-10`, update marker lama, regresi penuh, cleanup fixture | AC9 | REL-35 | done | ADR-024 |
| DOC-16 | Dokumentasi | Template CSV/XLSX, OpenAPI, README backend/DB, laporan sistem, sinkron ADR/backlog/status board | AC1, AC4, AC9 | REL-35 | done | ADR-024 |
| REL-35 | Release | Backup pra-rilis, deploy, smoke test, keputusan gate; rollback ke baseline `REL-34` | R1–R9 | REL-35 | done — **GO** 2026-11-30 | ADR-024 |

## Rencana Handoff

Handoff development dicatat lewat ADR-024, backlog ini, dan file berikut:

- `tasks/handoff-BE48.md`
- `tasks/handoff-FE45.md`
- `tasks/handoff-TRY24.md`
- `tasks/handoff-N8N02.md`
- `tasks/handoff-QA45.md`
- `tasks/handoff-DOC16.md`
- `tasks/handoff-REL35.md`

## Risiko & Catatan

- ADR-012 sebelumnya menolak tipe baru; ADR-024 mengganti hanya keputusan itu. `true_false` tetap multi pernyataan.
- Tidak ada konversi data lama; QA wajib memastikan tidak ada soal `true_false_single` dengan lebih dari satu kunci jawaban.
- Endpoint draft manual harus menangani gambar dari form existing atau menolak dengan pesan jelas; jangan membuat draft tanpa payload gambar yang dijanjikan UI.
- Import CSV/XLSX tidak masuk review di Fase 6ac; ini perlu ditegaskan di dokumentasi agar tidak dianggap terlewat.
- Filter `usage` dan `name` wajib diterapkan ke query count dan list; filter client-side akan membuat pagination salah.
- Perubahan `<Alert>` ke toast berpotensi menghapus pesan tersedia bagi pembaca layar; QA memastikan peran/aria tetap benar.
- QA dilarang memakai helper cleanup berbasis `created_at` yang bisa menghapus data operasional; pakai prefix uji dan cleanup eksplisit.
- Kredensial dan API key tetap di secret store; handoff dan laporan tidak boleh menampilkan nilainya.
- `REL-34` masih open karena 16 deviasi regresi lama; pemilik menerima deviasi tersebut untuk rilis Fase 6ac, sehingga `REL-35` dinyatakan **GO** dengan rollback ke `REL-34`.
