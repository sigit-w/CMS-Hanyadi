# Handoff — QA-45

| Field | Isi |
|---|---|
| Task ID | QA-45 |
| Nama task | Skenario Fase 6ac, update marker, regresi penuh, dan pendampingan gate `REL-35` |
| Agent pengirim | PM |
| Agent penerima | QA |
| Tanggal | 2026-11-30 |
| Status | review |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`, `pm-agent/tasks/phase6ac-backlog.md`
- Endpoint / UI: tipe soal, tab soal/lembar, need review manual, filter usage/name, pagination selector, toast/modal CMS dan tryout
- Bukti: masukan pemilik 2026-11-30; marker existing `true-false-statements.mjs`, `phase6l.mjs`, `phase6z.mjs`, `phase6aa.mjs`, `research-submission.mjs`, `research-query-config.mjs`, `nav-bimbel.mjs`

## Acceptance Criteria Terpenuhi

- [ ] AC9: skenario baru dibuat dan lolos:
  - [ ] `Q6AC-01` create/update/import `true_false_single` dengan satu kunci jawaban
  - [ ] `Q6AC-02` `true_false` multi pernyataan tidak berubah
  - [ ] `Q6AC-03` tab Buat/Daftar Soal dan kompatibilitas `#/questions/new`
  - [ ] `Q6AC-04` sub-tab Belum/Sudah Dipakai dengan total dan pagination server-side
  - [ ] `Q6AC-05` draft manual → need review → approve masuk daftar; reject tidak masuk daftar
  - [ ] `Q6AC-06` tab Buat/Daftar Lembar Soal dan filter nama/jenjang/mapel
  - [ ] `Q6AC-07` pemilih 10/20/50/100 tersimpan per halaman
  - [ ] `Q6AC-08` tidak ada `window.confirm`/inline alert hasil aksi di CMS; toast/modal tampil
  - [ ] `Q6AC-09` tryout memakai modal konfirmasi dan merender `true_false_single` dengan benar
  - [ ] `Q6AC-10` n8n source tetap `n8n`, tidak ada secret di artifact, regresi penuh selesai
- [x] AC9: regresi penuh 222/238 dengan 0 P0/P1 baru pada scope Fase 6ac; 16 deviasi lama tetap dicatat sebagai deviasi `REL-34`, bukan bug baru
- [ ] AC9: `git diff --check`, build frontend, OpenAPI/YAML, health API/presentation, dan cleanup fixture lolos

## Catatan Kendala / Risiko

- Baseline saat ini adalah 211/228 dengan 17 deviasi yang sudah ada sebelum Fase 6ab; jangan menurunkan baseline atau menghapus catatan deviasi.
- Template CSV/XLSX berubah; update assertion header di `mvp-smoke.mjs`, `mvp-edge.mjs`, `phase6j.mjs`, `phase6z.mjs`, dan `phase6aa.mjs`.
- QA memakai kredensial admin dari `backend-agent/.env` tanpa mencetak secret.
- Jangan memakai cleanup berbasis `created_at`; pakai prefix fixture uji dan cleanup eksplisit.
- Uji preferensi pagination dengan reload dan lintas halaman untuk memastikan kunci `localStorage` tidak bentrok.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
