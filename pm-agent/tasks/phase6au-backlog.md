# Backlog — Fase 6au: Portal Tutor (AUD-16 lanjutan)

| Field | Isi |
|---|---|
| Fase | Fase 6au (AUD-16 lanjutan: portal tutor) |
| Gate | `REL-52` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-044` |
| Status | done — deployed 2026-12-23; gate REL-52 GO (DNS publik terverifikasi resolve) |
| Pemilik | PM |
| Melanjutkan | Fase 6at ter-commit `bf40c02`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Tutor belum memiliki akun login: jadwal dan payout dibagikan admin
manual. Fase ini menambahkan akun tutor opsional + portal tutor
read-only di subdomain sendiri.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Migrasi `060`: kredensial tutor (`username` unik case-insensitive, hash, wajib ganti, lockout) + tabel `tutor_sessions`; backup DB pra-migrasi | BE-70 | done | REL-52 | ADR-044 D1/D2 |
| R2 | Router tutor: `POST /tutor/login`, `/refresh`, `/logout`, ganti password; middleware `requireTutor` (JWT tutor + sesi tutor + tutor aktif) | BE-70 | done | REL-52 | ADR-044 D2 |
| R3 | `GET /tutor/me`, `/tutor/schedules`, `/tutor/payouts` (hanya data tutor pemilik sesi; gerbang wajib ganti pada data) | BE-70 | done | REL-52 | ADR-044 D3 |
| R4 | CRUD tutor BO menerima username/password (buat: berpasangan; ubah: password kosong = tetap) dengan keunikan username | BE-70 | done | REL-52 | ADR-044 D4 |
| R5 | `tutor-agent/` statis (login, gate ganti password, jadwal, payout) + build ber-hash + vhost `tutor.hanyadi.web.id` | FE-67/INF-10 | done | REL-52 | ADR-044 D3 |
| R6 | BO: field username + password (reset) pada form tutor | FE-68 | done | REL-52 | ADR-044 D4 |
| R7 | Skenario `Q6AU-*`: login tutor, wajib ganti, jadwal/payout hanya milik sendiri, tutor lain tidak bocor | QA-63 | done | REL-52 | — |
| R8 | OpenAPI tutor, README backend/db + tutor-agent, status board & README PM, ADR-044 ditautkan | DOC-33 | done | REL-52 | — |

## Acceptance Criteria

- **AC1:** Tutor dengan username/password dari BO dapat login portal; login pertama wajib ganti password; jadwal dan payout yang tampil hanya milik tutor tersebut.
- **AC2:** JWT tutor tidak membuka endpoint peserta/portal orang tua/BO, dan JWT peserta tidak membuka endpoint tutor.
- **AC3:** Tutor tanpa username tidak dapat login (pesan kredensial tidak valid generik); menonaktifkan tutor langsung mencabut akses portalnya.
- **AC4 (Gate):** Migrasi `060` idempotent setelah backup; health 200 pasca-restart; build FE + aset tutor sukses; portal terverifikasi dari origin (DNS publik menunggu pemilik); tes `phase6au.mjs` lulus termasuk integrasi dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-51 | PM | ADR-044, backlog ini, status board & README | — | REL-52 | done |
| BE-70 | Backend | Migrasi `060`, `tutorRoutes.js`, kredensial pada CRUD tutor | AC1–AC3 | REL-52 | done |
| FE-67 | Frontend | `tutor-agent/` portal tutor statis | AC1 | REL-52 | done |
| FE-68 | Frontend | Field kredensial form tutor BO | AC1 | REL-52 | done |
| INF-10 | Infra | Vhost `tutor.hanyadi.web.id` + reload + verifikasi origin | AC4 | REL-52 | done |
| QA-63 | QA | `phase6au.mjs` statis + integrasi, cleanup fixture | AC4 | REL-52 | done |
| DOC-33 | Dokumentasi | OpenAPI, README, status board | AC4 | REL-52 | done |
| REL-52 | Release | Backup, migrasi, restart backend, build FE+aset tutor, reload nginx, smoke | AC4 | REL-52 | done |

## Risiko & Catatan

- Subdomain `tutor.hanyadi.web.id` belum memiliki record DNS publik
  saat fase ditulis — pemilik menambahkan CNAME proxied ke
  `bo.hanyadi.web.id` di Cloudflare (pola sama dengan portal).
- Password tutor diatur admin dan wajib diganti saat login pertama;
  salinan plain tidak disimpan untuk tutor (berbeda dari peserta) —
  admin membagikan password awal lewat saluran internal bimbel.
- Sesi tutor terpisah (`tutor_sessions`) agar tidak mengubah
  constraint dan alur sesi CMS/peserta yang sudah berjalan.
