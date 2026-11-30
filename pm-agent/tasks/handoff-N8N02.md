# Handoff — N8N-02

| Field | Isi |
|---|---|
| Task ID | N8N-02 |
| Nama task | Selaraskan prompt research agent dengan tipe soal baru dan draft manual |
| Agent pengirim | PM |
| Agent penerima | n8n/Ops |
| Tanggal | 2026-11-30 |
| Status | review |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`, `pm-agent/tasks/phase6ac-backlog.md`
- Endpoint / UI: workflow `researchAgentNeedReview`, field `question_type` pada prompt dan validator draft
- Bukti: `n8n/research-agent.workflow.json`, `/etc/n8n.env`, `research_submissions.source_system` dari migrasi `035`

## Acceptance Criteria Terpenuhi

- [ ] AC9: prompt/daftar tipe yang diizinkan mencakup `true_false_single` dengan label “Benar/Salah (1 Jawaban)” dan tetap mempertahankan `true_false` multi pernyataan
- [ ] AC4: source `manual` dari FE tidak tertukar dengan source `n8n`; deduplikasi `source_ref` tidak menolak draft manual yang valid
- [ ] AC9: workflow tetap mengirim draft ke `need_review`, tidak langsung ke `questions`
- [ ] AC9: import/publish workflow dan restart n8n dilakukan setelah perubahan, dengan workflow aktif kembali
- [ ] AC9: tidak ada secret, API key, atau kredensial yang ditulis ke repository

## Catatan Kendala / Risiko

- Jangan mengubah model LLM, token cap, atau ledger usage tanpa permintaan pemilik; Fase 6ac hanya menyentuh daftar tipe dan source semantics.
- Draft manual memakai endpoint terpisah; n8n tetap memakai endpoint research-submissions yang ada.
- Normalisasi difficulty `easy|medium|hard` dari Fase 6ab harus tetap berlaku.
- Koordinasikan dengan BE-48 sebelum mengizinkan tipe baru pada prompt.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
