# Backlog — Fase 6ai: Portal Orang Tua (Read-Only)

| Field | Isi |
|---|---|
| Fase | Fase 6ai (Fase 2 audit 6ag — portal orang tua dahulu) |
| Gate | `REL-40` (target) |
| Tanggal | 2026-12-22 |
| ADR | `ADR-032` |
| Status | done — deployed 2026-12-22/23; gate REL-40 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ah ter-commit `9d8dbee` dan ter-push; `REL-34` tetap open; `REL-38` menunggu smoke sesi QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks / Keputusan Pemilik

Pemilik meminta commit Fase 6ag–6ah dahulu, kemudian lanjut Fase 2
dengan **portal orang tua dahulu**. Portal v1 bersifat read-only:
profil anak, program aktif, tagihan & status bayar, jadwal bimbel,
ringkasan hasil tryout. Pembayaran dari portal dan akun wali terpisah
di luar scope v1 (lihat ADR-032).

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | `POST /parent/login` akun `siswa` (jenis `siswa`) + lockout gagal-login; sesi `tryout_session_id IS NULL` + klaim `parent.read`; cookie sama seperti sesi lain; migrasi `053` melonggarkan check constraint sesi portal | BE-55 | done | REL-40 | ADR-032 D2/D5 |
| R2 | `requireParent`: verifikasi JWT + baris sesi portal; JWT tryout biasa tertolak; `POST /parent/refresh` khusus sesi portal; `POST /parent/logout` | BE-55 | done | REL-40 | ADR-032 D2/D3 |
| R3 | `GET /parent/me`: profil siswa + program/enrollment aktif | BE-55 | done | REL-40 | ADR-032 D1 |
| R4 | `GET /parent/invoices`: tagihan siswa (total setelah diskon, terbayar, sisa, status) + info rekening `bank_account` | BE-55 | done | REL-40 | ADR-032 D1 |
| R5 | `GET /parent/schedules`: sesi bimbel 30 hari ke depan untuk siswa (program, pengajar, ruang, status) + 10 sesi terakhir dengan status kehadiran siswa bila tercatat | BE-55 | done | REL-40 | ADR-032 D1 |
| R6 | `GET /parent/results`: ringkasan tryout per sesi mengikuti ADR-031 (level, rilis waktu, selesai; persen dari yang dinilai; tautan sesi peserta) | BE-55 | done | REL-40 | ADR-032 D4 |
| R7 | Frontend statis `parent-agent/` (login, profil, tagihan, jadwal, hasil; refresh-sekali pada 401; escape semua teks server) + `package.json` check | FE-51 | done | REL-40 | ADR-032 D1 |
| R8 | Vhost nginx `portal.hanyadi.web.id` (root `parent-agent`, CSP/HSTS, proxy `/api`), `nginx -t` + reload; DNS dicatat sebagai langkah pemilik | INF-07 | done | REL-40 | ADR-032 D5 |
| R9 | Skenario `Q6AI-*`: login portal, isolasi data antar-siswa, JWT tryout tertolak, refresh portal, hasil mengikuti visibilitas | QA-51 | done | REL-40 | — |
| R10 | README backend, status board, README PM sinkron | DOC-21 | done | REL-40 | — |

## Acceptance Criteria

- **AC1:** Orang tua dapat login di portal dengan username/password peserta didik; password salah berurutan mengunci akun sementara seperti login peserta; akun prospektus/umum dan akun CMS ditolak di login portal.
- **AC2:** JWT login tryout (terikat sesi) tidak dapat membaca endpoint portal mana pun (403), dan sesi portal tidak dapat membaca endpoint tryout/presentation (muatan sesi tetap); data yang tampil hanya milik siswa yang login.
- **AC3:** Tagihan menampilkan nominal, diskon, total, terbayar, sisa, status, dan jatuh tempo yang benar terhadap pembayaran tercatat; info rekening tampil bila diatur admin.
- **AC4:** Jadwal menampilkan sesi mendatang milik siswa dengan pengajar/ruang/program; sesi lampau menampilkan status kehadiran siswa bila sudah dicatat admin.
- **AC5:** Hasil tryout mengikuti ADR-031 per sesi (admin selalu tertutup dengan teks tunggu rilis; score/explanation tampil ringkasan setelah selesai & waktunya rilis); tautan membuka halaman sesi peserta yang benar.
- **AC6 (Gate):** Satu-satunya migrasi adalah `053` (constraint sesi portal, setelah backup DB); health backend 200 pasca-restart; halaman portal dan asetnya 200 dari origin (`--resolve` bila DNS belum diarahkan pemilik); tes `phase6ai.mjs` lulus (integrasi dengan fixture yang dibersihkan).

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-39 | PM | ADR-032, backlog ini, status board & README | — | REL-40 | done |
| BE-55 | Backend | Router `src/parentRoutes.js` (login/refresh/logout/me/invoices/schedules/results) + mount di `app.js` | AC1–AC5 | REL-40 | done |
| FE-51 | Frontend | `parent-agent/` halaman statis portal orang tua | AC1–AC5 | REL-40 | done |
| INF-07 | Infra | Vhost `portal.hanyadi.web.id` + reload + verifikasi origin | AC6 | REL-40 | done |
| QA-51 | QA | `phase6ai.mjs` statis + integrasi, cleanup fixture & sesi uji | AC6 | REL-40 | done |
| DOC-21 | Dokumentasi | README backend, status board, README PM | AC6 | REL-40 | done |
| REL-40 | Release | Restart backend, smoke portal, keputusan gate; rollback = nonaktifkan vhost + revert commit | AC6 | REL-40 | done |

## Risiko & Catatan

- Kredensial portal = kredensial peserta didik (disengaja v1, ADR-032).
  Risiko ini setara dengan kondisi existing: password default siswa
  adalah digit WA orang tua; jalur perbaikan ada di AUD-11 backlog 6ag.
- `portal.hanyadi.web.id` belum memiliki record DNS publik saat fase
  ditulis — pemilik menambahkan CNAME proxied ke `bo.hanyadi.web.id`
  di Cloudflare. Sampai itu dilakukan, verifikasi origin memakai
  `curl --resolve` dan portal belum dapat dibagikan ke orang tua.
- Hasil tryout di portal menghormati pengaturan admin per sesi;
  membuka level ke publik bukan default migrasi `053` (migrasi itu
  hanya melonggarkan constraint sesi auth untuk portal).
- Endpoint portal mengembalikan hanya data milik siswa pemilik sesi;
  tidak ada parameter ID siswa dari klien untuk mencegah enumerasi.
