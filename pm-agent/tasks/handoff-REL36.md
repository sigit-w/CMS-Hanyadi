# Handoff — REL-36

| Field | Isi |
|---|---|
| Task ID | REL-36 |
| Nama task | Deploy, smoke test, dan keputusan gate Fase 6ad |
| Agent pengirim | PM |
| Agent penerima | Release |
| Tanggal | 2026-11-30 |
| Status | done — GO 2026-11-30 |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-025-detail-pemilihan-soal-dan-ekspor-pdf-lembar.md`, `pm-agent/tasks/phase6ad-backlog.md`
- Endpoint / UI: picker Buat Lembar Soal, tombol unduh per baris lembar, PDF lembar soal, ekspor tryout existing
- Bukti: rencana handoff BE-49, FE-46, QA-46, DOC-17

## Acceptance Criteria Terpenuhi

- [x] AC8: tidak ada migrasi DB baru; rollback ke `REL-35` memakai revert commit/build sebelumnya.
- [x] Deploy backend, CMS, dan aset tryout existing berhasil; health API, presentation, CMS, tryout, dan n8n aktif.
- [x] Smoke test `Q6AD-01…Q6AD-08` 8/8 membuktikan ringkasan detail tampil, tombol unduh menghasilkan `.pdf`, PDF soal/kunci existing masih ter-serve, dan tidak ada kunci di PDF lembar biasa.
- [x] QA-46 dan DOC-17 selesai; regresi penuh 230/246 dengan 16 deviasi lama dan 0 P0/P1 baru; gate `REL-36` **GO** 2026-11-30.
- [x] Perubahan di-commit dan di-push ke `origin/main` setelah pemilik menyetujui rilis.

## Catatan Kendala / Risiko

- `REL-35` tetap GO; `REL-34` tetap open karena 16 deviasi lama; gate `REL-01…REL-35` tidak dibuka ulang; Fase 7 tetap dibatalkan.
- Perubahan layout PDF dapat mengubah jumlah halaman; pastikan QA-46 mencatat ekspektasi terbaru.
- Jangan mendeploy secret atau backup DB ke repository.
- Jangan menurunkan permission ekspor kunci tryout.
- Bukti deploy 2026-11-30: build `index-BXmMYhPm.js`, `bank-soal-api.service` direstart, health lokal/publik `200`, aset CMS ter-serve, dan smoke `phase6ad.mjs` 8/8.

## Tindakan Penerima

- [x] Diterima
- [ ] Ditolak, alasan:
