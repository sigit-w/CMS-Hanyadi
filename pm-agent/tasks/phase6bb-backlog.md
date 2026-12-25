# Backlog — Fase 6bb: AUD-08 Dashboard Beranda Berbasis Role

| Field | Isi |
|---|---|
| Fase | Fase 6bb (AUD-08 dari backlog Fase 6ag; instruksi pemilik 2026-12-25) |
| Gate | `REL-58` (target) |
| Tanggal | 2026-12-25 |
| ADR | — (scope mengikuti baris AUD-08 pada `phase6ag-backlog.md`) |
| Status | done — deployed 2026-12-25; gate REL-58 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ba ter-commit `0574910`; gate lain tidak dibuka ulang |

## Konteks

AUD-08 meminta beranda berbasis role menggantikan redirect default ke
Daftar Soal: sesi hari ini, pendaftaran menunggu konfirmasi, antrean
Need Review, tagihan jatuh tempo, dan payout belum dibayar, dengan
badge jumlah. Item ini berstatus *ready* sejak Fase 6ag tetapi belum
pernah dikerjakan. Batch yang sama juga membuat **data simulasi tryout
yang sengaja dipertahankan** (tidak dibersihkan) agar pemilik dapat
melihat hasil topik lemah per mapel (Fase 6az) secara langsung.

## Requirement

| ID | Requirement | Owner | Status | Gate |
|---|---|---|---|---|
| R1 | `GET /dashboard/summary`: agregat per widget yang **hanya menyertakan area yang diizinkan permission pengguna** (sesi hari ini, pendaftaran pending, need review, penilaian pending, tagihan jatuh tempo ≤7 hari, payout pending) | BE-75 | done | REL-58 |
| R2 | Halaman Beranda menjadi tujuan default (`#/`) menggantikan redirect ke Daftar Soal; kartu widget sesuai data R1 dengan tautan ke halaman sumbernya | FE-74 | done | REL-58 |
| R3 | Menu Beranda di sidebar (selalu terlihat) + badge jumlah pada menu Need Review, Penilaian Esai, Keuangan, dan Fee & Payout bila widgetnya ada | FE-74 | done | REL-58 |
| R4 | Data simulasi tryout yang dipertahankan: satu siswa simulasi dengan riwayat dua sesi/dua mapel yang menghasilkan topik lemah beragam per mapel pada Progres Siswa, terverifikasi via API, **tidak dihapus** | SIM-01 | done | REL-58 |

## Acceptance Criteria

- **AC1:** Pengguna admin mendarat di Beranda; kartu widget tampil sesuai permission (admin: semua), angka pada kartu sama dengan query sumbernya.
- **AC2:** Pengguna tanpa permission area tertentu tidak menerima widget area tersebut dari API maupun tampilannya.
- **AC3:** Menu sidebar yang bersangkutan menampilkan badge angka yang sama dengan kartu beranda.
- **AC4 (Gate):** Tes `phase6bb.mjs` lulus termasuk integrasi agregat admin; build FE sukses; data simulasi R4 terverifikasi ada dan `weak_topics_by_mapel`-nya sesuai rancangan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-59 | PM | Backlog ini, status board & README | — | REL-58 | done |
| BE-75 | Backend | `dashboardRoutes.js` + mount `/api/v1/dashboard` | AC1, AC2 | REL-58 | done |
| FE-74 | Frontend | `HomeDashboard.jsx`, routing Beranda, badge sidebar, `getDashboardSummary` | AC1–AC3 | REL-58 | done |
| QA-69 | QA | `phase6bb.mjs` statis + integrasi agregat | AC4 | REL-58 | done |
| SIM-01 | PM/QA | Data simulasi dipertahankan + verifikasi API | AC4 | REL-58 | done |
| REL-58 | Release | Restart API, build FE, smoke; rollback = revert commit (data simulasi ditinggal) | AC4 | REL-58 | done |
