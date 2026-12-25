# Backlog — Fase 6ba: Pembaruan Panduan Dashboard & Dok API

| Field | Isi |
|---|---|
| Fase | Fase 6ba (instruksi pemilik 2026-12-25, task 3) |
| Gate | `REL-57` (target) |
| Tanggal | 2026-12-25 |
| ADR | — (dokumentasi; generator PDF yang ada dipakai ulang) |
| Status | done — deployed 2026-12-25; gate REL-57 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6az ter-commit `27860ca`; gate lain tidak dibuka ulang |

## Konteks

PDF Panduan Dashboard dan Dok API terakhir dibuat 2026-12-14, sehingga
belum memuat fitur Fase 6ah–6az (penilaian esai, portal orang tua/tutor,
analisis soal & topik, remedial, log audit, rekap kehadiran, hub peserta,
stimulus & LaTeX, wali multi-anak, meeting/iCal, antrean WA, menu
Dokumentasi di Pengaturan Umum, isolasi cookie sesi, topik lemah per
mapel, progres portal dua kind). Sumber dokumen adalah
`docs/panduan-dashboard-cms.md` dan `backend-agent/openapi/openapi.yaml`;
PDF dibuat ulang dengan `scripts/generate-cms-guide-pdf.py` dan
`scripts/generate-openapi-pdf.py`.

## Requirement

| ID | Requirement | Owner | Status | Gate |
|---|---|---|---|---|
| R1 | Panduan diperbarui: soal (topik/stimulus/LaTeX), hasil & penilaian esai, analisis soal, progres (topik lemah per mapel + remedial), tutor (password portal), sesi (meeting_url), antrean WA, log aktivitas, kartu Dokumentasi, bab portal & aplikasi peserta, lampiran izin; koreksi teks usang (password awal digit WA) | DOC-35 | done | REL-57 |
| R2 | OpenAPI: entri `GET /parent/progress`, catatan fase 6ay–6az pada deskripsi info, versi dinaikkan; skema lain dibiarkan apa adanya | DOC-35 | done | REL-57 |
| R3 | Kedua PDF dibuat ulang dari sumber terbaru dan tersajikan lewat endpoint docs yang sama | DOC-35 | done | REL-57 |

## Acceptance Criteria

- **AC1:** Panduan memuat seluruh fitur 6ah–6az di atas dan tidak lagi mengklaim password awal dari digit WA.
- **AC2:** OpenAPI memuat `/parent/progress` dan PDF sinkron dengan YAML.
- **AC3 (Gate):** Generator kedua berjalan sukses; PDF baru lebih baru dari sumbernya; endpoint dokumen tanpa login tetap 401 dan situs BO 200.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-58 | PM | Backlog ini, status board & README | — | REL-57 | done |
| DOC-35 | Dokumentasi | Perbarui panduan + openapi.yaml, regenerasi PDF | AC1–AC3 | REL-57 | done |
| REL-57 | Release | Verifikasi endpoint dokumen + smoke; rollback = revert commit (PDF ikut) | AC3 | REL-57 | done |
