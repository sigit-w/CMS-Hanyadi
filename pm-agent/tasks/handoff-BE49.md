# Handoff — BE-49

| Field | Isi |
|---|---|
| Task ID | BE-49 |
| Nama task | Detail picker soal, endpoint PDF lembar soal, dan normalisasi layout PDF |
| Agent pengirim | PM |
| Agent penerima | Backend |
| Tanggal | 2026-11-30 |
| Status | done |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-025-detail-pemilihan-soal-dan-ekspor-pdf-lembar.md`, `pm-agent/tasks/phase6ad-backlog.md`
- Target implementasi:
  - `backend-agent/src/questionSheetRoutes.js:240-253` — enrich `GET /question-sheets/question-picker`
  - `backend-agent/src/questionSheetRoutes.js:188-213` — reuse `attachQuestionSheets()`
  - `backend-agent/src/tryoutExport.js:1-136`, `:211-292`, `:400-410` — renderer/layout PDF
  - `backend-agent/openapi/openapi.yaml:672-685` — kontrak picker
  - `backend-agent/README.md`, `backend-agent/package.json` — dokumentasi dan daftar test
- Endpoint/UI: `GET /api/v1/question-sheets/question-picker` dan endpoint baru `GET /api/v1/question-sheets/:id/questions.pdf`

## Acceptance Criteria Terpenuhi

- [x] AC2: picker mengembalikan `difficulty`, `has_answer_key`, `source_type`, `source_label`, `usage_count`, dan `sheets`; count/pagination tetap dari query yang sama.
- [x] AC4: `GET /question-sheets/:id/questions.pdf` memakai `question_sheets.manage`, menghasilkan `application/pdf` + `Content-Disposition: attachment`, filename berbasis slug, dan tidak memuat `Kunci jawaban:`/`Pembahasan:`.
- [x] AC5: satu normalisator layout dipakai oleh ekspor tryout `soal`, ekspor tryout `soal + kunci`, dan PDF lembar soal; margin/leading/page break/wrap/indentasi konsisten.
- [x] AC6: OpenAPI dan README backend diperbarui; tidak ada dependency PDF/ZIP baru.

## Catatan Kendala / Risiko

- Tidak ada migrasi DB; jangan mengubah skema atau RBAC.
- `usage_count` wajib memakai definisi lembar aktif non-arsip dari `attachQuestionSheets()`.
- Ekspor `soal + kunci` tetap dilindungi `tryout_questions.key_export`; jangan menurunkan permission atau menyalin kunci ke endpoint baru.
- `tryoutExport.js` memakai writer PDF kustom; jangan menambah `pdfkit`, `pdf-lib`, `jspdf`, `adm-zip`, atau `jszip`.
- Perubahan layout boleh mengubah jumlah halaman fixture; koordinasikan ekspektasi dengan QA-46.
- Jangan mengubah source lineage soal; `sumber: manual` mengikuti fallback Daftar Soal sesuai ADR-025 D3.

## Tindakan Penerima

- [x] Diterima
- [ ] Ditolak, alasan:
