# Backlog — Fase 6as: Meeting URL & Feed iCal (AUD-20 lite)

| Field | Isi |
|---|---|
| Fase | Fase 6as (AUD-20 versi tanpa kredensial eksternal) |
| Gate | `REL-50` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-042` |
| Status | done — deployed 2026-12-23; gate REL-50 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ar ter-commit `690957b`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

AUD-20 (kalender & video) terblokir kredensial Google OAuth pemilik.
Batch ini mengerjakan bagian yang tidak butuh kredensial: tautan
meeting per sesi + feed iCal yang dapat dilanggan kalender keluarga.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Migrasi `058`: `bimbel_sessions.meeting_url TEXT`; backup DB pra-migrasi | BE-67 | done | REL-50 | ADR-042 D1 |
| R2 | Create/update/duplicate sesi menerima `meeting_url` (validasi URL http/https atau kosong, maks 500); calendar select menyertakan kolom | BE-67 | done | REL-50 | ADR-042 D1 |
| R3 | Portal: `meeting_url` pada jadwal mendatang; `GET /parent/calendar-link` bertoken + `GET /parent/calendar.ics` (token HMAC-SHA256) dengan VEVENT lengkap | BE-67 | done | REL-50 | ADR-042 D2 |
| R4 | BO: field Tautan meeting pada form Buat Sesi | FE-64 | done | REL-50 | ADR-042 D1 |
| R5 | Portal: tautan “Tambahkan ke Kalender (.ics)” di bagian Jadwal + link meeting per sesi; bump aset + build ber-hash | FE-65 | done | REL-50 | ADR-042 D2 |
| R6 | Skenario `Q6AS-*`: token salah 403, ICS berisi sesi & meeting_url fixture, sesi tanpa meeting tetap tampil | QA-61 | done | REL-50 | — |
| R7 | OpenAPI meeting_url + calendar-link/ics, README backend/db, status board & README PM, ADR-042 ditautkan | DOC-31 | done | REL-50 | — |

## Acceptance Criteria

- **AC1:** Admin dapat menyimpan tautan meeting pada sesi manual; duplikat sesi mewarisinya; portal menampilkan tautan hanya pada sesi yang terisi.
- **AC2:** URL feed dari `calendar-link` dapat dibuka tanpa cookie dengan token yang benar (ICS valid berisi UID/DTSTART/SUMMARY/LOCATION/DESCRIPTION), dan token salah ditolak 403.
- **AC3 (Gate):** Migrasi `058` idempotent setelah backup; health 200 pasca-restart; build FE+portal sukses; tes `phase6as.mjs` lulus termasuk integrasi dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-49 | PM | ADR-042, backlog ini, status board & README | — | REL-50 | done |
| BE-67 | Backend | Migrasi `058`, meeting_url CRUD sesi, endpoint calendar-link/ics | AC1, AC2 | REL-50 | done |
| FE-64 | Frontend | Field Tautan meeting form sesi BO | AC1 | REL-50 | done |
| FE-65 | Frontend | Portal: link ICS + tautan meeting per sesi | AC2 | REL-50 | done |
| QA-61 | QA | `phase6as.mjs` statis + integrasi, cleanup fixture | AC3 | REL-50 | done |
| DOC-31 | Dokumentasi | OpenAPI, README, status board | AC3 | REL-50 | done |
| REL-50 | Release | Backup, migrasi, restart backend, build FE+portal, smoke; rollback = revert commit (kolom aditif dibiarkan) | AC3 | REL-50 | done |

## Risiko & Catatan

- Token feed setara kredensial baca jadwal anak; dibuat dari secret
  JWT yang sama sehingga rotasinya mengikuti rotasi secret sistem.
- Feed iCal bersifat satu arah (langganan); perubahan jadwal di BO
  tercermin pada refresh langganan kalender, bukan push.
- Google Calendar dua arah tetap menunggu kredensial OAuth pemilik.
