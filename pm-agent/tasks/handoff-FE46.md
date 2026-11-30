# Handoff — FE-46

| Field | Isi |
|---|---|
| Task ID | FE-46 |
| Nama task | Ringkasan detail di pemilih soal dan tombol unduh PDF per lembar |
| Agent pengirim | PM |
| Agent penerima | Frontend |
| Tanggal | 2026-11-30 |
| Status | done |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-025-detail-pemilihan-soal-dan-ekspor-pdf-lembar.md`, `pm-agent/tasks/phase6ad-backlog.md`
- Target implementasi:
  - `frontend-agent/src/pages/QuestionSheets.jsx:442-468` — tabel pemilih soal
  - `frontend-agent/src/pages/QuestionSheets.jsx:583-620` — dialog detail soal
  - `frontend-agent/src/pages/QuestionSheets.jsx:546-567` — aksi baris Daftar Lembar Soal
  - `frontend-agent/src/api.js:51-79`, `:164-167` — `blobRequest()` dan picker helper
  - `frontend-agent/src/pages/TryoutManagement.jsx:642-664` — pola unduh/blob yang sudah ada
- Endpoint/UI: `#/question-sheets/new` dan `#/question-sheets` tab Daftar

## Acceptance Criteria Terpenuhi

- [x] AC1: Baris pemilih soal menampilkan ringkasan `tipe · difficulty · kunci: ada/belum · sumber: <source_type atau manual> · pemakaian: <usage_count> lembar aktif`, mengikuti format `Dashboard.jsx:445`.
- [x] AC3: Setiap baris Daftar Lembar Soal memiliki tombol **Unduh PDF**; klik menghasilkan file `.pdf` dari `GET /question-sheets/:id/questions.pdf` tanpa mengubah filter, pagination, atau status baris.
- [x] Tombol unduh memakai `event.stopPropagation()` seperti aksi baris existing dan memiliki state loading per baris.
- [x] Tidak menambah library PDF/ZIP ke `frontend-agent/package.json`.

## Catatan Kendala / Risiko

- Be-49 harus merilis field `usage_count`/`sheets` di picker dan endpoint PDF sebelum UI final bisa diverifikasi; koordinasi lewat QA-46.
- Jangan mengubah label tipe existing; `essay` tetap `Esai` dan `true_false_single` tetap `Benar/Salah (1 Jawaban)`.
- `sumber` memakai fallback `source_type ?? 'manual'`; jangan membuat label `n8n` di Fase 6ad.
- `kunci` memakai `has_answer_key` apa adanya; jangan mengganti dengan `correct_statement_count`.
- Pastikan toast sukses/gagal unduhan tetap memakai komponen pop-up Fase 6ac.

## Tindakan Penerima

- [x] Diterima
- [ ] Ditolak, alasan:
