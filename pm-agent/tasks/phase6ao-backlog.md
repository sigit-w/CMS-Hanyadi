# Backlog — Fase 6ao: Hub Sesi Peserta (AUD-14)

| Field | Isi |
|---|---|
| Fase | Fase 6ao (AUD-14 audit 6ag) |
| Gate | `REL-46` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-038` |
| Status | done — deployed 2026-12-23; gate REL-46 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6an ter-commit `d2019ef`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Login tryout terikat slug per sesi sehingga peserta multi-sesi
berlogin berkali-kali dan halaman utama tanpa slug tidak berguna.
Fase ini menghadirkan hub sesi: satu login dari halaman utama,
daftar sesi terikat, bind sesi saat diklik.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Ekspor `findLoginAccount`/`registerFailedLogin`/`accountTable` dari authRoutes; kolom `must_change_password` pada select login peserta | BE-65 | done | REL-46 | ADR-038 D1 |
| R2 | `POST /participant-account/login-hub` (kredensial peserta, lockout, Turnstile bila aktif, flag wajib ganti di respons) | BE-65 | done | REL-46 | ADR-038 D1 |
| R3 | `GET /participant-account/sessions` (daftar sesi terikat + status/selesai/ringkasan visibilitas; tertutup saat wajib ganti) | BE-65 | done | REL-46 | ADR-038 D2 |
| R4 | `POST /participant-account/bind-session` (cabut sesi hub, terbitkan sesi terikat slug tujuan + cookie) dan `POST /participant-account/logout` | BE-65 | done | REL-46 | ADR-038 D2 |
| R5 | Tryout tanpa slug: login hub → daftar sesi → bind & buka sesi; gerbang ganti password tetap berlaku; alur slug tidak berubah; bump aset + build ber-hash | TRY-30 | done | REL-46 | ADR-038 D3 |
| R6 | Skenario `Q6AO-*`: login hub, daftar hanya sesi sendiri, bind membuka presentation, hub JWT ditolak presentation, gerbang wajib ganti di hub | QA-57 | done | REL-46 | — |
| R7 | OpenAPI jalur hub, README backend, status board & README PM, ADR-038 ditautkan | DOC-27 | done | REL-46 | — |

## Acceptance Criteria

- **AC1:** Peserta dapat login dari `tryout.hanyadi.web.id/` tanpa slug dan melihat tepat sesi yang terikat padanya (termasuk sesi remedial), masing-masing dengan tautan sesi yang berfungsi.
- **AC2:** JWT hub tidak dapat mengerjakan soal (presentation menolak) dan tidak dapat membaca data portal; JWT portal tetap tidak dapat mengerjakan soal.
- **AC3:** Akun berflag wajib ganti diarahkan ke gerbang ganti password dari login hub maupun slug; daftar/bind sesi tertutup sampai password diganti.
- **AC4 (Gate):** Tanpa migrasi skema; restart backend sehat; build aset tryout ter-verifikasi live; tes `phase6ao.mjs` lulus termasuk integrasi dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-45 | PM | ADR-038, backlog ini, status board & README | — | REL-46 | done |
| BE-65 | Backend | Endpoint hub di `participantAccountRoutes.js` + ekspor helper auth | AC1–AC3 | REL-46 | done |
| TRY-30 | Tryout | Mode hub tanpa slug pada klien peserta | AC1–AC3 | REL-46 | done |
| QA-57 | QA | `phase6ao.mjs` statis + integrasi, cleanup fixture & sesi uji | AC4 | REL-46 | done |
| DOC-27 | Dokumentasi | OpenAPI, README, status board | AC4 | REL-46 | done |
| REL-46 | Release | Restart backend, build aset tryout, smoke hub live; rollback = revert commit | AC4 | REL-46 | done |

## Risiko & Catatan

- Sesi hub memakai bentuk sesi-netral yang sudah disahkan migrasi
  `053` untuk portal; klaimnya tanpa `parent.read` sehingga tidak
  tertukar dengan sesi portal.
- Bind mencabut sesi hub yang dipakai untuk membuka sesi tujuan;
  sesi terikat lain yang masih hidup tidak disentuh.
- Urutan kandidat akun siswa/prospektus mengikuti `findLoginAccount`
  existing (asumsi ID lintas tabel bawaan desain lama, ADR-034).
