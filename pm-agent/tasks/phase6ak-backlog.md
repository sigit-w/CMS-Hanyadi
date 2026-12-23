# Backlog — Fase 6ak: Keamanan Kredensial Peserta (AUD-11)

| Field | Isi |
|---|---|
| Fase | Fase 6ak (AUD-11 audit 6ag) |
| Gate | `REL-42` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-034` |
| Status | done — deployed 2026-12-23; gate REL-42 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6aj ter-commit `3e55102`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

AUD-11 meminta: rahasia awal acak (bukan digit WA), paksa ganti
password saat login pertama, dan anti-bot publik. Lockout gagal login
sudah ada (5× → kunci 15 menit) di semua jalur login peserta.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Migrasi `055`: `must_change_password` di `siswa`+`prospektus`, backfill akun berkredensial = true, view `tryout_participants` memuat kolom (append) | BE-58 | done | REL-42 | ADR-034 D2 |
| R2 | Generator acak di `identity.js`; semua jalur pembuatan akun memakai rahasia acak bila tidak dipasok admin (siswa, umum, konversi, registrasi mandiri+konfirmasi); insert menyetel `must_change_password=true`; reset admin menyetel ulang true | BE-58 | done | REL-42 | ADR-034 D1/D5 |
| R3 | `POST /participant-account/change-password`: auth peserta (tryout/portal), verifikasi kredensial aktif, min. 8 karakter + konfirmasi, hapus plain, matikan flag | BE-59 | done | REL-42 | ADR-034 D3 |
| R4 | Payload login/`/auth/me` peserta memuat `must_change_password`; presentation menolak start/submit saat flag aktif (403 `PASSWORD_CHANGE_REQUIRED`); endpoint data portal menolak saat flag aktif | BE-59/PRES-10 | done | REL-42 | ADR-034 D2 |
| R5 | Anti-bot registrasi publik: honeypot + waktu isi minimum; Turnstile opsional (env) pada registrasi, login peserta, login portal + site key di info/branding | BE-60 | done | REL-42 | ADR-034 D4 |
| R6 | Tryout: gerbang ganti password saat `must_change_password` (sebelum sesi dimuat) + widget Turnstile bila site key ada; bump aset | TRY-29 | done | REL-42 | ADR-034 D2/D4 |
| R7 | Portal: gerbang ganti password pada 403 `PASSWORD_CHANGE_REQUIRED` + widget Turnstile bila site key ada; bump aset | FE-54 | done | REL-42 | ADR-034 D2/D4 |
| R8 | BO: teks bantuan password awal diperbarui (acak + wajib ganti); tidak ada perubahan alur salin kredensial | FE-55 | done | REL-42 | ADR-034 D5 |
| R9 | Skenario `Q6AK-*`: rahasia acak bukan WA, gerbang login pertama tryout+portal, ganti password menghapus plain, honeypot ditolak | QA-53 | done | REL-42 | — |
| R10 | OpenAPI change-password + site key, README backend/db, status board & README PM, ADR-034 | DOC-23 | done | REL-42 | — |

## Acceptance Criteria

- **AC1:** Akun baru tanpa password dari admin mendapat password/PIN acak yang tidak sama dengan digit WA/nama; akun hasil konfirmasi registrasi mandiri juga acak.
- **AC2:** Login pertama (tryout/portal) memuat `must_change_password=true`; mengerjakan soal dan membaca data portal ditolak (403 berkode) sampai diganti; setelah ganti (min. 8 karakter, verifikasi kredensial lama benar) akses normal dan flag mati.
- **AC3:** Setelah ganti sendiri, `password_plain`/`pin_plain` akun kosong sehingga BO tidak lagi menampilkan password peserta.
- **AC4:** Submit registrasi publik dengan honeypot terisi atau waktu isi <2 detik ditolak tanpa membuat baris registrasi; Turnstile diverifikasi bila secret env terisi dan dilewati bila tidak.
- **AC5 (Gate):** Migrasi `055` idempotent setelah backup; service restart sehat; build FE/Tryout/Portal terverifikasi; tes `phase6ak.mjs` lulus termasuk integrasi dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-41 | PM | ADR-034, backlog ini, status board & README | — | REL-42 | done |
| BE-58 | Backend | Migrasi `055`, generator acak, semua jalur pembuatan/reset kredensial | AC1 | REL-42 | done |
| BE-59 | Backend | Router participant-account + payload login/me + gate portal | AC2, AC3 | REL-42 | done |
| PRES-10 | Presentation | Gerbang must_change pada attempt/submit | AC2 | REL-42 | done |
| BE-60 | Backend | Honeypot/timing/Turnstile (registrasi, login peserta, login portal) + site key publik | AC4 | REL-42 | done |
| TRY-29 | Tryout | Gerbang ganti password + widget Turnstile opsional | AC2, AC4 | REL-42 | done |
| FE-54 | Frontend | Portal: gerbang ganti password + Turnstile opsional | AC2, AC4 | REL-42 | done |
| FE-55 | Frontend | Teks bantuan BO peserta | AC1 | REL-42 | done |
| QA-53 | QA | `phase6ak.mjs` statis + integrasi, cleanup fixture & sesi uji | AC5 | REL-42 | done |
| DOC-23 | Dokumentasi | OpenAPI, README, status board | AC5 | REL-42 | done |
| REL-42 | Release | Backup, migrasi, restart backend+presentation, build FE, reload nginx CSP Turnstile, smoke; rollback = revert commit (kolom aditif dibiarkan) | AC5 | REL-42 | done |

## Risiko & Catatan

- Akun existing (DB saat ini hanya akun siswa contoh) akan diminta
  ganti password sekali pada login berikutnya karena backfill `true`.
  Pemulihan bila terkunci: reset password lewat BO (yang juga
  menyalakan flag lagi).
- Password/PIN awal tetap tampil di BO sampai login pertama
  (mekanisme salin kredensial existing); setelah peserta mengganti
  sendiri, salinan plain dihapus.
- Turnstile hanya aktif bila pemilik mengisi
  `TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY` di env service backend;
  tanpa itu tidak ada perubahan perilaku login/registrasi selain
  honeypot+timing pada registrasi publik.
- Disambiguasi akun siswa vs prospektus pada ganti password memakai
  verifikasi kredensial aktif per kandidat (pola login existing);
  keterbatasan ID lintas tabel adalah bawaan desain lama di luar
  scope fase ini.
