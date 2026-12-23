# Backlog — Fase 6an: Code-Split & Rekap Kehadiran (AUD-19 + AUD-06 residual)

| Field | Isi |
|---|---|
| Fase | Fase 6an (AUD-19, AUD-06 sisa) |
| Gate | `REL-45` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-037` |
| Status | done — deployed 2026-12-23; gate REL-45 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6am ter-commit `f6d6092`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Audit 6ag AUD-19 meminta code-split BO dan aset Tryout ber-hash.
AUD-06 ternyata sudah dikerjakan sebagian besar sebelum audit
(pencatatan kehadiran siswa per sesi ada di BO) — tersisa rekap
agregat per siswa.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | BO lazy per halaman + manualChunks react/icons; fallback Suspense | FE-59 | done | REL-45 | ADR-037 D1 |
| R2 | Build aset ber-hash Tryout & Portal (`scripts/build-assets.mjs` per folder), nginx root ke `dist/` + cache immutable, README proses build di kedua folder | INF-08 | done | REL-45 | ADR-037 D2 |
| R3 | `GET /bimbel/reports/student-attendance?siswa_id=` (ringkasan + per program + sesi terakhir) | BE-64 | done | REL-45 | ADR-037 D3 |
| R4 | Kartu Rekap Kehadiran di Sesi & Jadwal BO (pilih siswa → ringkasan) | FE-60 | done | REL-45 | ADR-037 D3 |
| R5 | Skenario `Q6AN-*`: build menghasilkan hash konsisten, endpoint rekap benar pada fixture, halaman lama tetap berfungsi (regresi statis+integrasi terkait) | QA-56 | done | REL-45 | — |
| R6 | README backend, status board & README PM, ADR-037 ditautkan | DOC-26 | done | REL-45 | — |

## Acceptance Criteria

- **AC1:** Bundle awal BO terpisah per halaman (chunk halaman terpisah di `dist/assets`), navigasi tetap berfungsi.
- **AC2:** HTML Tryout & Portal yang disajikan mereferensikan aset ber-hash yang ada (200), cache immutable untuk aset; mengubah source tanpa build tidak ter-deploy (terverifikasi dengan build ulang).
- **AC3:** Rekap kehadiran siswa mengembalikan total per status dan persen yang benar dari fixture attendance, dengan guard jadwal bimbel.
- **AC4 (Gate):** Build FE/Tryout/Portal sukses, nginx reload OK, tes `phase6an.mjs` lulus, health semua service 200.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-44 | PM | ADR-037, backlog ini, status board & README | — | REL-45 | done |
| FE-59 | Frontend | Lazy pages + manualChunks di BO | AC1 | REL-45 | done |
| INF-08 | Infra | Build hash Tryout/Portal + nginx root/cache + README folder | AC2 | REL-45 | done |
| BE-64 | Backend | Endpoint student-attendance | AC3 | REL-45 | done |
| FE-60 | Frontend | Kartu rekap kehadiran BO | AC3 | REL-45 | done |
| QA-56 | QA | `phase6an.mjs` + smoke bundle/aset live | AC4 | REL-45 | done |
| DOC-26 | Dokumentasi | README, status board | AC4 | REL-45 | done |
| REL-45 | Release | Build FE, build aset tryout/portal, restart backend, reload nginx, smoke | AC4 | REL-45 | done |

## Risiko & Catatan

- Lazy loading mengubah semua import halaman; regresi dimitigasi build
  penuh dan smoke navigasi menu utama (tes statis menandai lazy).
- Folder `dist/` Tryout/Portal sekarang artefak deploy: jangan edit
  hasil build langsung; edit source lalu build ulang.
- Rekap kehadiran hanya membaca `bimbel_attendance` kind `siswa`
  yang sudah dicatat admin per sesi; sesi tanpa catatan diabaikan.
