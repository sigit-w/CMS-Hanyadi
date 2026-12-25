# Backlog — Fase 6be: AUD-16 Lanjutan (Rapor PDF Portal & Slip Fee Tutor)

| Field | Isi |
|---|---|
| Fase | Fase 6be (AUD-16 lanjutan dari backlog Fase 6ag; instruksi pemilik 2026-12-25) |
| Gate | `REL-61` (target) |
| Tanggal | 2026-12-25 |
| ADR | — (memakai builder PDF existing `exportHelpers.buildPdf` dari tryoutExport) |
| Status | done — deployed 2026-12-25; gate REL-61 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6bd ter-commit `0c45e68`; gate lain tidak dibuka ulang |

## Konteks

Portal orang tua (6ai/6ar/6az) dan portal tutor (6au) versi v1 belum
menyediakan dokumen unduhan: rapor hasil belajar per periode untuk
orang tua dan slip fee per payout untuk tutor — keduanya tercantum
pada scope awal AUD-16. Keduanya kini dikerjakan memakai builder PDF
teks yang sudah dipakai ekspor tryout (`exportHelpers.buildPdf`),
tanpa dependensi baru.

## Requirement

| ID | Requirement | Owner | Status | Gate |
|---|---|---|---|---|
| R1 | `GET /parent/report.pdf?period=YYYY-MM`: rapor PDF anak efektif — identitas & jenis siswa, aktivitas tryout periode ini (skor hanya untuk sesi yang lolos visibilitas ADR-031), penguasaan & topik lemah keseluruhan, dan untuk siswa terdaftar: program aktif, kehadiran bulan itu, tagihan periode itu | BE-77 | done | REL-61 |
| R2 | `GET /tutor/payouts/:id/slip.pdf`: slip fee PDF milik tutor sendiri (404 bila payout tutor lain) berisi periode, mode fee, sesi terlaksana, nominal/terbayar/sisa, status, dan riwayat pembayaran | BE-78 | done | REL-61 |
| R3 | Portal: pemilih bulan + tombol Unduh Rapor PDF di panel Progres Belajar; tutor: tautan Unduh slip PDF per payout | FE-75 | done | REL-61 |

## Acceptance Criteria

- **AC1:** Orang tua yang login menerima PDF rapor bulan terpilih; siswa terdaftar menerima seksi bimbel, siswa tryout saja tidak; skor sesi yang belum dirilis tidak tercetak sebagai angka.
- **AC2:** Tutor hanya dapat mengunduh slip payout miliknya sendiri (payout tutor lain 404); isi slip sesuai data payout dan pembayarannya.
- **AC3 (Gate):** Tes `phase6be.mjs` lulus termasuk integrasi kedua PDF (header `%PDF` + content-type) dan isolasi tutor; build portal + tutor sukses.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-62 | PM | Backlog ini, status board & README | — | REL-61 | done |
| BE-77 | Backend | `GET /parent/report.pdf` (periode, visibilitas, extras terdaftar) | AC1 | REL-61 | done |
| BE-78 | Backend | `GET /tutor/payouts/:id/slip.pdf` (isolasi per tutor) | AC2 | REL-61 | done |
| FE-75 | Frontend | Tombol rapor di portal + tautan slip di portal tutor | AC1, AC2 | REL-61 | done |
| QA-71 | QA | `phase6be.mjs` statis + integrasi PDF & isolasi | AC3 | REL-61 | done |
| REL-61 | Release | Restart API, build portal + tutor, smoke; rollback = revert commit | AC3 | REL-61 | done |
