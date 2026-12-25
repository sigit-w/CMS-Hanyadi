# Backlog — Fase 6bc: Pembaruan Laporan Sistem, Dok API & Panduan (putaran 2)

| Field | Isi |
|---|---|
| Fase | Fase 6bc (instruksi pemilik 2026-12-25) |
| Gate | `REL-59` (target) |
| Tanggal | 2026-12-25 |
| ADR | — (dokumentasi; mengikuti pembaruan 6ba `0574910`) |
| Status | done — deployed 2026-12-25; gate REL-59 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6bb ter-commit `a09e667`; gate lain tidak dibuka ulang |

## Konteks

Pemilik meminta pembaruan tiga dokumentasi: Laporan Sistem, Dok API,
dan Panduan Penggunaan. Panduan & Dok API baru diperbarui pada Fase 6ba
(2026-12-25), tetapi sejak itu terbit Fase 6bb (Beranda AUD-08) yang
belum tercakup; Laporan Sistem (deck statis 39 slide di
`frontend-agent/public/laporan-sistem/`) terakhir diperbarui
2026-12-14 sehingga belum memuat seluruh Fase 6ah–6bb.

## Requirement

| ID | Requirement | Owner | Status | Gate |
|---|---|---|---|---|
| R1 | Deck Laporan Sistem: dua slide update 2026-12-25 (Fase 6ah–6az; Fase 6an–6bb) sebelum penutup, chip migrasi slide pembuka menjadi 060, badge jumlah slide pada halaman Laporan Sistem menjadi 41 | DOC-36 | done | REL-59 |
| R2 | Panduan: subbab 1.3 Beranda (landing default, widget per permission, badge sidebar) | DOC-36 | done | REL-59 |
| R3 | OpenAPI: entri `GET /api/v1/dashboard/summary`, catatan Fase 6bb, versi 0.5.1; kedua PDF dibuat ulang | DOC-36 | done | REL-59 |

## Acceptance Criteria

- **AC1:** Deck memuat 41 slide dengan dua slide update terbaru; badge halaman Laporan Sistem menyebut 41 slide.
- **AC2:** Panduan memuat subbab Beranda; OpenAPI memuat `/dashboard/summary`.
- **AC3 (Gate):** Tes `phase6bc.mjs` lulus; kedua PDF diregenerasi dan teksnya terverifikasi memuat konten baru; build FE sukses.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-60 | PM | Backlog ini, status board & README | — | REL-59 | done |
| DOC-36 | Dokumentasi | Deck 2 slide baru + panduan 1.3 + openapi dashboard + regenerasi PDF | AC1–AC3 | REL-59 | done |
| REL-59 | Release | Build FE, smoke; rollback = revert commit | AC3 | REL-59 | done |
