# Backlog — Fase 6ay: Isolasi Sesi Login per Aplikasi + Toggle Password + Konfigurasi Path WA

| Field | Isi |
|---|---|
| Fase | Fase 6ay (instruksi pemilik 2026-12-25) |
| Gate | `REL-55` (target) |
| Tanggal | 2026-12-25 |
| ADR | ADR-045 (nama cookie per aplikasi) |
| Status | done — deployed 2026-12-25; gate REL-55 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ax ter-commit `d57ea5e`; catatan audit backlog `a8a3048`; gate lain tidak dibuka ulang |

## Konteks

Pemilik melaporkan bug skema login: setelah login sebagai admin di BO,
kemudian login sebagai siswa di portal, tab BO tidak lagi memiliki akses
(dianggap siswa). Akar masalah: semua subdomain berbagi nama cookie yang
sama pada domain `.hanyadi.web.id`, sehingga login portal menimpa sesi BO.

Batch ini juga mengerjakan: ikon mata (toggle lihat/sembunyi) pada setiap
input password, dan konfigurasi path endpoint WA (`WA_API_PATH`, bawaan
`/messages`) agar sender cocok dengan provider tanpa mengubah kode.

## Requirement

| ID | Requirement | Owner | Status | Gate |
|---|---|---|---|---|
| R1 | Cookie sesi portal/tutor/tryout memakai nama khusus aplikasi; BO tetap nama lama; fallback baca nama lama; logout hanya menghapus cookie aplikasinya (ADR-045) | BE-72 | done | REL-55 |
| R2 | Presentation service membaca cookie tryout baru (fallback lama) | BE-72 | done | REL-55 |
| R3 | Toggle mata di semua input password BO (login, users, peserta, prospektus, tutor) | FE-71 | done | REL-55 |
| R4 | Toggle mata di input password portal, tutor, tryout (login & ganti password) | FE-71 | done | REL-55 |
| R5 | Path endpoint WA dapat diatur via `WA_API_PATH` (bawaan `/messages`); kontrak payload `{to, body}` + Bearer didokumentasikan | BE-72 | done | REL-55 |

## Acceptance Criteria

- **AC1:** Login portal/tutor/tryout tidak mengubah cookie sesi BO: `/auth/me` BO tetap mengenali admin setelah login siswa di portal pada browser yang sama.
- **AC2:** Sesi lama (cookie nama lama) tetap diterima aplikasi masing-masing sampai refresh berikutnya menerbitkan nama baru.
- **AC3:** Setiap input password memiliki tombol mata yang menukar tipe `password`/`text`.
- **AC4 (Gate):** Tes `phase6ay.mjs` lulus (statis + integrasi isolasi cookie dengan fixture sementara yang dibersihkan); build FE/portal/tutor/tryout sukses; restart API + presentation.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-56 | PM | Backlog ini, ADR-045, status board & README | — | REL-55 | done |
| BE-72 | Backend | Pemisahan nama cookie (parent/tutor/participant/presentation) + `WA_API_PATH` | AC1, AC2 | REL-55 | done |
| FE-71 | Frontend | Komponen PasswordInput BO + toggle statis portal/tutor/tryout | AC3 | REL-55 | done |
| QA-67 | QA | `phase6ay.mjs` statis + integrasi isolasi cookie | AC4 | REL-55 | done |
| REL-55 | Release | Build semua aset, restart `bank-soal-api` + presentation, smoke; rollback = revert commit | AC4 | REL-55 | done |
