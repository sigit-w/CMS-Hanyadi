# Backlog — Fase 6az: Topik Lemah per Mapel + Progres Siswa di Portal

| Field | Isi |
|---|---|
| Fase | Fase 6az (instruksi pemilik 2026-12-25, task 2 & 4) |
| Gate | `REL-56` (target) |
| Tanggal | 2026-12-25 |
| ADR | — (memakai definisi topik lemah remedial: jawaban dinilai `v1`, topik terisi, akurasi <60%, minimal 2 soal — pola ADR-035) |
| Status | done — deployed 2026-12-25; gate REL-56 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ay ter-commit `7c56da9`; gate lain tidak dibuka ulang |

## Konteks

1. Catatan otomatis laporan Progres Siswa saat ini hanya menyebut satu
   mapel terlemah tanpa topiknya. Pemilik meminta untuk setiap mapel
   disebutkan topik-topik yang masih kurang — bisa beberapa topik per
   mapel, bukan satu topik per mapel.
2. Progres siswa juga diminta tampil di portal orang tua, dengan
   pembedaan: **siswa terdaftar** (memiliki enrollment bimbel aktif)
   mendapat laporan lebih lengkap daripada **siswa tryout saja**
   (akun siswa tanpa enrollment bimbel aktif). Laporan tambahan untuk
   siswa terdaftar pada v1 diambil dari data yang sudah ada di portal
   (program aktif, rekap kehadiran, ringkasan tunggakan tagihan);
   jenis laporan lain dapat ditambahkan bertahap.

## Requirement

| ID | Requirement | Owner | Status | Gate |
|---|---|---|---|---|
| R1 | API progres siswa mengembalikan `weak_topics_by_mapel`: semua topik lemah per mapel (dinilai, `v1`, akurasi <60%, ≥2 soal), terurut terlemah dulu | BE-73 | done | REL-56 |
| R2 | Catatan otomatis BO menyebut topik lemah per mapel (beberapa topik per mapel) | FE-72 | done | REL-56 |
| R3 | `GET /parent/progress`: progres tryout anak efektif + `kind` (`terdaftar` bila enrollment bimbel aktif, `tryout_saja` bila tidak); `extras` (program aktif, rekap kehadiran, tunggakan) hanya untuk `terdaftar` | BE-74 | done | REL-56 |
| R4 | Panel Progres Belajar di portal menampilkan ringkasan, penguasaan per mapel, topik lemah per mapel, dan extras sesuai `kind`, semua data di-escape | FE-73 | done | REL-56 |

## Acceptance Criteria

- **AC1:** Siswa dengan topik lemah di dua mapel mendapatkan catatan per mapel yang masing-masing menyebut seluruh topik lemahnya (bukan satu topik/mapel, bukan satu mapel saja).
- **AC2:** Portal: anak dengan enrollment aktif berlabel siswa terdaftar dan menerima `extras`; anak tanpa enrollment aktif berlabel tryout saja dan `extras` kosong/null — progres tryout (ringkasan, per mapel, topik lemah) tersedia untuk keduanya.
- **AC3 (Gate):** Tes `phase6az.mjs` lulus termasuk integrasi fixture dua kind; XLSX progres tetap berfungsi; build BO + portal sukses.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-57 | PM | Backlog ini, status board & README | — | REL-56 | done |
| BE-73 | Backend | `weak_topics_by_mapel` pada `loadStudentProgress` (+ ekspor untuk portal) | AC1 | REL-56 | done |
| BE-74 | Backend | Endpoint `/parent/progress` dengan `kind` + `extras` | AC2 | REL-56 | done |
| FE-72 | Frontend | Catatan otomatis per mapel di halaman Progres Siswa BO | AC1 | REL-56 | done |
| FE-73 | Frontend | Panel Progres Belajar portal | AC2 | REL-56 | done |
| QA-68 | QA | `phase6az.mjs` statis + integrasi dua kind | AC3 | REL-56 | done |
| REL-56 | Release | Restart API, build BO + portal, smoke; rollback = revert commit | AC3 | REL-56 | done |
