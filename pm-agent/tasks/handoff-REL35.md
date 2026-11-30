# Handoff — REL-35

| Field | Isi |
|---|---|
| Task ID | REL-35 |
| Nama task | Backup, deploy, smoke test, dan keputusan gate Fase 6ac |
| Agent pengirim | PM |
| Agent penerima | Release |
| Tanggal | 2026-11-30 |
| Status | done — GO 2026-11-30 |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`, `pm-agent/tasks/phase6ac-backlog.md`
- Endpoint / UI: seluruh perubahan Fase 6ac pada CMS, backend, tryout, dan workflow n8n
- Bukti: masukan pemilik 2026-11-30; rencana handoff BE-48, FE-45, TRY-24, N8N-02, QA-45, DOC-16

## Acceptance Criteria Terpenuhi

- [x] AC9: backup pra-rilis `/tmp/opencode/phase6ac-pre-migration.dump` dibuat sebelum migrasi/deploy dan path-nya dicatat di status board
- [x] AC9: migrasi `038` terpasang, backend/CMS/tryout ter-deploy, dan workflow n8n versi `7d6fd598-1988-4367-b6ef-eb900baad697` aktif
- [x] AC9: smoke test mencakup tipe baru, tab soal/lembar, need review manual, filter usage/name, pagination selector, toast/modal, dan asset tryout terbaru
- [x] AC9: health API, presentation, CMS, dan n8n `200`; regresi QA `Q6AC-01…Q6AC-10` lolos 10/10
- [x] AC9: rollback ke baseline `REL-34` siap dipakai via backup pra-`038` bila gate gagal

## Catatan Kendala / Risiko

- `REL-34` masih open karena 16 deviasi regresi lama setelah Fase 6ac. Pemilik menerima deviasi itu untuk rilis ini, sehingga `REL-35` dinyatakan **GO** tanpa membuka `REL-34`.
- Gate `REL-01…REL-33` tidak dibuka ulang; Fase 7 tetap dibatalkan.
- QA-45 dan DOC-16 selesai sebelum deploy; perubahan telah di-commit dan di-push ke `origin/main`.
- Secret tetap di secret store; catatan rilis tidak boleh memuat nilainya.

## Tindakan Penerima

- [x] Diterima
- [ ] Ditolak, alasan:
