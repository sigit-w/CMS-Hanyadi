# Handoff — BE-48

| Field | Isi |
|---|---|
| Task ID | BE-48 |
| Nama task | Tipe soal baru, draft manual need review, filter usage/name, dan kontrak Fase 6ac |
| Agent pengirim | PM |
| Agent penerima | Backend |
| Tanggal | 2026-11-30 |
| Status | review |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`, `pm-agent/tasks/phase6ac-backlog.md`, `pm-agent/tasks/handoff-*.md`
- Endpoint / UI: migrasi `question_type`, `POST/PUT /questions`, `GET /questions?usage=unused|used`, endpoint draft manual baru, `GET /question-sheets?name=&jenjang=&mapel=`, approve/reject di `research-submissions`
- Bukti: masukan pemilik 2026-11-30; blueprint commit `d3a7918`; `backend-agent/src/validate.js:6,119-140`, `questions.js:21-25`, `questionSheetRoutes.js:188-213,257-288`, `researchSubmissionRoutes.js:111-197`

## Acceptance Criteria Terpenuhi

- [ ] AC1: migrasi baru menambah `true_false_single` ke CHECK `questions` dan `research_submissions`; tipe baru memakai tepat dua opsi Benar/Salah dan tepat satu `answer_key`; `true_false` tetap multi pernyataan
- [ ] AC3: `GET /questions` menerima `usage=unused|used`, query list dan count memakai filter sama, dengan definisi `usage_count > 0` dari lembar aktif non-arsip
- [ ] AC4: tersedia endpoint draft manual (usulan `POST /api/v1/question-drafts`) yang menulis `research_submissions` dengan `source_system='manual'` dan `status='need_review'`; tombol lolos tetap memanggil `insertQuestion()`
- [ ] AC4: payload gambar dari form existing ikut tersimpan di draft atau ditolak jelas sebelum draft dibuat; jangan membuat draft tanpa payload gambar yang dijanjikan UI
- [ ] AC6: `GET /question-sheets` menerima parameter `name` dengan `ILIKE` dan menggabungkannya dengan filter `jenjang`/`mapel` pada list dan count
- [ ] AC9: OpenAPI, skema enum, dan constraint database sinkron sebelum FE mengonsumsi kontrak

## Catatan Kendala / Risiko

- ADR-012 sebelumnya menolak tipe baru; ADR-024 hanya mengganti keputusan itu. Jangan mengubah makna `true_false`.
- Tidak ada konversi data lama; QA akan memastikan tidak ada soal `true_false_single` dengan lebih dari satu kunci jawaban.
- Untuk draft manual, gunakan permission `questions.create` atau permission baru yang eksplisit; jangan memaksa role editor memakai `research_submissions.create`.
- Import CSV/XLSX tidak masuk alur review pada Fase 6ac; nyatakan demikian di OpenAPI/README.
- Filter `usage` dan `name` wajib memengaruhi count; filter client-side akan merusak pagination.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
