# Handoff — DOC-17

| Field | Isi |
|---|---|
| Task ID | DOC-17 |
| Nama task | Sinkronisasi dokumentasi Fase 6ad |
| Agent pengirim | PM |
| Agent penerima | Dokumentasi |
| Tanggal | 2026-11-30 |
| Status | done |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-025-detail-pemilihan-soal-dan-ekspor-pdf-lembar.md`, `pm-agent/tasks/phase6ad-backlog.md`
- Target dokumentasi:
  - `backend-agent/openapi/openapi.yaml` — field picker baru dan endpoint PDF lembar soal
  - `backend-agent/README.md` — kontrak unduh PDF dan permission
  - `frontend-agent/public/laporan-sistem/index.html` — ringkasan Fase 6ad tanpa menimpa Fase 6ac
  - `pm-agent/README.md`, `pm-agent/progress/status-board.md` — indeks dan status gate
- Endpoint/UI: `#/question-sheets`, `#/question-sheets/new`, `GET /question-sheets/:id/questions.pdf`

## Acceptance Criteria Terpenuhi

- [x] AC6: OpenAPI menyebut `difficulty`, `has_answer_key`, `source_type`, `source_label`, `usage_count`, `sheets`, serta `Content-Type: application/pdf` dan `Content-Disposition: attachment`.
- [x] README backend menjelaskan endpoint PDF lembar soal, permission `question_sheets.manage`, dan pemisahan kunci lewat `tryout_questions.key_export`.
- [x] Laporan sistem menambah ringkasan Fase 6ad dengan gate `REL-36` target, QA `Q6AD-01…Q6AD-08`, dan 16 deviasi lama yang masih melekat pada `REL-34`.
- [x] Status board/README PM konsisten dengan ADR-025 dan backlog Fase 6ad; `REL-35` tetap GO dan gate lama tidak dibuka ulang.
- [x] `git diff --check` dan YAML parse sukses.

## Catatan Kendala / Risiko

- Jangan menulis nilai secret, token, atau kredensial ke dokumentasi.
- Jangan mengubah narasi Fase 6ab/6ac; tambahkan bagian atau baris baru.
- Gate `REL-36` belum GO sampai QA-46 dan REL-36 selesai.

## Tindakan Penerima

- [x] Diterima
- [ ] Ditolak, alasan:
