# Backlog — Fase 6ad: Detail Pemilih Soal, Unduh PDF Lembar Soal & Perapian PDF

| Field | Isi |
|---|---|
| Fase | Fase 6ad |
| Gate | `REL-36` (done — **GO** 2026-11-30) |
| Tanggal | 2026-11-30 |
| ADR | `ADR-025` |
| Status | done — **GO** 2026-11-30; deploy dan smoke test sukses |
| Pemilik | PM |
| Melanjutkan | Fase 6ac / `REL-35` GO; `REL-34` masih open; `REL-01…REL-35` tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks / Masukan Pemilik

Pemilik meminta:

1. Saat akan membuat lembar soal, pada pilihan soal ditampilkan detail seperti di halaman daftar soal: `Esai · medium · kunci: ada · sumber: manual · pemakaian: 0 lembar aktif`.
2. Setiap baris lembar soal yang ada diberi tombol download dengan hasil file PDF.
3. Semua file hasil download (`soal` dan `soal + kunci`) dirapikan karena padding/margin di dalam PDF masih tidak rapi.

Keputusan accepted ada di `pm-agent/decisions/ADR-025-detail-pemilihan-soal-dan-ekspor-pdf-lembar.md`. Tidak ada perubahan ke tryout, n8n, skema DB, RBAC, atau alur `need_review`.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Pemilih soal pada Buat Lembar Soal menampilkan ringkasan `tipe · difficulty · kunci: ada/belum · sumber: <source_type atau manual> · pemakaian: <usage_count> lembar aktif` | FE-46 | done | REL-36 | ADR-025 D2/D3 |
| R2 | `GET /question-sheets/question-picker` mengembalikan `usage_count` dan `sheets` dari lembar aktif non-arsip tanpa mengubah count/pagination | BE-49 | done | REL-36 | ADR-025 D4 |
| R3 | Setiap baris Daftar Lembar Soal memiliki tombol **Unduh PDF** yang menghasilkan file PDF satu lembar | FE-46 | done | REL-36 | ADR-025 D5 |
| R4 | Endpoint baru `GET /question-sheets/:id/questions.pdf` menghasilkan `application/pdf` langsung dengan `Content-Disposition: attachment` dan filename slug | BE-49 | done | REL-36 | ADR-025 D5 |
| R5 | PDF lembar soal baru berisi soal tanpa kunci dan memakai permission `question_sheets.manage`; kunci tetap dilindungi `tryout_questions.key_export` pada ekspor tryout | BE-49 | done | REL-36 | ADR-025 D5/D6 |
| R6 | Semua PDF hasil download memakai normalisator layout bersama: margin/padding, leading, page break, word-wrap, indentasi opsi/pernyataan, dan blok kunci/pembahasan konsisten | BE-49 | done | REL-36 | ADR-025 D6 |
| R7 | OpenAPI, README backend, dan laporan sistem mendokumentasikan field picker baru, endpoint PDF, dan kebijakan pemisahan kunci | DOC-17 | done | REL-36 | ADR-025 D5/D7 |
| R8 | Skenario `Q6AD-01…Q6AD-08` lolos, regresi penuh minimal setara baseline 222/238 dengan 0 P0/P1 baru, build/YAML/`git diff --check` OK | QA-46 | done | REL-36 | ADR-025 D7 |

## Acceptance Criteria

- **AC1 (R1):** Di tab Buat Lembar Soal, baris pemilih soal menampilkan ringkasan persis seperti Daftar Soal, termasuk label `Esai`, `medium`, `kunci: ada`, `sumber: manual`, dan `pemakaian: 0 lembar aktif` bila data sesuai.
- **AC2 (R2):** Respons picker memuat `difficulty`, `has_answer_key`, `source_type`, `source_label`, `usage_count`, dan `sheets`; `usage_count` hanya menghitung lembar aktif non-arsip dan tetap konsisten dengan total pagination.
- **AC3 (R3/R4):** Tombol unduh ada di setiap baris Daftar Lembar Soal, klik menghasilkan file `.pdf`, bukan ZIP, dengan nama file berbasis slug lembar dan tidak mengubah status/gilter halaman.
- **AC4 (R5):** PDF lembar soal tidak memuat `Kunci jawaban:` atau `Pembahasan:`; ekspor tryout `soal + kunci` masih memerlukan `tryout_questions.key_export`.
- **AC5 (R6):** PDF tryout `soal`, tryout `soal + kunci`, dan PDF lembar soal memakai satu normalisator layout; tidak ada baris terpotong, teks menempel di margin, atau indentasi opsi/pernyataan yang inkonsisten pada fixture panjang.
- **AC6 (R7):** OpenAPI dan README backend sinkron dengan kontrak baru; laporan sistem dan status board menyebut Fase 6ad tanpa menimpa narasi Fase 6ac.
- **AC7 (R8):** `Q6AD-01…Q6AD-08` lolos; regresi penuh tidak menambah P0/P1 baru di atas 16 deviasi lama; `npm run build`, YAML parse, dan `git diff --check` sukses.
- **AC8 (Gate):** Tidak ada migrasi DB baru; rollback `REL-36` ke `REL-35` melalui revert commit/build sebelumnya; `REL-34` tetap open dan gate lama tidak dibuka ulang.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status | ADR |
|---|---|---|---|---|---|---|
| PM-34 | PM | ADR-025, backlog Fase 6ad, status board, README, dan handoff BE/FE/QA/DOC/REL | R1–R8 | REL-36 | done (dokumen) | ADR-025 |
| BE-49 | Backend | Enrichment picker, endpoint PDF lembar soal, normalisasi layout PDF, OpenAPI | AC2, AC4, AC5, AC6 | REL-36 | done | ADR-025 |
| FE-46 | Frontend | Ringkasan detail di pemilih soal dan tombol unduh PDF per baris lembar | AC1, AC3 | REL-36 | done | ADR-025 |
| QA-46 | QA | `Q6AD-01…Q6AD-08`, regresi penuh, cleanup fixture, pendampingan gate | AC7 | REL-36 | done | ADR-025 |
| DOC-17 | Dokumentasi | README backend, OpenAPI review, laporan sistem, sinkron status board/README PM | AC6 | REL-36 | done | ADR-025 |
| REL-36 | Release | Deploy, smoke test, keputusan gate; rollback ke `REL-35` | AC8 | REL-36 | done | ADR-025 |

## Rencana Handoff

- `tasks/handoff-BE49.md`
- `tasks/handoff-FE46.md`
- `tasks/handoff-QA46.md`
- `tasks/handoff-DOC17.md`
- `tasks/handoff-REL36.md`

Tidak ada handoff TRY-24/N8N-02 karena Fase 6ad tidak menyentuh tryout atau workflow research agent.

## Risiko & Catatan

- Ringkasan `sumber: manual` mengikuti fallback Daftar Soal. Draft n8n yang disetujui saat ini tidak menyimpan lineage `source_system` ke `questions`; bila pemilik menginginkan `sumber: n8n`, itu pekerjaan terpisah.
- `kunci: ada` memakai `has_answer_key`, bukan `correct_statement_count`; ini disengaja agar tetap sama dengan Daftar Soal.
- Perapian layout dapat mengubah jumlah halaman PDF fixture lama; QA wajib memperbarui ekspektasi struktural tanpa menambah deviasi baru.
- Jangan menambah dependency `pdfkit`, `pdf-lib`, `jspdf`, `adm-zip`, atau `jszip`; QA `phase6x.mjs:258-263` memastikan paket tersebut absen.
- Tombol unduh lembar soal tidak boleh membocorkan kunci jawaban.
- QA dilarang memakai helper cleanup berbasis `created_at` yang bisa menghapus data operasional; pakai prefix uji dan cleanup eksplisit.
- Kredensial dan API key tetap di secret store; handoff dan laporan tidak boleh menampilkan nilainya.
- `REL-34` masih open karena 16 deviasi regresi lama; QA-46 dan DOC-17 selesai, sehingga `REL-36` dinyatakan **GO** 2026-11-30 setelah deploy dan smoke test.
