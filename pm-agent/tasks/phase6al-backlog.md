# Backlog — Fase 6al: Remedial Adaptif (AUD-15)

| Field | Isi |
|---|---|
| Fase | Fase 6al (AUD-15 audit 6ag) |
| Gate | `REL-43` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-035` |
| Status | done — deployed 2026-12-23; gate REL-43 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ak ter-commit `2984de4`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Pemilik meminta semua task pending dilanjutkan. Batch ini mengerjakan
AUD-15 remedial adaptif (fondasi topik + analitik dari Fase 6aj sudah
siap). Audit log (AUD-12) dikerjakan pada batch berikutnya (6am).

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Service `remedial.js`: topik lemah (akurasi dinilai <60%, maks 3; fallback 1 terendah), rekomendasi soal approved belum dikerjakan peserta (maks 10/topik), pembuatan event+sesi remedial per mapel (7 hari, non-CBT, `score_explanation`, peserta terikat) | BE-61 | done | REL-43 | ADR-035 |
| R2 | `GET /reports/student-progress/remedial?participant_id=` + `POST /reports/student-progress/remedial/assign` (guard `tryout_reports.read`) | BE-61 | done | REL-43 | ADR-035 |
| R3 | `POST /participant-account/remedial` untuk peserta membuat remedial sendiri (sesi tryout/portal) | BE-61 | done | REL-43 | ADR-035 |
| R4 | BO Progres Siswa: kartu Remedial (topik lemah + jumlah soal tersedia + tombol Buat Paket Remedial + tautan hasil) | FE-56 | done | REL-43 | ADR-035 |
| R5 | Portal: tombol buat paket remedial dari hasil sendiri + tautan sesi hasil | FE-57 | done | REL-43 | ADR-035 |
| R6 | Skenario `Q6AL-*`: rekomendasi berdasarkan fixture topik lemah, paket remedial terbuat & dapat dikerjakan, kosong bila tanpa data topik | QA-54 | done | REL-43 | — |
| R7 | OpenAPI remedial, README backend, status board & README PM, ADR-035 ditautkan | DOC-24 | done | REL-43 | — |

## Acceptance Criteria

- **AC1:** Peserta dengan topik terisi dan akurasi rendah mendapat rekomendasi dari topik itu saja; soal yang sudah dikerjakan peserta tidak ikut.
- **AC2:** Buat paket menghasilkan event/sesi remedial yang dapat dibuka peserta lewat tautan sesi (slug) dan dikerjakan seperti tryout non-CBT biasa; peserta lain tidak terikat.
- **AC3:** Bila bank soal tidak punya soal kandidat (atau peserta tanpa data topik), API menjawab kosong/400 yang jelas tanpa membuat event.
- **AC4 (Gate):** Tanpa migrasi skema; health backend 200 pasca-restart; build FE sukses; tes `phase6al.mjs` lulus termasuk integrasi dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-42 | PM | ADR-035, backlog ini, status board & README | — | REL-43 | done |
| BE-61 | Backend | `remedial.js` + endpoint BO & peserta | AC1–AC3 | REL-43 | done |
| FE-56 | Frontend | Kartu Remedial di Progres Siswa BO | AC1, AC2 | REL-43 | done |
| FE-57 | Frontend | Tombol remedial di Portal Orang Tua | AC2 | REL-43 | done |
| QA-54 | QA | `phase6al.mjs` statis + integrasi, cleanup fixture | AC4 | REL-43 | done |
| DOC-24 | Dokumentasi | OpenAPI, README, status board | AC4 | REL-43 | done |
| REL-43 | Release | Restart backend, build FE, smoke; rollback = revert commit (event remedial uji dibersihkan QA) | AC4 | REL-43 | done |

## Risiko & Catatan

- Pembuatan paket oleh admin maupun peserta sendiri bersifat langsung
  (tanpa konfirmasi orang tua) — disengaja untuk v1; riwayatnya terlihat
  sebagai tryout biasa di daftar BO.
- Topik teks bebas: rekomendasi memakai kecocokan topik persis dari
  metadata hasil kurasi Fase 6aj; inkonsistensi ejaan mengurangi kualitas
  rekomendasi, bukan keamanan.
- Event remedial berumur 7 hari mengikuti jendela event tryout existing
  (login peserta di luar jendela ditolak untuk pengerjaan; hasil tetap
  dapat dilihat sesuai ADR-031).
