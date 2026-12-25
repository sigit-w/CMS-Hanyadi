# Status Board — Fase 3–6 & Tryout

Diperbarui oleh PM setiap hari kerja. Status per 2026-12-05; Bimbel flow update (PM-24). Fase 3–5 & tryout final 2026-11-21, Fase 6i final 2026-11-22, Fase 6j, 6k, dan 6l final 2026-11-23. Fase 6m (sinkronisasi mapel soal–tryout) final 2026-11-24 dengan `REL-15` **GO** setelah regresi penuh 169/169. Fase 6n (Manajemen Bimbel) final 2026-11-24 dengan `REL-16` **GO**. Fase 6o (alur Buat Tryout & Peserta Umum) final 2026-11-24 dengan `REL-17` **GO**; regresi 142/142, migrasi 020/021/022 terpasang, dan aset produksi terverifikasi. Fase 6p (peserta tryout, detail, hapus relasi, & Prospektus) final 2026-11-24 dengan `REL-18` **GO**; regresi 150/150, migrasi `023` terpasang, bundle `index-CIWSCIZ4.js`, dan aset tryout terverifikasi. Fase 6q (Kelola Peserta dari Daftar Tryout) final 2026-11-24 dengan `REL-19` **GO**, regresi 155/155, bundle `index-D0au7v9d.js`. Fase 6r (Perubahan flow tryout: siswa/prospektus & kredensial) final 2026-11-24 dengan `REL-20` **GO**; regresi 162/162, migrasi `024` terpasang, bundle `index-B10Efnkg.js`. Fase 6s (tryout-scoped login & pemisahan peserta) final 2026-11-24 dengan `REL-21` **GO**; regresi 169/169, migrasi `025` terpasang, bundle `index-CwovVZBt.js`. **Fase 6 ditutup 2026-11-24** dengan seluruh gate `REL-01…REL-21` GO, regresi final 169/169, implementasi di commit `45b8daa`, dan penutup di commit `d3a7918`. Fitur True-False Multi-Pernyataan dikerjakan setelah penutup Fase 6 sebagai task PM-22 dengan gate `REL-22` dan regresi 174/174. Mode CBT Lengkap dikerjakan berikutnya sebagai task PM-23 dengan gate `REL-23` dan regresi 179/179. Fase 6w final 2026-11-24 dengan `REL-29` **GO** dan Fase 6x final 2026-11-24 dengan `REL-30` **GO**; Fase 6y final 2026-11-25 dengan `REL-31` **GO** (commit `38af84a`, regresi 199/199), dan Fase 6z final 2026-11-25 dengan `REL-32` **GO** (regresi 206/206, backup `/tmp/opencode/bank_soal_db-pre032-2026-11-25.dump`). Fase 6aa final 2026-11-25 dengan `REL-33` **GO** (regresi 216/216, migrasi `034`, backup `/tmp/opencode/bank_soal_db-pre034-2026-11-25.dump`, bundle `index-H1JcLzJU.js`). Perubahan Fase 6aa masih berada di working tree (belum di-commit). Sumber backlog: `pm-agent/tasks/phase6-backlog.md`, `pm-agent/tasks/phase6j-backlog.md`, `pm-agent/tasks/phase6n-backlog.md`, `pm-agent/tasks/phase6o-backlog.md`, `pm-agent/tasks/phase6p-backlog.md`, `pm-agent/tasks/phase6r-backlog.md`, `pm-agent/tasks/phase6s-backlog.md`, dan bagian Fase 6k/6l/6m di bawah. Fase 6u final 2026-11-24 dengan `REL-27` **GO**; seluruh task Fase 6u selesai dan perubahan **di-commit serta di-push** di `b9f377a` — `Finalisasi Fase 6u — tryout bersesi dan tutup REL-27` — ke `origin/main`. Fase 6v final 2026-11-24 dengan `REL-28` **GO**; QA 36/36, DOC YAML OK, smoke/health OK, backup pre-6v tersedia, rollback ke `REL-27`, Fase 7 tetap dibatalkan.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-01 | PM | P0 | done | - | Requirement diturunkan ke task MVP |
| PM-02 | PM | P0 | done | PM-01 | Scope MVP dikunci |
| PM-03 | PM | P1 | done | PM-02 | Serah terima PM→Backend→Frontend→QA tercatat |
| PM-04 | PM | P0 | done | QA-06 | Release gate GO ditandatangani QA |
| BE-01 | Backend | P0 | done | - | `schema.sql` diapply, 9 tabel + view |
| BE-02 | Backend | P0 | done | - | Express + pg pool + dotenv + multer 2.5.0 |
| BE-03 | Backend | P0 | done | BE-01, BE-02 | `/health` 200, DB `up` |
| BE-04 | Backend | P0 | done | BE-03 | 3 mapel wajib |
| BE-05 | Backend | P1 | done | BE-03 | CRUD list/filter/create/detail/update/archive |
| BE-06 | Backend | P0 | done | BE-03 | Upsert kunci + `COALESCE` perbaikan bug QA |
| BE-07 | Backend | P1 | done | BE-03 | Import JSON/CSV/TXT + payload sumber |
| BE-08 | Backend | P1 | done | BE-03..BE-07 | `backend-agent/openapi/openapi.yaml` |
| BE-09 | Backend | P0 | done | BE-03..BE-07 | 19 skenario otomatis, 19 pass |
| FE-01 | Frontend | P0 | done | - | Vite + React 18, 63 paket |
| FE-02 | Frontend | P0 | done | FE-01 | Dashboard + filter mapel/status/search |
| FE-03 | Frontend | P0 | done | BE-03, BE-06 | API client + daftar soal |
| FE-04 | Frontend | P0 | done | BE-04 | Form soal + opsi + kunci |
| FE-05 | Frontend | P0 | done | BE-03 | Upload/import file & payload |
| FE-06 | Frontend | P1 | done | BE-07 | Indikator readiness v1/v2/v3 |
| FE-07 | Frontend | P0 | done | FE-03..FE-05 | Build produksi 151.57 kB |
| FE-08 | Frontend | P2 | backlog | FE-06 | Di luar scope MVP (aksesibilitas lanjutan) |
| QA-01 | QA | P0 | done | PM-01 | `qa-agent/scenarios-mvp.md` (19 skenario) |
| QA-02 | QA | P0 | done | BE-09 | Syntax backend & build frontend lolos |
| QA-03 | QA | P0 | done | FE-05 | API + koneksi DB + seed terverifikasi |
| QA-04 | QA | P0 | done | BE-01 | Uji endpoint positif & negatif |
| QA-05 | QA | P1 | done | QA-02, QA-03 | Uji alur form/import + aset UI |
| QA-06 | QA | P0 | done | QA-02..QA-05 | Release gate: GO, 0 bug tersisa |

## Fase 4 — Deploy & Hardening

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| DEP-01 | Backend | P0 | done | BE-09 | `bank-soal-api.service` active, `MemoryMax=192M` |
| DEP-02 | Infra | P0 | done | DEP-01 | `api.hanyadi.web.id` → `:8082` via Cloudflare/Nginx |
| DEP-03 | Infra | P0 | done | FE-07 | `cms.hanyadi.web.id` → frontend statis + proxy `/api/` |
| QA-07 | QA | P0 | done | QA-01 | 34 test awal (19 smoke + 15 edge) |
| QA-08 | QA | P0 | done | QA-07 | BUG-04/05/06 selesai; laporan `phase4-report.md` |

## Fase 5 — Multi-versi & Penyajian

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| BE-10 | Backend | P0 | done | BE-01 | `002_presentation_variants.sql` + filter `ready_version` |
| BE-11 | Backend | P0 | done | BE-10 | `bank-soal-presentation.service` `:8083`, `MemoryMax=128M` |
| BE-12 | Backend | P0 | done | BE-11 | Auth `X-Presentation-Key` + `403 VERSION_NOT_READY` |
| FE-09 | Frontend | P1 | done | BE-10 | Virtualisasi daftar + filter "Siap versi" |
| INF-01 | Infra | P1 | done | DEP-02 | gzip + cache immutable aset Vite |
| QA-09 | QA | P0 | done | QA-07, FE-09 | 46 test Fase 5 lolos; `phase5-report.md` |

## Tryout Peserta — 2026-11-21

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| TRY-01 | Frontend | P1 | done | BE-11 | Halaman statis peserta, pilih v1/v2/v3, jawab & lihat pembahasan |
| TRY-02 | Infra | P1 | done | TRY-01 | `tryout.hanyadi.web.id` aktif, proxy presentation/API same-origin |
| TRY-03 | Backend | P0 | done | BE-10 | `003_backfill_missing_variants.sql` + auto-variant saat readiness |
| QA-10 | QA | P0 | done | TRY-03 | 52 test lolos, 21 soal ready v1 → 0 gagal; `tryout-report.md` |
| REL-01 | PM | P0 | done | QA-10 | Release gate tryout: **GO** |

## Fase 6 — Manajemen Role & Login CMS/Tryout — 2026-11-22

Requirement: manajemen role di CMS; CMS dan tryout wajib login. Desain: `pm-agent/decisions/ADR-001-auth-role.md` (review QA via QA-11 sebelum migrasi).

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-05 | PM | P0 | done | - | Requirement dikunci; ADR-001 ditulis |
| PM-06 | PM | P0 | done | PM-05 | Breakdown + AC per agent di `tasks/phase6-backlog.md` |
| PM-07 | PM | P0 | done | PM-06 | Handoff ke Backend, Frontend, Tryout, QA diterbitkan |
| PM-08 | PM | P0 | done | QA-14 | Release gate Fase 6 bersama QA |
| BE-13 | Backend | P0 | done | PM-05, QA-11 | `004_auth_roles.sql`, 5 role seed, admin dari env |
| BE-14 | Backend | P0 | done | BE-13 | Login/refresh/logout/me, cookie HttpOnly domain `.hanyadi.web.id` |
| BE-15 | Backend | P0 | done | BE-13, BE-14 | CRUD role + penugasan role user, guard admin terakhir |
| BE-16 | Backend | P0 | done | BE-14, BE-15 | Middleware auth/RBAC + OpenAPI diperbarui |
| BE-17 | Backend | P0 | done | BE-13..BE-16 | Test auth & RBAC, negatif path |
| FE-10 | Frontend | P0 | done | BE-14 | Login, session guard, refresh, logout |
| FE-11 | Frontend | P0 | done | BE-15 | UI manajemen role & penugasan (admin only) |
| FE-12 | Frontend | P0 | done | BE-16, FE-10 | RBAC navigasi & tombol aksi |
| FE-13 | Frontend | P1 | done | FE-10..FE-12 | Build produksi + regresi UI CMS |
| PRES-01 | Presentation | P0 | done | BE-14 | JWT cookie untuk baca tryout; write tetap `X-Presentation-Key` |
| TRY-04 | Tryout | P0 | done | BE-14 | Login tryout + gate sebelum render soal/pembahasan |
| TRY-05 | Tryout | P0 | done | TRY-04, BE-16, PRES-01 | `credentials: 'include'`, tangani 401/403 |
| TRY-06 | Tryout | P1 | done | TRY-04, TRY-05 | Regresi 52 skenario tryout dengan sesi |
| INF-02 | Infra | P0 | done | BE-14, FE-10, TRY-04 | Proxy `/api/`, CORS credentials, cookie domain, header aman |
| INF-03 | Infra | P1 | done | TRY-04 | Aset statis tryout tidak bocor tanpa login |
| QA-11 | QA | P0 | done | PM-05 | Review ADR-001 + test plan auth/RBAC (gate BE-13) |
| QA-12 | QA | P0 | done | BE-17 | Uji login/logout/refresh, cookie flags, rate limit |
| QA-13 | QA | P0 | done | BE-17, FE-11, FE-12 | Uji matriks 5 role & eskalasi privilege |
| QA-14 | QA | P0 | done | QA-12, QA-13, FE-13, TRY-06, INF-02, INF-03 | Regresi CMS/tryout + laporan release gate |
| REL-02 | PM | P0 | done | QA-14 | Release gate Fase 6: **GO**, deployed 2026-11-22 |

## Fase 6b — Pemisahan Halaman Input Soal & Buat User — 2026-11-22

Permintaan pemilik proyek: halaman input soal dan halaman create user berada di menu terpisah, tidak digabung dalam satu halaman.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| BE-18 | Backend | P0 | done | BE-15 | `POST /api/v1/users` + validasi password/role/duplikat; OpenAPI diperbarui |
| FE-14 | Frontend | P0 | done | BE-18 | Hash route `#/`, `#/questions/new`, `#/users/new`, `#/roles`; nav terpisah |
| FE-15 | Frontend | P0 | done | FE-14 | `QuestionInput.jsx`, `UserManagement.jsx`, `RoleManagement.jsx`, `Dashboard.jsx` |
| QA-15 | QA | P0 | done | BE-18, FE-15 | 67 test lulus; P5-14 memeriksa marker halaman terpisah |
| REL-03 | PM | P0 | done | QA-15 | Release gate Fase 6b: **GO**, deployed 2026-11-22 |

## Fase 6c — Perbaikan Akses Peserta Tryout — 2026-11-22

Gejala: halaman peserta menampilkan "Sesi berakhir. Silakan masuk kembali." Akar masalah: role `peserta` tidak punya `questions.read`, sehingga daftar soal memakai endpoint CMS `/api/v1/questions` yang mengembalikan 403 dan ditafsirkan UI sebagai sesi habis.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| BE-19 | Backend | P0 | done | BE-14 | Endpoint `GET /api/v1/tryout/questions` dengan `tryout.access`, hanya soal ready + tanpa kunci jawaban |
| TRY-07 | Tryout | P0 | done | BE-19 | UI memakai endpoint tryout; 403 kini dibedakan sebagai "tidak memiliki akses"; aset `?v=4` |
| QA-16 | QA | P0 | done | BE-19, TRY-07 | 68 test lulus; peserta 200 di endpoint tryout, 403 di endpoint CMS |
| REL-04 | PM | P0 | done | QA-16 | Release gate perbaikan peserta: **GO**, deployed 2026-11-22 |

## Fase 6d — Checkbox Permission RBAC — 2026-11-22

Permintaan pemilik proyek: di menu Kelola Role, admin dapat memilih permission mana saja yang diberikan ke role tertentu memakai checkbox.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| BE-20 | Backend | P0 | done | BE-15 | `GET /permissions` + `PUT /roles/{id}/permissions`, proteksi `roles.manage` admin |
| FE-16 | Frontend | P0 | done | BE-20 | Panel checkbox per role, Pilih semua/Kosongkan, Simpan Hak Akses |
| QA-17 | QA | P0 | done | BE-20, FE-16 | 70 test lulus; validasi permission invalid, non-admin 403, admin lockout 409 |
| REL-05 | PM | P0 | done | QA-17 | Release gate checkbox RBAC: **GO**, deployed 2026-11-22 |

## Fase 6e — Ubah Password di Halaman Buat User — 2026-11-22

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| BE-21 | Backend | P0 | done | BE-20 | `PUT /users/{id}/password`, hash scrypt, reset lock, cabut sesi lama |
| FE-17 | Frontend | P0 | done | BE-21 | Panel "Ubah Password Pengguna" + tombol cepat per user di halaman Buat User |
| QA-18 | QA | P0 | done | BE-21, FE-17 | 71 test lulus; password lama 401, baru 200, refresh lama 401 |
| REL-06 | PM | P0 | done | QA-18 | Release gate ubah password: **GO**, deployed 2026-11-22 |

## Fase 6f — Permission Ubah Password di RBAC — 2026-11-22

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| BE-22 | Backend | P0 | done | BE-21 | Permission `users.password.write`, migrasi `005_user_password_permission.sql`, endpoint ubah password memakai permission ini |
| FE-18 | Frontend | P0 | done | BE-22 | Checkbox permission tampil otomatis di Kelola Role; panel Ubah Password disembunyikan jika tanpa permission |
| QA-19 | QA | P0 | done | BE-22, FE-18 | 72 test lulus; 403 sebelum grant, 200 sesudah grant |
| REL-07 | PM | P0 | done | QA-19 | Release gate permission ubah password: **GO**, deployed 2026-11-22 |

## Fase 6g — Manajemen Tryout — 2026-11-22

Permintaan pemilik proyek: menu baru untuk membuat Tryout dengan nama, tanggal, mapel, soal dari mapel tersebut, dan peserta ber-role `peserta`. Desain: `pm-agent/decisions/ADR-002-manajemen-tryout.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| BE-23 | Backend | P0 | done | ADR-002 | `009_tryout_management.sql`, `/api/v1/tryouts`, permission `tryouts.manage` |
| FE-19 | Frontend | P0 | done | BE-23 | Menu `#/tryouts`, form create + daftar TO |
| TRY-08 | Tryout | P0 | done | BE-23 | Filter soal aktif & pengaman submit sesuai daftar TO |
| QA-20 | QA | P0 | done | BE-23, FE-19, TRY-08 | Regresi + skenario Manajemen Tryout |
| REL-08 | PM | P0 | done | QA-20 | Release gate Fase 6g: **GO**, deployed 2026-11-22 |

## Fase 6h — Migrasi Template CMS ke Shadcn — 2026-11-22

Permintaan: cek memori, cek sesi opencode lain, tutup sesi lain, migrasi template CMS menggunakan Shadcn dengan hati-hati agar tidak OOM, buat to-do & laporan akhir, update report sistem.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| FE-SHADCN-01 | Frontend | P0 | done | - | Inventarisasi frontend React+Vite; strategi hemat memori (tanpa CLI berat) |
| FE-SHADCN-02 | Frontend | P0 | done | FE-SHADCN-01 | Tailwind 3 + PostCSS + token CSS variable + alias `@` + `components.json` |
| FE-SHADCN-03 | Frontend | P0 | done | FE-SHADCN-02 | Komponen UI Shadcn-style: button/input/textarea/label/card/badge/alert/select/table/checkbox |
| FE-SHADCN-04 | Frontend | P0 | done | FE-SHADCN-03 | Migrasi App, Login, Dashboard, QuestionInput, Role/User/Tryout/System pages |
| FE-SHADCN-05 | Frontend | P0 | done | FE-SHADCN-04 | Build sukses `NODE_OPTIONS=--max-old-space-size=384 npm run build`; tidak ada OOM |
| DOC-SHADCN-01 | PM/Docs | P1 | done | FE-SHADCN-05 | `frontend-agent/MIGRATION-SHADCN-REPORT.md` + update status board |
| FE-SHADCN-06 | Frontend | P0 | done | FE-SHADCN-05 | Redesign total UI: layout sidebar/dashboard responsif, semua halaman restyle Shadcn, build+deploy prod, laporan sistem dipulihkan |

## Fase 6i — Peserta Tryout Terpisah dari User CMS — 2026-11-22

Permintaan pemilik proyek: tabel peserta tryout tersendiri (nama, email, password; admin bisa reset), halaman CRUD di Manajemen Tryout, role `peserta` dihapus dari Buat User, laporan sistem diperbarui.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| BE-24 | Backend | P0 | done | - | `010_tryout_participants.sql`, `/api/v1/participants`, auth participant, penolakan role `peserta` |
| FE-20 | Frontend | P0 | done | BE-24 | Menu `#/tryouts/peserta`, picker peserta di TryoutManagement, filter role di UserManagement |
| TRY-09 | Tryout | P0 | done | BE-24 | Login email, assignment/submission/summary memakai `participant_id` |
| DOC-06I | PM/Docs | P1 | done | BE-24 | OpenAPI, `db/README.md`, laporan sistem sumber + deploy, QA/PM report |
| QA-21 | QA | P0 | done | BE-24, FE-20, TRY-09 | 8 skenario baru; total 99/99 test lolos |
| REL-09 | PM | P0 | done | QA-21 | Release gate Fase 6i: **GO**, deployed 2026-11-22 |

## Fase 6j — Penyederhanaan Soal & Pagination — 2026-11-23

Permintaan pemilik proyek: hapus versi v1/v2/v3 dari soal, soal baru otomatis publish/approve, buang status draft/review, pertanyaan tidak bold, pagination daftar soal default 20, handoff BE/FE/QA dengan deploy setelah GO, dan hemat memori. Desain: `pm-agent/decisions/ADR-004-penyederhanaan-soal.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-09 | PM | P0 | done | - | Requirement dikunci; opsi ADR dikonfirmasi pemilik |
| PM-10 | PM | P0 | done | PM-09 | Breakdown + handoff BE/PRES, FE/TRY, QA/PM |
| BE-25 | Backend | P0 | done | ADR-004 | Migrasi `015` diterapkan; status `approved`; versi/readiness keluar dari API; pagination 20 |
| PRES-02 | Presentation | P0 | done | ADR-004 | Sajikan soal dari tabel inti; gate `status='approved'`; internal `version='v1'` |
| FE-21 | Frontend | P0 | done | BE-25 | UI versi dihapus; filter approved/archived; stem non-bold; pagination Prev/Next |
| TRY-10 | Tryout | P0 | done | PRES-02 | Picker versi dihapus; stem non-bold; aset `?v=10` |
| DOC-06J | PM/Docs | P1 | done | BE-25, FE-21, TRY-10 | OpenAPI, DB/agent docs, checklist, laporan sistem diselaraskan |
| QA-22 | QA | P0 | done | BE-25, PRES-02, FE-21, TRY-10 | ADR disetujui; 118/118 test lolos; T-01/T-02 ditutup; 0 bug P0/P1 |
| REL-10 | PM | P0 | done | QA-22 | Release gate **GO**, deployed 2026-11-23; health/smoke OK, tanpa OOM |

## Fase 6k — Perapian Subdomain & Edit Soal — 2026-11-23

Permintaan pemilik: periksa `api`/`crm`/`office`, samakan subdomain tak terpakai dengan root, hilangkan dashboard CMS dari `api`, buka detail soal saat baris diklik, dan tambahkan kemampuan edit soal; terakhir sinkronkan status board dan laporan sistem.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| INF-04 | Infra | P1 | done | - | `crm`/`office` masuk vhost root di `/etc/nginx/sites-available/hanyadi.web.id:5` dan `:19`; HTTP/HTTPS identik dengan root; backup nginx tersedia |
| INF-05 | Infra | P1 | done | - | Static `frontend-agent/dist` dihapus dari API; `api.hanyadi.web.id/` kini 404 JSON; `/health`, `/presentation-health`, `/api/v1/*` aman |
| FE-22 | Frontend | P1 | done | - | Modal detail dari klik baris; fetch `GET /questions/:id`; tutup via tombol/backdrop/Esc |
| BE-26 | Backend | P1 | done | FE-22 | `PUT /questions/:id` transaksional untuk stem/mapel/tipe/kesulitan/opsi/kunci/pembahasan/gambar; OpenAPI diperbarui |
| FE-23 | Frontend | P1 | done | BE-26 | Form edit di modal dengan pratinjau/ganti gambar, radio/checkbox kunci, jawaban teks; list diperbarui setelah simpan |
| QA-23 | QA | P1 | done | FE-23 | Regresi 118/118 + smoke edit terpisah memakai sesi/soal sementara yang dibersihkan; 0 P0/P1 |
| DOC-06K | PM/Docs | P1 | done | FE-23 | OpenAPI, status board, dan laporan sistem diselaraskan dengan kondisi aktual |
| REL-11 | PM | P1 | done | QA-23 | **GO**, deployed 2026-11-23; nginx/api active, health OK, memori tersedia ~528 MiB, tanpa OOM |

## Fase 6l — Lembar Soal — 2026-11-23

Permintaan pemilik: halaman "Lembar Soal" di bawah Manajemen Soal dengan field nama, kode 12 karakter termasuk tanda hubung (auto-generate, bisa diubah; saran `LS-IPAS-mmyy`), keterangan, dan waktu pengerjaan berupa angka bebas (integer menit, bukan preset 60/90/120); create/edit soal dari satu mapel; satu soal bisa dipakai banyak lembar dan diberi flag kode lembar soal. Keputusan: kode unik dan dikunci setelah dipakai tryout (D2), waktu pengerjaan angka bebas bukan preset (D3), permission baru `question_sheets.manage` (D4), hapus = soft delete `archived` (D5). ADR-005 `accepted` di `pm-agent/decisions/ADR-005-lembar-soal.md`; handoff BE-27/FE-24/QA-24 diterbitkan dengan batasan cek `free -h` sebelum/sesudah dan test/build bergiliran agar tidak OOM. Amendemen urutan create 2026-11-23: urutan create menjadi nama → pilih mapel dari `mapels` → sistem generate kode → kode bisa diubah manual → soal tersembunyi sampai mapel dipilih → picker terfilter mapel dengan popup detail pada klik baris. Requirement lengkap ada di `pm-agent/tasks/phase6l-backlog.md`. Amendemen lanjutan 2026-11-23 (PM-13/D6): field **Kode** di Kelola Mapel dibatasi tepat 4 karakter alfanumerik kapital dan kode itulah yang dipakai langsung sebagai prefix `LS-<KODE>-mmyy`; pemetaan nama/fallback `CUST` tidak dipakai lagi. Ini adalah revisi baru setelah `REL-12`; BE-28/FE-25/QA-25 selesai dan `REL-13` **GO** 2026-11-23 dengan bundle `index-S-JiNOIO.js` serta regresi 126/126. Permintaan lanjutan PM-14/D7: filter tipe soal di Daftar Soal dan picker Lembar Soal selesai lewat BE-29/FE-26/QA-26; gate `REL-14` **GO** 2026-11-23 dengan regresi 129/129 dan bundle `index-BxuKDQvd.js`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-11 | PM | P1 | done | - | 8 poin requirement dicatat di `tasks/phase6l-backlog.md` |
| PM-12 | PM | P1 | done | PM-11 | Q1–Q5 terjawab; ADR-005 accepted |
| BE-27 | Backend | P1 | done | ADR-005 | Migrasi `016` terpasang; API lembar soal + `sheets` aktif; 8 skenario L lolos |
| FE-24 | Frontend | P1 | done | BE-27 | Menu `#/question-sheets`, urutan create sesuai amendemen, form/picker/daftar/arsip, flag Dashboard; build 256 MB sukses, bundle `index-WRy9fshq.js` (kemudian disusul `index-S-JiNOIO.js` oleh FE-25) |
| QA-24 | QA | P1 | done | BE-27, FE-24 | 126/126 test lolos, 0 fail; 0 bug P0/P1; QA6L-ENV-01/02/03 closed |
| DOC-06L | PM/Docs | P1 | done | BE-27, FE-24, QA-24 | ADR/backlog/handoff, OpenAPI, DB/agent docs, test case, laporan QA, status board diselaraskan dengan amendemen |
| REL-12 | PM | P1 | done | QA-24 | **GO**, 2026-11-23 untuk implementasi sebelum amendemen D6; fixture QA bersih, admin login terverifikasi, tanpa OOM |
| PM-13 | PM | P1 | done | PM-12 | Amendemen D6 dicatat; pemilik mengonfirmasi migrasi `MTKA/BIND/IPAS` |
| BE-28 | Backend | P1 | done | PM-13 | Migrasi `017`, `requireMapelCode()` 4 kapital, generator langsung `LS-<KODE>-mmyy`, OpenAPI/DB doc |
| FE-25 | Frontend | P1 | done | BE-28 | Form Kelola Mapel 4 kapital, label/default `MTKA/BIND/IPAS`; build `index-S-JiNOIO.js` terdeploy |
| QA-25 | QA | P1 | done | BE-28, FE-25 | Fixture 4 kapital, generator per kode mapel, regresi 126/126, 0 bug P0/P1 |
| REL-13 | PM | P1 | done | QA-25 | **GO**, 2026-11-23 untuk amendemen D6; gate terpisah dari `REL-12` |
| PM-14 | PM | P1 | done | PM-13 | D7 dicatat: filter tipe soal di Daftar Soal dan picker Lembar Soal |
| BE-29 | Backend | P1 | done | PM-14 | `question_type` filter di `GET /questions` dan `GET /question-sheets/question-picker`; validasi `QUESTION_TYPES` |
| FE-26 | Frontend | P1 | done | BE-29 | Dropdown filter tipe soal di Daftar Soal dan picker Lembar Soal; bundle `index-BxuKDQvd.js` |
| QA-26 | QA | P1 | done | BE-29, FE-26 | 3 skenario D7 (S-09a/S-09b/L-06a); regresi 129/129, 0 bug P0/P1 |
| REL-14 | PM | P1 | done | QA-26 | **GO** 2026-11-23 untuk D7; tidak otomatis mengubah `REL-13` |

## Fase 6m — Sinkronisasi Mapel Soal & Tryout — 2026-11-23

Gejala: setelah mapel soal diubah dan disimpan, soal tidak muncul di `tryout.hanyadi.web.id` meski statusnya `approved` dan mapelnya sama dengan sesi aktif. Akar masalah: daftar tryout hanya memuat soal yang tercatat di `tryout_session_questions` untuk sesi aktif, sementara perubahan `mapel_id` tidak menyentuh keanggotaan sesi; filter Daftar Soal CMS juga tetap memakai mapel lama sehingga soal seolah hilang.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-15 | PM | P1 | done | - | Temuan QA dicatat; ruang lingkup: backend, CMS, tryout, data terdampak, dokumentasi |
| BE-30 | Backend | P1 | done | PM-15 | `PUT /questions/:id` merekonsiliasi keanggotaan sesi tryout aktif saat mapel berubah (hapus dari sesi mapel lama, tambah ke sesi mapel baru) dalam satu transaksi; select `mapel_id` ditambahkan pada query soal |
| FE-27 | Frontend | P1 | done | BE-30 | Filter mapel Daftar Soal disesuaikan otomatis setelah simpan; daftar soal Manajemen Tryout dimuat ulang saat halaman mendapat fokus; build `index-CFDLsDdb.js` terdeploy |
| TRY-11 | Tryout | P1 | done | BE-30 | Daftar soal peserta dimuat ulang saat jendela mendapat fokus; aset `app.js?v=11` |
| DATA-06M | Backend/PM | P1 | done | BE-30 | Rekonsiliasi data existing: soal id 950 ditambahkan ke sesi aktif 29 (`position=2`); query daftar tryout peserta kini mengembalikan id 950 dan 144 |
| QA-27 | QA | P1 | done | BE-30, FE-27, TRY-11, DATA-06M | Verifikasi statis (`node --check`), build frontend sukses, simulasi SQL transaksional dengan rollback, health API 200. Regresi penuh final 169/169 dijalankan dengan `QA_ADMIN_PASSWORD` dari secret store; fixture dibersihkan |
| DOC-06M | PM/Docs | P1 | done | QA-27 | Status board dan laporan sistem diperbarui dengan gejala, akar masalah, perbaikan, serta batasan verifikasi |
| REL-15 | PM | P1 | done | QA-27 | Deploy aktif 2026-11-23 (backend direstart, frontend/tryout ter-update); gate **GO** 2026-11-24 setelah regresi penuh 169/169 |

## Fase 6n — Manajemen Bimbel — 2026-11-24

Permintaan pemilik: pindahkan **Kelola Siswa** dari grup Manajemen Tryout dan **Kelola Program Belajar** dari grup Setting ke menu tersendiri bernama **Manajemen Bimbel**. Perubahan hanya navigasi CMS; tidak ada schema, endpoint, atau permission baru. Keputusan tercatat di `pm-agent/decisions/ADR-006-manajemen-bimbel.md`; requirement lengkap di `pm-agent/tasks/phase6n-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-16 | PM | P1 | done | - | ADR-006 accepted; backlog + handoff BE-31/FE-28/QA-28 diterbitkan |
| BE-31 | Backend | P1 | done | PM-16 | Kontrak & permission terverifikasi (`401` tanpa cookie, guard source), tidak ada perubahan kode backend |
| FE-28 | Frontend | P1 | done | PM-16 | Grup `Manajemen Bimbel`, hash `#/bimbel/siswa` & `#/bimbel/program-belajar`, alias rute lama; bundle `index-CXNjTfX_.js` terdeploy |
| QA-28 | QA | P1 | done | BE-31, FE-28 | Marker P5-14/A-12/S-17 diselaraskan; N-01..N-03; regresi 132/132, 0 bug P0/P1 |
| REL-16 | PM | P1 | done | QA-28 | **GO** 2026-11-24; deploy frontend ke produksi, backend tidak direstart |

## Fase 6o — Alur Buat Tryout & Peserta Umum — 2026-11-24

Permintaan pemilik: ubah halaman Buat Tryout menjadi Nama Tryout (Camel/Title Case) → tanggal & jam mulai → tanggal & jam selesai → mapel → lembar soal sesuai mapel; tombol tambah peserta tidak wajib dengan pilihan `A. Peserta Didik` (ditunda) atau `B. Peserta Umum` (popup Nama, Sekolah, PIN 9 digit acak, WA orang tua). Nama + PIN dipakai login di halaman tryout. Keputusan lengkap di `pm-agent/decisions/ADR-007-peserta-umum-tryout.md`; requirement dan AC di `pm-agent/tasks/phase6o-backlog.md`. QA-29A wajib me-review desain dan rencana migrasi sebelum DDL diapply.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-17 | PM | P0 | done | - | ADR-007 accepted; backlog + handoff BE-32/FE-29/TRY-12/QA-29 diterbitkan |
| QA-29A | QA | P0 | done | PM-17 | Review ADR-007 & rencana migrasi 020/021; catatan perbaikan ditindaklanjuti di 022 dan endpoint legacy |
| BE-32 | Backend | P0 | done | QA-29A | Migrasi `020`/`021`/`022`, participant umum, jadwal & lembar soal, auth, OpenAPI; backend direstart |
| FE-29 | Frontend | P0 | done | BE-32 (kontrak) | Urutan form baru, picker lembar soal, peserta opsional, popup Umum & generator PIN; bundle `index-BWwbQxdi.js` |
| TRY-12 | Tryout | P0 | done | BE-32 (kontrak) | Login `Nama atau Email` / `Password atau PIN`, aset `?v=11`/`?v=12` terverifikasi |
| QA-29 | QA | P0 | done | QA-29A, BE-32, FE-29, TRY-12 | U-01..U-10 lolos; regresi 142/142, 0 bug P0/P1 |
| REL-17 | PM | P0 | done | QA-29 | **GO** 2026-11-24; terpisah dari `REL-15` yang kini ikut final **GO** |

## Fase 6p — Peserta Tryout, Detail, Hapus Relasi & Prospektus — 2026-11-24

Permintaan pemilik: siswa tidak tampil default di Buat Tryout; tombol tambah peserta membuka `A. Peserta Didik` / `B. Peserta Umum`; baris peserta terlampir diklik untuk detail; hapus pakai icon keranjang sampah, bukan checkbox; Umum yang dikeluarkan masuk halaman Prospektus; Siswa hanya terlepas dari tryout; label `Kelola Siswa Tryout` → `Kelola Siswa`; deploy/commit/push. Keputusan lengkap di `pm-agent/decisions/ADR-008-peserta-tryout-dan-prospektus.md`; requirement dan AC di `pm-agent/tasks/phase6p-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-18 | PM | P0 | done | - | ADR-008 accepted; backlog + handoff BE-33/FE-30/TRY-13/QA-30 diterbitkan |
| BE-33 | Backend | P0 | done | PM-18 | Migrasi `023`, endpoint hapus relasi, `POST /participants/{id}/prospek` untuk draft, `GET /prospektus`, filter `?prospek=`, OpenAPI |
| FE-30 | Frontend | P0 | done | BE-33 (kontrak) | Picker siswa, detail baris, trash icon, halaman/menu Prospektus, label `Kelola Siswa`; bundle `index-CIWSCIZ4.js` |
| TRY-13 | Tryout | P1 | done | BE-33 (kontrak) | Tanpa perubahan kode; login Umum & Siswa lolos |
| QA-30 | QA | P0 | done | BE-33, FE-30, TRY-13 | PR-01..PR-08 lolos; regresi 150/150; `phase6p-report.md` |
| REL-18 | PM | P0 | done | QA-30 | **GO** 2026-11-24; health/aset produksi terverifikasi |

## Fase 6q — Kelola Peserta dari Daftar Tryout — 2026-11-24

Permintaan pemilik: hapus helper text `Data siswa tidak ditampilkan sampai dipilih melalui A. Peserta Didik.` dari Buat Tryout; popup `Kelola Peserta` pada Daftar Tryout juga menampilkan daftar peserta dan dua tombol `A. Peserta Didik` / `B. Peserta Umum` dengan alur yang sama seperti form Buat Tryout; perbarui laporan sistem sebelum commit/push. Keputusan lengkap di `pm-agent/decisions/ADR-009-kelola-peserta-tryout.md`; requirement dan AC di `pm-agent/tasks/phase6q-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-19 | PM | P0 | done | - | ADR-009 accepted; backlog + handoff BE-34/FE-31/QA-31 diterbitkan |
| BE-34 | Backend | P0 | done | ADR-009 | `POST /tryouts/{id}/participants` idempoten; OpenAPI/backend README; health 8082 `200` |
| FE-31 | Frontend | P0 | done | BE-34 (kontrak) | Helper text hilang; popup Kelola Peserta A/B; target `draft`/`manage`; bundle `index-D0au7v9d.js` |
| QA-31 | QA | P0 | done | BE-34, FE-31 | QP-01..QP-05 lolos; regresi 155/155; laporan & gate `REL-19 GO` |
| DOC-06Q | PM/Docs | P1 | done | FE-31, QA-31 | `laporan-sistem/index.html` diperbarui ke Fase 6q, 155/155, REL-19 |
| REL-19 | PM | P0 | done | QA-31, DOC-06Q | **GO** 2026-11-24; deploy & verifikasi produksi selesai; commit `a143409` |

## Fase 6r — Perubahan Flow Tryout: Siswa/Prospektus & Kredensial — 2026-11-24

Permintaan pemilik: (1) pilihan `B. Peserta Umum` di halaman Buat Tryout menyimpan ke tabel `prospektus` dengan struktur sama seperti `siswa`; (2) popup/detail siswa atau peserta menampilkan password/PIN; (3) baris Prospektus diklik menampilkan detail dan tombol `Daftarkan sebagai Siswa`, lalu data disimpan ke `siswa` dan prospektus ditandai `bergabung`. Pemilik mengonfirmasi refactor penuh, kredensial peserta plaintext, dan Umum tetap bisa login. Keputusan lengkap di `pm-agent/decisions/ADR-010-siswa-prospektus-kredensial.md`; requirement dan AC di `pm-agent/tasks/phase6r-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-20 | PM | P0 | done | - | ADR-010 accepted; backlog + handoff BE-35/FE-32/TRY-14/QA-32 diterbitkan |
| BE-35 | Backend | P0 | done | PM-20 | Migrasi `024`, rename `siswa`, tabel `prospektus`, view kompatibilitas, trigger FK, endpoint detail & daftar; OpenAPI/DB doc; health 200 |
| FE-32 | Frontend | P0 | done | BE-35 (kontrak) | Detail peserta di Buat Tryout & Kelola Siswa, halaman Prospektus interaktif, tombol `Daftarkan sebagai Siswa`; bundle `index-B10Efnkg.js` |
| TRY-14 | Tryout | P1 | done | BE-35 (kontrak) | Tanpa perubahan kode; login Umum & Siswa tetap lolos lewat view/kredensial baru |
| QA-32 | QA | P0 | done | BE-35, FE-32, TRY-14 | PS-01..PS-07 lolos; regresi 162/162; bug 500 detail diperbaiki; laporan & gate `REL-20 GO` |
| DOC-06R | PM/Docs | P1 | done | FE-32, QA-32 | Status board, laporan sistem, backend README, DB README, QA/PM docs diselaraskan |
| REL-20 | PM | P0 | done | QA-32, DOC-06R | **GO** 2026-11-24; backend direstart, bundle CMS terdeploy, commit & push ke `origin/main` |

## Fase 6s — Tryout-Scoped Login & Pemisahan Peserta — 2026-11-24

Permintaan pemilik: (1) peserta/siswa yang tidak terdaftar di sebuah tryout tidak boleh login ke halaman tryout; tryout perlu penanda unik berupa path `/{slug}` dan URL bisa dicopy dari Manajemen Tryout; (2) Kelola Siswa tidak boleh menampilkan peserta tryout dan harus dipisahkan dari pendaftaran manual; (3) pendaftaran dari tryout hanya disimpan di `prospektus`, tombol eksplisit di halaman Prospektus yang boleh menyalin ke `siswa`; data konversi REL-20 di-rollback. Analisis dan keputusan ada di `pm-agent/decisions/ADR-011-tryout-scoped-login-dan-pemisahan-siswa.md`; requirement, breakdown, dan keputusan D1–D6 ada di `pm-agent/tasks/phase6s-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-21 | PM | P0 | done | - | ADR-011 accepted; backlog & keputusan D1–D6 dicatat; handoff BE-36/FE-33/TRY-15/PRES-03/QA-33 diterbitkan |
| BE-36 | Backend | P0 | done | ADR-011 | Migrasi `025`, slug tryout, binding session/JWT, `GET /siswa`, `GET /tryouts/{id}/participants`; hapus tryout membersihkan sesi terikat |
| FE-33 | Frontend | P0 | done | BE-36 (kontrak) | Field `URL Tryout` + tombol Salin, Kelola Siswa murni `siswa`, picker peserta tryout terpisah, Prospektus eksplisit; bundle `index-CwovVZBt.js` |
| TRY-15 | Tryout | P0 | done | BE-36 (kontrak) | Baca path `/{slug}`, kirim `tryout_slug`, blok login tanpa marker; aset `styles.css?v=12`/`app.js?v=13` |
| PRES-03 | Presentation | P0 | done | BE-36 (kontrak) | Pakai `tryout_session_id` dari JWT, bukan sesi aktif global; submission/soal mengikuti binding |
| QA-33 | QA | P0 | done | BE-36, FE-33, TRY-15, PRES-03 | QS-01…QS-07 lolos; regresi 169/169, 0 P0/P1; `phase6s-report.md` |
| DOC-06S | PM/Docs | P1 | done | FE-33, QA-33 | OpenAPI, README backend/DB, ADR-011, backlog, status board, laporan sistem, gate `REL-21 GO` diselaraskan |
| REL-21 | PM | P0 | done | QA-33, DOC-06S | **GO** 2026-11-24; health/aset produksi terverifikasi; commit & push ke `origin/main` |

## Penutup Fase 6 — 2026-11-24

Fase 6 dinyatakan selesai. Seluruh sub-fase 6i–6s telah final dan seluruh gate `REL-01…REL-21` berstatus **GO**; `REL-15` difinalisasi memakai bukti regresi penuh 169/169 yang sama dengan `REL-21`. Catatan `REL-15 partial` di ADR dan laporan gate lama dipertahankan sebagai catatan historis pada saat gate tersebut diterbitkan.

| Aspek | Status akhir |
|---|---|
| Regresi | 169/169 lolos, 0 gagal, 0 P0/P1 |
| Gate | `REL-01…REL-21` **GO**, tidak ada gate partial |
| Deploy | Migrasi `025` terpasang; CMS `index-CwovVZBt.js`/`index-D_wAgUtB.css`; tryout `styles.css?v=12`/`app.js?v=13`; health API, presentation, CMS, tryout 200 |
| Dokumen | ADR-001…ADR-011, backlog Fase 6/6j/6n/6o/6p/6r/6s, QA report & release gate, status board, dan laporan sistem tersinkron |
| VCS | Implementasi Fase 6s di commit `45b8daa`; penutup Fase 6 dicatat di commit `d3a7918` |

## True-False Multi-Pernyataan — 2026-11-24

Permintaan pemilik: tipe `true_false` existing dapat memuat beberapa pernyataan Benar/Salah per soal; soal benar hanya bila semua pernyataan benar; admin melihat hasil per butir; maksimal 5 pernyataan. Analisis dan keputusan ada di `pm-agent/decisions/ADR-012-true-false-multi-pernyataan.md`; requirement, breakdown, dan AC ada di `pm-agent/tasks/true-false-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-22 | PM | P0 | done | - | ADR-012 accepted; backlog + handoff TF-01 diterbitkan |
| BE-37 | Backend | P0 | done | ADR-012 | Migrasi `026`, owner `bank_soal_user`, validasi `statements`, get/update questions, answer-key guard, laporan `statement_details`, OpenAPI/DB doc |
| PRES-04 | Presentation | P0 | done | BE-37 | `gradeStatements`, payload peserta tanpa kunci, detail submission per butir |
| FE-34 | Frontend | P0 | done | BE-37 (kontrak) | Repeater pernyataan di Buat Soal & Detail/Edit Soal |
| TRY-16 | Tryout | P0 | done | BE-37, PRES-04 | Radio Benar/Salah per pernyataan, submit `answers`, aset `styles.css?v=13`/`app.js?v=14` |
| QA-34 | QA | P0 | done | BE-37, FE-34, TRY-16, PRES-04 | TF-01…TF-05 lolos; regresi 174/174, 0 P0/P1; `true-false-report.md` |
| DOC-06TF | PM/Docs | P1 | done | QA-34 | ADR-012, backlog, handoff, status board, laporan sistem, release gate |
| REL-22 | PM | P0 | done | QA-34, DOC-06TF | **GO** 2026-11-24; migrasi/health/aset terverifikasi; commit & push ke `origin/main` |

## Mode CBT Lengkap — 2026-11-24

Permintaan pemilik: tryout dapat dijalankan sebagai ujian berbasis komputer lengkap dengan timer, submit akhir, autosave, navigasi ragu-ragu, acak soal/opsi yang diatur admin, pengawasan pelanggaran, dan laporan admin. Skor dihitung server dan tidak dikirim ke peserta. Sesi non-CBT tetap memakai alur lama. Analisis dan keputusan ada di `pm-agent/decisions/ADR-013-mode-cbt.md`; requirement, breakdown, dan AC ada di `pm-agent/tasks/cbt-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-23 | PM | P0 | done | - | ADR-013 accepted; backlog + handoff CBT-01 diterbitkan |
| PM-24 | PM | P0 | done | PM-23 | Bimbel flow: Kelola Program Belajar & Kelola Siswa tab Create/Data; Enrolment dibuang; Kelola Siswa wiring pilihan pembayaran; auto-billing upfront/bulanan/tenor; billing tagihan paid+unpaid filter status+nama + counts; H-7 created_at; Rupiah tanpa cents; pushed CMS-Hanyadi |
| BE-38 | Backend | P0 | done | ADR-013 | Migrasi `027`, `cbt_*`, `PATCH /tryouts/{id}/cbt`, laporan `attempts`/`violations`, OpenAPI/DB doc |
| PRES-05 | Presentation | P0 | done | BE-38 | Endpoint attempt CBT, seed/shuffle, deadline, autosave, finalize transaksional, violation auto-submit |
| FE-35 | Frontend | P0 | done | BE-38 (kontrak) | Form CBT, dialog Atur CBT, kolom Mode, tabel attempt/violation; bundle `index-B81gEIYV.js` |
| TRY-17 | Tryout | P0 | done | BE-38, PRES-05 | Timer, autosave, flag, submit akhir, guards, fallback legacy; aset `styles.css?v=14`/`app.js?v=15` |
| QA-35 | QA | P0 | done | BE-38, FE-35, TRY-17, PRES-05 | CBT-01…CBT-05 lolos; regresi 179/179, 0 P0/P1; `cbt-report.md` |
| DOC-06CBT | PM/Docs | P1 | done | QA-35 | ADR-013, backlog, handoff, status board, laporan sistem, release gate |
| REL-23 | PM | P0 | done | QA-35, DOC-06CBT | **GO** 2026-11-24; health/aset terverifikasi; commit & push ke `origin/main` |

## Purge Data & RBAC CRUD — 2026-11-24

Permintaan pemilik: hapus data soal, lembar soal, tryout, siswa, dan peserta beserta file upload; pertahankan admin dan RBAC; tampilkan semua opsi CRUD di Kelola Role dengan permission lama tetap diterima. Keputusan ada di `pm-agent/decisions/ADR-014-opsi-crud-rbac.md`; bukti ada di `qa-agent/reports/rbac-crud-report.md` dan `rbac-crud-release-gate.md`.

| Item | Owner | Status | Catatan |
|---|---|---|---|
| ADR-014 | PM | done | accepted; Fase 7 tetap dibatalkan |
| DATA-PURGE | Ops/Backend | done | backup DB + upload, `DELETE` transaksional, upload dikosongkan, admin/RBAC/master utuh |
| RBAC-CRUD | Backend/Frontend | done | migrasi `028`, 46 permission, 76 mapping, hidden `readiness.` dihapus, grup label ditambah |
| QA-RBAC-CRUD | QA | done | regresi 179/179, A-12 46 kode, build `index-Bba7nOMD.js`, health 200 |
| REL-24 | PM | GO | 2026-11-24; perubahan di-commit dan di-push ke `origin/main` |

Gate `REL-01…REL-23` tetap GO dan tidak dibuka ulang.

## Revisi Tampilan Prospektus & Label — 2026-11-24

Permintaan pemilik: sejajarkan pencarian dan info jumlah data di Prospektus, serta hapus nomor di depan label form seperti `1. Nama Lembar Soal`. Keputusan ada di `pm-agent/decisions/ADR-015-revisi-tampilan-prospektus-label.md`.

| Item | Owner | Status | Catatan |
|---|---|---|---|
| ADR-015 | PM | done | accepted; tidak ada perubahan skema/API/RBAC |
| UI-PROSPEKTUS | Frontend | done | input pencarian dan badge `visible.length` satu baris; judul kartu dan tombol muat ulang dihapus |
| UI-LABEL | Frontend | done | prefiks nomor dihapus dari label Lembar Soal dan Program Belajar |
| QA-UI | QA | done | regresi 179/179, build `index-BouF6F0x.js`, health 200, fixture dibersihkan |
| REL-25 | PM | GO | 2026-11-24; perubahan di-commit dan di-push ke `origin/main` |

## Fase 6t — Tryout Multi-Mapel & Alur Peserta — 2026-11-24

Permintaan pemilik: (1) 1 tryout boleh berisi beberapa mapel dengan syarat tidak redundant (mis. 1 MTKA + 1 IPAS, bukan 2 MTKA), (2) flow pemilihan lembar soal disesuaikan, (3) setiap pelanggaran memunculkan notifikasi, (4) submit jawaban cukup sekali global, dan (5) picker siswa saat buat tryout tidak menampilkan data. Batasan: jumlah pelanggaran tidak diubah. Keputusan ada di `pm-agent/decisions/ADR-016-tryout-multi-mapel-dan-alur-peserta.md`; requirement, keputusan, dan AC ada di `pm-agent/tasks/phase6t-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-24 | PM | P0 | done | - | ADR-016 accepted; backlog + 7 handoff diterbitkan |
| BE-39 | Backend | P0 | done | ADR-016 | Migrasi `029`, junction `tryout_session_mapels`, `mapel_codes[]`, validasi sheet-mapel; rekonsiliasi mapel soal di `routes.js` ikut junction |
| FE-36 | Frontend | P0 | done | BE-39 (kontrak) | Form multi-mapel, sheet picker per mapel, picker siswa tanpa filter `jenis`, kolom daftar mapel; build sukses |
| TRY-18 | Tryout | P0 | done | BE-39, PRES-06 | Toast violation, submit per soal dihapus, submit global, aset `app.js?v=18` |
| PRES-06 | Presentation | P0 | done | BE-39 | `POST /attempts/submit-all`, payload `type/count/max` pada violation, tanpa skor ke peserta |
| QA-36 | QA | P0 | done | BE-39, FE-36, TRY-18, PRES-06 | Q6T-01…06 + `T-09`/`CBT-06`: 21/21 lolos; fixture dibersihkan |
| DOC-07 | PM/Docs | P1 | done | QA-36 | `docs/architecture.md`, `db/README.md`, `backend-agent/README.md`, OpenAPI tersinkron |
| REL-26 | PM | P0 | GO | 2026-11-24; gate Fase 6t ditutup setelah QA 21/21, smoke bundle ter-serve, commit & push |

Gate `REL-01…REL-25` tetap GO dan tidak dibuka ulang; `REL-26` kini GO. Backup pre-migrasi: `/tmp/opencode/bank_soal_db-pre029-2026-11-24.dump`. Sesi 271 tetap `cbt_max_violations=3`; regresi 21/21 dan baseline DB (`1|1|2|10|3`) terverifikasi. Bundle CMS `index-BrifSTIr.js` dan tryout `app.js?v=18` ter-serve; indentasi OpenAPI lama ikut diperbaiki. Seluruh perubahan Fase 6t telah di-commit dan di-push ke `origin/main`.

## Fase 6u — Tryout Bersesi, Laporan, dan Lanjutan Sesi — 2026-11-24

Permintaan pemilik: sebelas perubahan dalam tiga alur — (1) manajemen tryout: induk berisi banyak sesi, satu sesi satu mapel, picker prospektus + pencarian, status `selesai` setelah batas akhir, hapus opsi `jadikan sesi aktif` dan kolom `Lembar`, durasi CBT per sesi, dan penghapusan kolom `Submission` dari daftar; (2) laporan: satu baris `Nama|Sekolah|Mapel|Jumlah Soal|Benar|Salah|Nilai`, ekspor Excel, dan log pelanggaran tersembunyi sampai `Lihat detail`; (3) tryout user: soal per sesi dan lanjut/login ulang sampai batas akhir induk. Keputusan ada di `pm-agent/decisions/ADR-017-tryout-bersesi-dan-laporan.md`; requirement, keputusan, dan AC ada di `pm-agent/tasks/phase6u-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-25 | PM | P0 | done | - | ADR-017 accepted; backlog + 7 handoff diterbitkan |
| BE-40 | Backend | P0 | done | ADR-017 | Migrasi `030`, induk `tryout_events`, one-mapel per sesi, status turunan, search prospektus, ekspor XLSX, gate `ends_at`; `backend-agent/src/routes.js` `/tryout/questions` kini menghormati `session_id` |
| FE-37 | Frontend | P0 | done | BE-40 (kontrak) | Form induk/sesi, picker prospektus + search, hapus opsi aktif/kolom `Lembar`/`Submission` tanpa pengganti, status, durasi per sesi, laporan 7 kolom, tombol Excel, toggle log; build lolos |
| TRY-19 | Tryout | P0 | done | BE-40, PRES-07 | Tab sesi, lanjut/keluar, login ulang, aset `app.js?v=19` |
| PRES-07 | Presentation | P0 | done | BE-40 | `/presentation/sessions`, soal/attempt per `session_id`, deadline `min(sesi, induk)`, submit-all tanpa skor |
| QA-37 | QA | P0 | done | BE-40, FE-37, TRY-19, PRES-07 | `phase6u.mjs` Q6U-01…Q6U-11; `phase6t.mjs` Q6T-01/03/06 diperbarui; regresi 32/32; bug gate `ends_at` diperbaiki |
| DOC-08 | PM/Docs | P1 | done | QA-37 | Arsitektur, `db/README.md`, README backend, OpenAPI: `YAML OK 3.0.3 56`; `git diff --check` OK |
| REL-27 | PM | P0 | GO | QA-37, DOC-08 | Gate GO; backup pre-`030` ada; migrasi `030` dijalankan; services sehat; rollback ke `REL-26`; commit `b9f377a` di-commit dan di-push ke `origin/main` |

Gate `REL-01…REL-26` tetap GO dan tidak dibuka ulang; `REL-27` **GO**. Fase 6u selesai dan seluruh perubahannya telah **di-commit dan di-push** ke `origin/main` di commit `b9f377a` — `Finalisasi Fase 6u — tryout bersesi dan tutup REL-27` — sesuai permintaan user. Empat pertanyaan terbuka di ADR-017 (tombol `Aktifkan`, penguncian attempt saat `ends_at`, prospektus `bergabung=true`, cakupan ekspor) tetap tercatat sebagai catatan historis; verifikasi final mengikuti bukti QA-37.

| Aspek | Status akhir Fase 6u |
|---|---|
| QA | Regresi final `32 tests, 32 pass, 0 fail` untuk `cbt.mjs`, `tryout.mjs`, `phase6t.mjs`, `phase6u.mjs`; Q6U-01…Q6U-11 dibuat, Q6T-01/03/06 diperbarui. Bug Q6U-11 gate `ends_at` diperbaiki di `backend-agent/src/authRoutes.js` (login `401`, "Batas akhir tryout sudah terlampaui") dan `presentation-service/src/auth.js` (`410`, "Batas akhir tryout telah terlampaui") |
| DB & deploy | Backup `/tmp/opencode/bank_soal_db-pre030-2026-11-24.dump` ada (187958 bytes); migrasi `030` sudah dijalankan; services sehat. Baseline final `1|1|1|2|10|1|3` = 1 event, 1 sesi id 271, 1 junction, 2 peserta, 10 submissions, 1 attempt, `cbt_max_violations=3` |
| Dokumen | `docs/architecture.md`, `db/README.md`, `backend-agent/README.md`, OpenAPI diperbarui; `YAML OK 3.0.3 56`; `git diff --check` OK |
| Gate | `REL-01…REL-27` tetap berlaku dan tidak dibuka ulang; Fase 7 tetap dibatalkan |
| VCS | Di-commit dan di-push ke `origin/main` di `b9f377a` — `Finalisasi Fase 6u — tryout bersesi dan tutup REL-27` |

## Fase 6v — Filter dan Format Laporan Tryout — 2026-11-24

Permintaan pemilik: (1) hapus section **Buat Sesi Tryout** dan **Sesi Tersedia** dari halaman laporan; (2) buat filter berisi sesi tryout, dengan pencarian teks bila data banyak dan tombol **Cari/Filter**; (3) tambahkan filter **nama tryout** saat unduh laporan; (4) samakan format laporan dengan contoh file XLSX pemilik di `/home/ubuntu/Copy of HASIL TRYOUT TKA TKAD SD NEW PRIMAGAMA di SMPN 1 YK-21 NOV 2026.xlsx`. Format tersebut memakai 3 baris judul, header dua level, grup `B|S|NILAI` per mapel, `TOTAL`, `RATA-RATA`, `RANKING`, dan catatan kaki statistik. Keputusan ada di `pm-agent/decisions/ADR-018-filter-dan-format-laporan-tryout.md`; requirement, keputusan, dan AC ada di `pm-agent/tasks/phase6v-backlog.md`. Melanjutkan Fase 6u / `REL-27`; `REL-01…REL-27` tidak dibuka ulang; Fase 7 tetap dibatalkan.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-26 | PM | P0 | done | - | ADR-018 accepted; backlog + 5 handoff diterbitkan; format XLSX contoh sudah diekstrak |
| BE-41 | Backend | P0 | done | PM-26 | `search`/`tryout_name`, escape wildcard `% _ \`, `limit=201` ditolak, legacy `POST /tryout-sessions` dengan `event_id` valid tetap 201; AC R2–R4; ADR-018 |
| FE-38 | Frontend | P0 | done | BE-41 (kontrak) | Hapus 2 section, filter sesi + search + `Cari/Filter` terpisah, filter nama tryout saat unduh; layar 7 kolom dipertahankan; AC R1–R4; ADR-018 |
| QA-38 | QA | P0 | done | BE-41, FE-38 | Final `36 tests, 36 pass, 0 fail` (`cbt.mjs`, `tryout.mjs`, `phase6t.mjs`, `phase6u.mjs`, `phase6v.mjs`); Q6V-01…Q6V-04 lolos + regresi `REL-24…REL-27`; fixture dibersihkan; AC R1–R4; ADR-018 |
| DOC-09 | Dokumentasi | P1 | done | BE-41, FE-38 | README backend/OpenAPI/arsitektur diperbarui; `YAML OK 3.0.3 56`, `git diff --check` OK; AC R2, R3; ADR-018 |
| REL-28 | Release | P0 | done / GO | QA-38, DOC-09 | Services active, `/health` 200, build frontend sukses, backup pre-6v `/tmp/opencode/bank_soal_db-pre6v-2026-11-24.dump` (332248 bytes), rollback ke `REL-27`, tanpa migrasi DB; AC R1–R4; ADR-018 |

Fase 6v final 2026-11-24 dengan `REL-28` **GO**. QA final `36 tests, 36 pass, 0 fail`; Q6V-01…Q6V-04 lolos termasuk legacy `POST /tryout-sessions` dengan `event_id` valid → 201, wildcard `%`, `_`, `\` di-escape, `limit=201` ditolak, `Cari/Filter` terpisah dari pencarian, AND filter positif `session_id=376&tryout_name=TKA` hanya grup `IPAS`, struktur XLSX sesuai ADR-018, tanpa kunci jawaban. DOC: `YAML OK 3.0.3 56`, `git diff --check` OK. Smoke: `bank-soal-api.service` dan `bank-soal-presentation.service` active, `/health` 200, build frontend sukses, backup pre-6v `/tmp/opencode/bank_soal_db-pre6v-2026-11-24.dump` (332248 bytes), rollback ke `REL-27`, tanpa migrasi DB. Baseline DB final `2|3|3|6|40|5|3` = 2 events, 3 sessions (271,375,376), 3 junction, 6 relasi peserta, 40 submissions, 5 attempts, `cbt_max_violations=3`; fixture pemilik event48/sesi375,376/peserta495,496/attempts76..79 dipertahankan. Review tambahan memperbaiki P1 legacy `event_id` dan P2 docs batch 500/nullable + DISTINCT/title. Risiko diterima: peserta yang tidak terdaftar di semua sesi mendapat nilai 0 untuk mapel lain (perilaku nilai kosong), dan klien legacy wajib mengirim `event_id`/`eventId` yang valid. `REL-01…REL-27` tidak dibuka ulang; Fase 7 tetap dibatalkan. Seluruh perubahan telah di-commit dan di-push ke `origin/main` di commit `425ce3d` — `Finalisasi Fase 6v — filter dan format laporan tryout` — sesuai permintaan user.

## Fase 6w — Laporan Tryout, Jenjang Pendidikan, dan Kredensial Peserta — 2026-11-24

Permintaan pemilik: sepuluh perubahan dalam tiga kelompok — (1) laporan tryout: hapus teks `New Primagama Yogyakarta` dan tanggal `Yogyakarta, Selasa, 24 November 2026` dari file unduhan, pencarian hanya tryout memakai dropdown `select2` yang bisa diketik (pemilik mengoreksi tulisan `search2`), tombol unduh memunculkan popup pemilih tryout tanpa sesi, dan `WAKTU` berupa datetime Asia/Jakarta dari `submitted` terakhir; (2) kelola mapel: section Jenjang Pendidikan (`kode`, `nama`, `deskripsi`) dengan seed `SD`/`SMP`/`SMA` dan kode sesuai nama, serta label menu/halaman menjadi `Kelola Mapel & Jenjang`; (3) kelola siswa dan prospektus: kolom `jenjang` dan `username`, username `[kode jenjang][4 digit dari (hari ke dalam tahun - 1) * 24 + jam][4 digit WA orang tua]` (revisi dari skema awal), password/PIN default nomor WA digit murni, username dipakai login tryout di `tryout.hanyadi.web.id`, dan jenjang dipakai untuk filter/pengelompokan. Tujuh pertanyaan awal dan empat pertanyaan lanjutan sudah dijawab pemilik 2026-11-24 (dropdown React setara select2 tanpa dependency, login `username` untuk Siswa/Umum dengan fallback `email`/`nama`, filter jenjang di semua tempat, format `YYYY-MM-DD HH:mm:ss`, jam/hari username dari waktu generate Asia/Jakarta); tidak ada pertanyaan terbuka tersisa untuk Fase 6w. Requirement R1–R12, AC, dan breakdown ada di `pm-agent/tasks/phase6w-backlog.md`. **Fase 6w final 2026-11-24 dengan `REL-29` GO**; migrasi `031` terpasang, regresi penuh 194/194, dan perubahan belum di-commit. Melanjutkan Fase 6v / `REL-28`; `REL-01…REL-28` tidak dibuka ulang; Fase 7 tetap dibatalkan.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-27 | PM | P1 | done | - | 10 poin + 2 requirement turunan dicatat; ADR-019, backlog, status board, README tersinkron dengan implementasi |
| BE-42 | Backend | P0 | done | PM-27, ADR-019 | Migrasi `031` terpasang; XLSX tanpa identitas/tanggal, `WAKTU` datetime Jakarta dari `submitted_at` terakhir, pencarian/unduh tryout-only, jenjang + seed `SD`/`SMP`/`SMA`, `jenjang_id`/`username`, username revisi, PIN/WA 8–15 digit, login `username` dengan fallback, filter jenjang |
| FE-39 | Frontend | P0 | done | BE-42 (kontrak) | Dropdown React setara select2 + popup unduh tryout-only, section jenjang, label `Kelola Mapel & Jenjang`, kolom/filter jenjang & username, generator password/PIN dari WA; bundle `index-wgOfGZ4O.js`; perbaikan lanjutan `withQuery` null-safe, label `&`, dan Combobox bisa dibuka ulang |
| TRY-20 | Tryout | P1 | done | BE-42 (kontrak) | Form login `tryout-agent` pakai `username` untuk Siswa/Umum; aset `app.js?v=19` terverifikasi |
| QA-39 | QA | P0 | done | BE-42, FE-39, TRY-20 | `Q6W-01…Q6W-05` lolos; regresi penuh 194/194, 0 fail; XLSX, seed, migrasi, username, kredensial WA, login tryout, filter jenjang; fixture dibersihkan |
| DOC-10 | Dokumentasi | P1 | done | BE-42, FE-39 | OpenAPI, README backend/DB, arsitektur, kontrak login tryout, ADR/backlog/status board tersinkron |
| REL-29 | Release | P0 | done / GO | QA-39, DOC-10 | Backup pre-`031` `/tmp/opencode/bank_soal_db-pre6wx-2026-11-24.dump`, services sehat, build sukses, `git diff --check` OK, rollback ke `REL-28`, gate GO |

Catatan PM 2026-11-24: Fase 6w final dengan `REL-29` **GO**. Migrasi `031` sudah dijalankan, regresi penuh 194/194 lolos, dan seluruh perubahan masih di working tree (belum di-commit). `REL-01…REL-28` tidak dibuka ulang; Fase 7 tetap dibatalkan.

## Fase 6x — Edit Tryout dan Unduh Soal PDF — 2026-11-24

Pemilik menanyakan mengapa tryout tidak bisa diedit di halaman Buat/Daftar Tryout, lalu meminta tombol `Unduh Soal` (PDF soal saja) dan `Unduh Soal + Kunci` (PDF soal beserta kunci). Pemeriksaan kode: tidak ada tombol `Ubah` di `TryoutManagement.jsx:1119-1129`, tidak ada endpoint update selain `PATCH /tryouts/:id/cbt` di `tryoutRoutes.js:435`; status tryout merupakan field turunan dari jadwal (`030_tryout_events_and_sessions.sql:78-91`) dan bukan penghalang. Jadi akar masalahnya adalah fitur edit memang belum dibuat, bukan blokiran status. Lima pertanyaan awal sudah dijawab pemilik 2026-11-24: edit hanya nama/jadwal (lembar soal yang dipakai hanya ditampilkan), `slug`/URL tidak diubah, permission RBAC baru untuk soal + kunci dengan cakupan satu jadwal dipisah per sesi (3 sesi → 3 file PDF), PDF dibangkitkan backend dengan field wajib nama/kode lembar soal, mapel, dan keterangan, serta tombol unduh per baris Daftar Tryout. Tiga sisa konfirmasi lalu diselesaikan: `Ubah` tersedia di semua status karena tryout dapat diperpanjang, kode `tryout_questions.key_export` disetujui, dan PM memilih satu ZIP per klik berisi PDF per sesi untuk kedua varian. Keputusan ada di `pm-agent/decisions/ADR-020-edit-tryout-dan-ekspor-soal-pdf.md`; requirement R1–R9, AC, dan breakdown ada di `pm-agent/tasks/phase6x-backlog.md`. **Fase 6x final 2026-11-24 dengan `REL-30` GO**; migrasi `032` terpasang, regresi penuh 194/194, dan perubahan belum di-commit. Melanjutkan Fase 6w / `REL-29` yang juga GO; `REL-01…REL-29` tidak dibuka ulang; Fase 7 tetap dibatalkan.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-28 | PM | P1 | done | - | Akar masalah edit dan seluruh jawaban/keputusan dicatat; ADR-020, backlog Fase 6x, status board, README tersinkron dengan implementasi |
| BE-43 | Backend | P0 | done | PM-28, ADR-020 | `PATCH /tryouts/:id` hanya nama/jadwal tanpa mengubah `slug`; migrasi `032` `tryout_questions.key_export`; `GET /tryouts/:id/questions.zip` dan `/questions-with-keys.zip` menghasilkan satu ZIP berisi PDF per sesi dari `backend-agent/src/tryoutExport.js` |
| FE-40 | Frontend | P0 | done | BE-43 (kontrak) | Tombol `Ubah` + form hanya nama/jadwal dengan lembar soal read-only; tombol `Unduh Soal` dan `Unduh Soal + Kunci` per baris; api client unduhan satu ZIP per aksi |
| TRY-21 | Tryout | P1 | done | BE-43 (kontrak) | Verifikasi login/submit peserta lewat regresi penuh; JWT lama tetap valid |
| QA-40 | QA | P0 | done | BE-43, FE-40, TRY-21 | `Q6X-01…Q6X-04` lolos; regresi penuh 194/194, 0 fail; edit semua status, ZIP per sesi, permission kunci, tanpa kebocoran kunci; fixture dibersihkan |
| DOC-11 | Dokumentasi | P1 | done | BE-43, FE-40 | OpenAPI, README backend/DB, arsitektur, alur ekspor ZIP per sesi, ADR/backlog/status board tersinkron |
| REL-30 | Release | P0 | done / GO | QA-40, DOC-11 | Backup sama seperti `REL-29` (`/tmp/opencode/bank_soal_db-pre6wx-2026-11-24.dump`), services sehat, build sukses, `git diff --check` OK, rollback ke `REL-29`, gate GO |

Catatan PM 2026-11-24: Fase 6x final dengan `REL-30` **GO**. `Ubah` tersedia di semua status, permission `tryout_questions.key_export` tidak otomatis melekat ke role lama, dan ekspor satu ZIP per klik berisi PDF per sesi untuk `Unduh Soal` maupun `Unduh Soal + Kunci`. Seluruh perubahan masih di working tree (belum di-commit); `REL-01…REL-29` tidak dibuka ulang; Fase 7 tetap dibatalkan.

## Fase 6y — Flow Tryout, Grouping, dan URL Sesi — 2026-11-25

Pemilik meminta perubahan halaman Buat/Daftar Tryout: tryout hanya sebagai grouping seperti kondisi existing, URL test yang dibagikan terhubung dengan sesinya (bukan tryout), fungsi tryout tetap tampak di laporan seperti sekarang, buat tryout minimal 1 sesi, dan membuat sesi wajib memilih lembar soal. PM diminta mencatat dan membuat breakdown task serta menanyakan hal yang belum jelas. Keputusan accepted ada di `pm-agent/decisions/ADR-021-flow-tryout-grouping-dan-url-sesi.md`; requirement R1–R9, AC, dan breakdown ada di `pm-agent/tasks/phase6y-backlog.md`.

Pemeriksaan awal 2026-11-25: frontend sudah memvalidasi minimal satu sesi dan satu lembar soal per sesi (`TryoutManagement.jsx:565-590`), tetapi URL share masih memakai event slug (`TryoutManagement.jsx:43-44`, `:623`, `:1283`); backend `normalizeSessionDefinitions()` masih menerima `question_ids` sebagai alternatif `sheet_ids` (`tryoutRoutes.js:157-234`); `loadEvent()` sudah mengembalikan `session_slug` (`tryoutRoutes.js:266-340`). Q1–Q5 sudah dijawab pemilik 2026-11-25: URL sesi membuka hanya sesi target, URL event lama ditolak dengan jelas, tiap sesi minimal 1 sheet dan `question_ids` ditolak, jadwal/CBT/peserta tetap tryout-level, serta laporan tetap seperti sekarang. Implementasi BE-44/FE-41/TRY-22/DOC-12/QA-41 sudah selesai; regresi penuh 199/199 lolos dengan 0 fail dan `REL-31` **GO** 2026-11-25. Gate `REL-31` memakai rollback ke `REL-30`; `REL-01…REL-30` tidak dibuka ulang dan Fase 7 tetap dibatalkan. Fase 6y di-commit sebagai `38af84a` (`Finalisasi Fase 6y — grouping tryout, URL sesi, dan tutup REL-31`) dan sudah ter-push ke `origin/main`. Sesi Fase 6y dinyatakan tutup; pekerjaan lanjutan masuk Fase 6z / `REL-32`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-29 | PM | P1 | done | - | ADR-021 accepted; backlog Fase 6y, status board, dan README tersinkron dengan jawaban Q1–Q5 |
| BE-44 | Backend | P0 | done | PM-29, Q1–Q5 | Validasi minimal sesi/sheet, kontrak `question_ids`/legacy, resolver slug URL, OpenAPI |
| FE-41 | Frontend | P0 | done | BE-44 (kontrak) | URL share berbasis session slug dan sinkronisasi tampilan multi-sesi |
| TRY-22 | Tryout | P0 | done | BE-44 (kontrak) | Slug sesi → `tryout_session_id`, JWT scope hanya sesi target tanpa tab lain, dan URL lama ditolak jelas |
| QA-41 | QA | P0 | done | BE-44, FE-41, TRY-22 | `Q6Y-01…Q6Y-05` lolos; regresi penuh 199/199 pass, 0 fail |
| DOC-12 | Dokumentasi | P1 | done | BE-44, FE-41 | OpenAPI, README backend/DB, alur grouping vs sesi, sinkron ADR/backlog |
| REL-31 | Release | P0 | done | QA-41, DOC-12 | **GO** 2026-11-25; backup `/tmp/opencode/bank_soal_db-pre031-2026-11-25.dump`, health `200`, rollback ke `REL-30` |

Catatan PM 2026-11-25: Implementasi Fase 6y selesai untuk BE-44/FE-41/TRY-22/DOC-12. Grouping tryout tetap, URL canonical per sesi dan hanya sesi target, URL lama ditolak jelas, backend disamakan dengan validasi frontend dengan penolakan `question_ids`, jadwal/CBT/peserta tetap tryout-level, dan format laporan tidak diubah. `node --check`, `git diff --check`, build frontend, health backend/presentation, dan marker implementasi lolos; QA fungsional penuh 199/199 pass, 0 fail, `Q6Y-01…Q6Y-05` lolos, backup pre-release tersedia, dan gate `REL-31` **GO**.

## Fase 6z — Daftar Soal, Impor Terbatas, & Peserta Umum — 2026-11-25

Pemilik meminta sesi Fase 6y ditutup dan membuka sesi baru untuk Daftar Soal: (1) setiap baris soal menampilkan angka pemakaian di lembar soal, (2) import soal hanya CSV dan XLSX, (3) ada tautan download template CSV/XLSX yang lengkap dan valid, (4) metode import payload dihapus, (5) username dan PIN/password pada semua data siswa/peserta didekatkan dan bisa disalin sekaligus, serta (6) menu dan nama halaman `Peserta Tryout` diubah menjadi `Peserta Umum`. PM diminta mencatat, membuat breakdown task, dan mengajukan klarifikasi. Keputusan accepted ada di `pm-agent/decisions/ADR-022-daftar-soal-impor-csv-xlsx-dan-peserta-umum.md`; requirement R1–R8, AC, dan breakdown ada di `pm-agent/tasks/phase6z-backlog.md`.

Klarifikasi pemilik 2026-11-25: angka pemakaian = berapa kali soal digunakan di lembar soal aktif (lembar arsip/dihapus tidak dihitung); pembatasan CSV/XLSX dan penolakan payload berlaku di UI **dan** API; template disediakan untuk CSV **dan** XLSX; kredensial ditampilkan berpasangan dengan satu tombol copy di semua tampilan siswa/peserta (user CMS dikecualikan); perubahan nama mencakup label, judul, rute, marker QA, dan dokumentasi dengan alias lama tetap redirect.

Pemeriksaan awal 2026-11-25: `frontend-agent/src/pages/Dashboard.jsx:366-370` menampilkan lembar soal per baris tetapi belum ada angka pemakaian; `backend-agent/src/questionSheetRoutes.js:176-190` sudah melampirkan `sheets` ke soal namun belum mengekspos hitungan pemakaian; `frontend-agent/src/pages/QuestionInput.jsx:25-35,121-130,244-263` masih punya mode `File`/`Payload` dan `accept .json,.csv,.txt`; `backend-agent/src/routes.js:502-557` menerima file, `content`, atau `questions[]`; `backend-agent/src/importer.js:81-101` mendukung JSON/CSV/TXT dan belum XLSX; `backend-agent/src/participantRoutes.js:37-47` sudah mengembalikan plaintext kredensial hanya pada detail; `frontend-agent/src/App.jsx:50` memakai label `Peserta Tryout` pada `#/tryouts/prospektus`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-30 | PM | P1 | done | - | ADR-022 accepted; backlog Fase 6z, status board, dan README tersinkron dengan klarifikasi pemilik |
| BE-45 | Backend | P0 | done | PM-30 | Hitungan pemakaian soal aktif, parser/validator XLSX, tolak JSON/TXT/payload, kontrak kredensial terautorisasi, OpenAPI |
| FE-42 | Frontend | P0 | done | BE-45 (kontrak) | Kolom pemakaian, UI import CSV/XLSX + template, copy kredensial berpasangan, rename menu/judul/rute |
| QA-42 | QA | P0 | done | BE-45, FE-42 | Skenario `Q6Z-01…Q6Z-07` lolos; regresi penuh 206/206 pass, 0 fail |
| DOC-13 | Dokumentasi | P1 | done | BE-45, FE-42 | Template file, OpenAPI, README backend/DB, laporan sistem, ADR/backlog/status board tersinkron |
| REL-32 | Release | P0 | done / GO | QA-42, DOC-13 | Backup `/tmp/opencode/bank_soal_db-pre032-2026-11-25.dump`, health OK, rollback ke `REL-31` |

Catatan PM 2026-11-25: Sesi Fase 6y sudah ditutup pada commit `38af84a`. Fase 6z selesai dengan BE-45/FE-42/QA-42/DOC-13 done; regresi penuh 206/206 pass, 0 fail, `Q6Z-01…Q6Z-07` lolos, build frontend sukses menghasilkan `index-C_etU5Vw.js`, health backend/presentation OK, dan backup pre-`REL-32` tersedia. Gate `REL-32` **GO** dengan rollback ke `REL-31`; `REL-01…REL-31` tidak dibuka ulang dan Fase 7 tetap dibatalkan. Tidak ada perubahan format laporan tryout pada fase ini. Revisi lanjutan memindahkan `Kelola Peserta` dari popup ke halaman `#/tryouts/{id}/peserta` bergaya Peserta Umum dengan tabel gabungan dan form inline A/B. Perubahan masih berada di working tree dan belum di-commit.

## Fase 6aa — Jenjang Pendidikan di Soal, Lembar, Tryout, & Program Belajar — 2026-11-25

Pemilik meminta jenjang pendidikan menjadi atribut utama: input jenjang di Buat Soal dan skema/template import; filter jenjang di Daftar Soal dan Buat Soal; flow Lembar Soal nama → jenjang → mapel → kode `LS-[mapel]-[jenjang]-[mmyy]` → waktu → keterangan → picker soal; Daftar Lembar Soal menampilkan jenjang; flow Buat Tryout nama → jenjang → slug auto → jadwal → existing; Daftar Tryout mengganti kolom `Soal` dengan `Jenjang`; Program Belajar menambah pilihan jenjang. Keputusan accepted ada di `pm-agent/decisions/ADR-023-jenjang-pendidikan-soal-lembar-tryout-program.md`; requirement R1–R8, AC, dan breakdown ada di `pm-agent/tasks/phase6aa-backlog.md`.

Pemeriksaan awal 2026-11-25: seed `SD`/`SMP`/`SMA` dan `GET /api/v1/jenjangs` sudah ada dari migrasi `031`; soal/lembar/tryout/program belum memiliki `jenjang_id`; generator kode lembar masih `LS-${mapel}-${mmyy}` di `backend-agent/src/questionSheetRoutes.js:24-29`; slug tryout sudah auto di backend; Daftar Tryout masih menampilkan `question_count`; template CSV/XLSX belum punya kolom `jenjang`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-31 | PM | P1 | done | - | ADR-023 accepted; backlog Fase 6aa, status board, README, dan 5 handoff diterbitkan |
| BE-46 | Backend | P0 | done | PM-31 | Migrasi `034` terpasang, API soal/filter/import, lembar + kode baru, tryout, program belajar, OpenAPI |
| FE-43 | Frontend | P0 | done | BE-46 (kontrak) | Form/filter soal, flow Lembar Soal & Tryout, tabel tryout, Program Belajar; build `index-H1JcLzJU.js` |
| TRY-23 | Tryout | P1 | done | BE-46, FE-43 | Verifikasi non-regresi login, URL sesi, submit, dan laporan |
| QA-43 | QA | P0 | done | BE-46, FE-43, TRY-23 | Update marker, skenario `Q6AA-01…Q6AA-08`, regresi penuh 216/216, dan cleanup fixture |
| DOC-14 | Dokumentasi | P1 | done | BE-46, FE-43 | Template CSV/XLSX, OpenAPI, README backend/DB, laporan sistem, sinkronisasi dokumen |
| REL-33 | Release | P0 | done / GO | QA-43, DOC-14 | Backup `/tmp/opencode/bank_soal_db-pre034-2026-11-25.dump`, deploy, smoke test 216/216, rollback `REL-32`, gate GO |

Catatan PM 2026-11-25: Handoff development memakai file `tasks/handoff-BE46.md`, `handoff-FE43.md`, `handoff-TRY23.md`, `handoff-QA43.md`, dan `handoff-DOC14.md`; handoff `REL-33` tidak dibuat terpisah dan hasil gate dicatat di sini. Backfill data lama memakai `SD`. Kode lembar lama tidak dipertahankan sebagai alias. Migrasi `034` terpasang setelah backup pra-rilis; regresi penuh 216/216 lolos, 0 fail, build frontend sukses `index-H1JcLzJU.js`, health API OK, dan gate `REL-33` **GO**. Gate `REL-01…REL-32` tidak dibuka ulang; Fase 7 tetap dibatalkan. Perubahan masih berada di working tree dan belum di-commit.

## Fase 6ab — Research Agent, Need Review & OpenRouter — 2026-11-30

Pemilik meminta agent riset n8n yang mencari referensi, membuat draft soal, dan menunggu approval manual sebelum soal masuk bank publik. Implementasi mencakup endpoint `research-submissions`, halaman `Need Review`, config query + soft limit, workflow n8n aktif, dan penyesuaian tampilan label token dari OpenAI ke LLM/OpenRouter. Fase 7 tetap dibatalkan; gate `REL-01…REL-33` tidak dibuka ulang.

Klarifikasi pemilik 2026-11-30: OpenAI tidak dipakai lagi karena kuota habis; provider diganti OpenRouter yang OpenAI-compatible tanpa mengubah endpoint workflow. Draft hasil riset wajib berstatus `need_review` dan hanya dipublish setelah editor menyetujui. Multi-mapel per putaran dan ekstraksi gambar asli 50% belum menjadi requirement yang dikerjakan pada fase ini.

Pemeriksaan awal 2026-11-30: OpenAI API mengembalikan `429 credit_balance_exhausted`; Gemini direct tertahan `User location is not supported`. `ResearchQueryConfig.jsx:200` masih berlabel `Maks. output token OpenAI`. LLM menghasilkan `difficulty: "sedang"` sementara `backend-agent/src/validate.js:8` hanya menerima `easy|medium|hard`, sehingga POST draft menghasilkan 400. Status board berhenti di Fase 6aa; laporan sistem masih 34 slide dengan badge `27 slide` dan narasi n8n `0 workflow`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-32 | PM | P1 | done | - | Ruang lingkup Fase 6ab, keputusan provider, dan sinkronisasi laporan sistem/status board |
| BE-47 | Backend | P0 | done | PM-32 | Migrasi `035`–`037`, endpoint submit/review/config/usage, RBAC `research_agent`, soft limit, OpenAPI |
| FE-44 | Frontend | P0 | done | BE-47 (kontrak) | `#/questions/need-review`, `#/research-query-config`, label token LLM (OpenRouter), bundle `index-Bkn_rHRe.js` |
| N8N-01 | n8n/Ops | P0 | done | BE-47, FE-44 | Workflow `researchAgentNeedReview`, Tavily + OpenRouter, model `recursive/flint-v1.0:free`, normalisasi difficulty, token cap 3000 |
| QA-44 | QA | P0 | done | BE-47, FE-44, N8N-01 | `R-01…R-05` + `QC-01…QC-07` 29/29 lolos; regresi penuh 211/228 dengan 17 deviasi lama |
| DOC-15 | Dokumentasi | P1 | done | BE-47, FE-44, QA-44 | Laporan sistem 35 slide dan status board diselaraskan; OpenAPI/README mengikuti commit implementasi |
| REL-34 | Release | P0 | open | QA-44, DOC-15 | Menunggu penutupan 17 deviasi regresi lama; rollback memakai dump pra-`035`/`036`/`037` |

Catatan PM 2026-11-30: Implementasi ter-push pada commit `cf67392`, `9831c83`, dan `c4bc8d0`. Workflow aktif berhasil dijalankan manual: 1 search Tavily, 2 soal tersimpan, 2 draft `need_review` (#25/#26), ledger runs 8/searches 2/questions 2. Secret tetap di `/etc/n8n.env` mode `600` dan tidak ditampilkan di laporan. Regresi penuh 211/228 dengan 17 deviasi yang sudah ada sebelum Fase 6ab; tidak ada P0/P1 baru pada scope riset. Karena deviasi lama belum ditutup, `REL-34` dinyatakan **open**, bukan GO; `REL-01…REL-33` tetap GO dan Fase 7 tetap dibatalkan. Handoff terpisah tidak dibuat; hasil gate dan keputusan dicatat di board ini.

## Fase 6ac — Flow Manajemen Soal, Tab, Need Review & Notifikasi — 2026-11-30

Pemilik meminta delapan perubahan: (1) tambah tipe Benar/Salah satu jawaban tanpa mengganti tipe multi existing, (2) tab Buat Soal/Daftar Soal, (3) sub-tab soal belum/sudah dipakai, (4) input manual masuk `need_review` sebelum jadi daftar soal, (5) tab Buat/Daftar Lembar Soal, (6) filter nama/jenjang/mapel pada Daftar Lembar Soal, (7) pemilih jumlah data per halaman pada semua halaman berpagination, dan (8) notifikasi pop-up di CMS serta tryout. Keputusan accepted ada di `pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`; requirement R1–R9, AC, dan breakdown ada di `pm-agent/tasks/phase6ac-backlog.md`.

Klarifikasi PM 2026-11-30: tipe baru diberi kode `true_false_single`; `true_false` tetap multi pernyataan. “Sudah dipakai” berarti `usage_count > 0` dari lembar aktif non-arsip sesuai definisi Fase 6z. Rute lama tetap kompatibel: `#/questions` dan `#/question-sheets` membuka tab Daftar, `#/questions/new` dan `#/question-sheets/new` membuka tab Buat. Preferensi pagination per halaman memakai `localStorage` dengan default 20. Import CSV/XLSX belum dimasukkan ke alur review; hanya input manual yang berubah.

Pemeriksaan awal 2026-11-30: `backend-agent/src/validate.js:6` memakai `true_false` sebagai multi pernyataan dan `ADR-012:23` sebelumnya menolak tipe baru, sehingga ADR-024 mengganti keputusan itu. Blueprint satu jawaban ada di commit `d3a7918`. `App.jsx:173-183` masih merender form dan daftar bertumpuk; `questionSheetRoutes.js:188-213` sudah menghitung `usage_count` tetapi `GET /questions` belum punya filter `usage`. `questions.js:21-25` masih menulis `approved` langsung, sementara `research_submissions` dari migrasi `035` sudah menyediakan `need_review`. `GET /question-sheets` belum punya filter `name`. `PAGE_SIZE=20` di-hardcode di tiga halaman. Tidak ada `alert()` native; yang perlu diganti adalah `window.confirm`, `askConfirmation()`, dan `<Alert>` hasil aksi.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-33 | PM | P1 | done | - | ADR-024, backlog Fase 6ac, status board, README, dan tujuh handoff diterbitkan |
| BE-48 | Backend | P0 | done | PM-33 | Migrasi `038`, validator/importer/OpenAPI, `POST /question-drafts`, filter `usage` dan `name`; dump pra-`038` di `/tmp/opencode/phase6ac-pre-migration.dump` |
| FE-45 | Frontend | P0 | done | BE-48 (kontrak) | Tab soal/lembar, sub-tab usage, filter lembar, pagination per halaman, toast/confirm modal CMS; build `index-BQrbss34.js` |
| TRY-24 | Tryout | P1 | done | BE-48, FE-45 | Modal konfirmasi tryout, cabang `true_false_single`, versi `app.js?v=24`/`styles.css?v=16` |
| N8N-02 | n8n/Ops | P2 | done | BE-48 | Prompt research agent mengenal 6 tipe dan label “Benar/Salah (1 Jawaban)”; source tetap `n8n` |
| QA-45 | QA | P0 | done | BE-48, FE-45, TRY-24, N8N-02 | `Q6AC-01…Q6AC-10` 10/10; regresi penuh 222/238 dengan 16 deviasi lama; marker template/aset disinkronkan |
| DOC-16 | Dokumentasi | P1 | done | BE-48, FE-45, QA-45 | Template CSV/XLSX, OpenAPI, README backend/DB, dan laporan sistem tersinkron |
| REL-35 | Release | P0 | done / GO | QA-45, DOC-16 | Deploy 2026-11-30: migrasi `038`, bundle CMS `index-BQrbss34.js`, aset tryout `app.js?v=24`, workflow n8n `researchAgentNeedReview` versi `7d6fd598` aktif; health API/presentation/n8n `200`; 16 deviasi lama diterima pemilik; rollback ke `REL-34` |

Catatan PM 2026-11-30: Tujuh handoff diterbitkan dan Fase 6ac telah dirilis. Migrasi `038` terpasang dengan backup `/tmp/opencode/phase6ac-pre-migration.dump`; backend, presentation, dan n8n sehat (`200`); workflow `researchAgentNeedReview` sudah dipublish ulang dengan prompt 6 tipe dan label “Benar/Salah (1 Jawaban)”; CMS memakai bundle `index-BQrbss34.js` dan tryout `app.js?v=24`. QA `Q6AC` 10/10 lolos; regresi penuh 222/238 dengan 16 deviasi lama dan 0 P0/P1 baru. Pemilik menerima deviasi tersebut untuk rilis ini, sehingga gate `REL-35` **GO** dengan rollback ke `REL-34`; gate `REL-34` tetap open sampai deviasi lama ditutup, `REL-01…REL-33` tidak dibuka ulang, dan Fase 7 tetap dibatalkan. Perubahan di-commit dan di-push ke `origin/main`.

## Fase 6ad — Detail Pemilih Soal, Unduh PDF Lembar Soal & Perapian PDF — 2026-11-30

Pemilik meminta tiga hal: (1) saat Buat Lembar Soal, pilihan soal menampilkan detail seperti Daftar Soal (`Esai · medium · kunci: ada · sumber: manual · pemakaian: 0 lembar aktif`), (2) tombol download pada setiap baris lembar soal dengan hasil file PDF, dan (3) rapikan padding/margin pada semua PDF hasil download `soal` dan `soal + kunci`. Keputusan ada di `pm-agent/decisions/ADR-025-detail-pemilihan-soal-dan-ekspor-pdf-lembar.md`; requirement R1–R8, AC, dan breakdown ada di `pm-agent/tasks/phase6ad-backlog.md`.

Klarifikasi PM 2026-11-30: format ringkasan mengikuti `Dashboard.jsx:445`, sehingga `sumber` memakai fallback `source_type ?? 'manual'` dan `kunci` memakai `has_answer_key`. Lineage `n8n` yang akurat dan kunci dari `question_statements` tidak masuk Fase 6ad. Tombol unduh lembar soal menghasilkan satu PDF soal tanpa kunci; kunci tetap berada pada ekspor tryout yang dilindungi `tryout_questions.key_export`. Tidak ada perubahan ke tryout, n8n, skema DB, RBAC, atau alur `need_review`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-34 | PM | P1 | done | - | ADR-025, backlog Fase 6ad, status board, README, dan lima handoff diterbitkan |
| BE-49 | Backend | P0 | done | PM-34 | Enrichment picker `usage_count`/`sheets`, endpoint `GET /question-sheets/:id/questions.pdf`, normalisasi layout PDF, OpenAPI |
| FE-46 | Frontend | P0 | done | BE-49 (kontrak) | Ringkasan detail di pemilih soal dan tombol **Unduh PDF** per baris lembar via `blobRequest()` |
| QA-46 | QA | P0 | done | BE-49, FE-46 | `Q6AD-01…Q6AD-08` 8/8 lolos; regresi penuh 230/246 dengan 16 deviasi lama dan 0 P0/P1 baru |
| DOC-17 | Dokumentasi | P1 | done | BE-49, QA-46 | OpenAPI, README backend, laporan sistem, status board, dan README PM tersinkron |
| REL-36 | Release | P0 | done / GO | QA-46, DOC-17 | Deploy 2026-11-30: build `index-BXmMYhPm.js`, API direstart, health 200, smoke 8/8; rollback ke `REL-35` via revert commit/build |

Catatan PM 2026-11-30: Handoff Fase 6ad diterbitkan ke Backend, Frontend, QA, Dokumentasi, dan Release. Gate `REL-35` tetap GO, `REL-34` tetap open karena 16 deviasi lama, dan `REL-36` masih target. Baseline QA yang harus dipertahankan adalah 222/238 dengan 0 P0/P1 baru. Hasil terkini: `Q6AD-01…Q6AD-08` 8/8 lolos dan regresi penuh 230/246; 16 kegagalan yang tersisa adalah deviasi lama `S-31`, `S-02`, `L-01`, `Q6V-01`, `Q6V-04`, `Q6X-01…Q6X-04`, `Q6Y-01…Q6Y-05`, `Q6Z-02`, `Q6Z-03`, tanpa P0/P1 baru. Tidak ada handoff ke Tryout atau n8n karena tidak ada perubahan pada kedua area tersebut. Gate `REL-36` **GO** 2026-11-30 setelah build produksi, restart backend, smoke test 8/8, health API/presentation/CMS/tryout/n8n `200`, dan aset CMS `index-BXmMYhPm.js` ter-serve; perubahan di-commit dan di-push ke `origin/main`.

## Fase 6ae — Pendaftaran Mandiri Peserta Tryout (Berbayar) — 2026-12-01/02

Pemilik meminta pendaftaran peserta tryout dapat dilakukan mandiri lewat tautan publik: field biaya saat membuat tryout, unggah bukti pembayaran, URL pendaftaran otomatis yang dapat disalin, status pembayaran di tabel peserta, konfirmasi admin, lalu kredensial dapat disalin setelah dikonfirmasi. Keputusan accepted ada di `pm-agent/decisions/ADR-026-pendaftaran-mandiri-tryout-berbayar.md`; requirement R1–R10, AC, dan breakdown ada di `pm-agent/tasks/phase6ae-backlog.md`.

Revisi pemilik 2026-12-02: (a) akun peserta dibuat saat admin konfirmasi, bukan saat submit; (b) tambah tombol **Tolak**; (c) setiap pendaftaran mendapat username/password baru saat konfirmasi; (d) form pendaftaran publik disatukan tanpa pilihan Peserta Didik/Umum; (e) halaman **Kelola Mapel & Jenjang** diubah menjadi **Pengaturan Umum** dan ditambah section rekening (nama bank, nama rekening, nomor rekening) yang tampil di halaman pendaftaran tryout berbayar.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-35 | PM | P1 | done | - | ADR-026, backlog 6ae, status board, README |
| BE-50 | Backend | P0 | done | PM-35 | Migrasi `039`/`040`; endpoint publik info/daftar/status + upload bukti; `fee_amount` create/patch; registrations list/confirm/reject; settings rekening; OpenAPI |
| FE-47 | Frontend | P0 | done | BE-50 | Field biaya, salin URL pendaftaran, tabel pendaftaran mandiri + konfirmasi/tolak/copy kredensial; halaman Pengaturan Umum + form rekening |
| TRY-25 | Tryout | P0 | done | BE-50 | Halaman `/daftar/{slug}`, form unified, upload bukti, token status, tampil kredensial setelah confirmed, info rekening |
| QA-47 | QA | P0 | done | BE-50, FE-47, TRY-25 | `Q6AE-01…Q6AE-10` 10/10; regresi penuh 241/257 dengan 16 deviasi lama dan 0 P0/P1 baru; bug password siswa dan query peserta diperbaiki; fixture dibersihkan |
| DOC-18 | Dokumentasi | P1 | done | BE-50, FE-47 | Status board dan laporan sistem diselaraskan; OpenAPI/README menyusul di commit berikutnya |
| REL-37 | Release | P0 | done / GO | QA-47, DOC-18 | Migrasi `039`/`040` terpasang, API direstart, build CMS `index-CRy-WOMf.js`, aset tryout `app.js?v=28`/`styles.css?v=19`; QA 10/10 dan regresi 241/257; gate **GO**, rollback ke `REL-36` |

Catatan PM 2026-12-02: Migrasi `039` (`fee_amount`, `tryout_registrations`, marker `sumber_pendaftaran='mandiri'`) dan `040` (`app_settings` rekening) sudah terpasang di staging. Submit publik hanya membuat registrasi `pending`; konfirmasi admin membuat akun baru (`siswa`/`prospektus`), melampirkan ke semua sesi, dan idempotent; tolak hanya mengubah status. Bug `FOR UPDATE` pada outer join sudah diperbaiki dengan `FOR UPDATE OF r`. Form publik kini unified: Nama, Sekolah, Email (opsional), Kelas (opsional), Nomor WA, bukti bayar bila `fee_amount > 0`. Halaman `#/mapels` berganti label menjadi **Pengaturan Umum** dan menyimpan rekening di `app_settings` key `bank_account`; endpoint publik pendaftaran mengembalikan `bank_account`. Smoke staging lulus (create tryout berbayar, daftar pending, konfirmasi + kredensial, cek token, login sesi, reject), akun/fixture uji dibersihkan, dan data rekening uji direset kosong. Perubahan belum di-commit saat catatan ini ditulis.

Catatan PM 2026-12-03: `QA-47` selesai. Sepuluh skenario `Q6AE-01…Q6AE-10` lolos 10/10; regresi penuh **241/257** dengan 16 deviasi lama (`S-31`, `S-02`, `L-01`, `Q6V-01`, `Q6V-04`, `Q6X-01…Q6X-04`, `Q6Y-01…Q6Y-05`, `Q6Z-02`, `Q6Z-03`) dan **0 P0/P1 baru**. Dua bug 6ae diperbaiki: konfirmasi pendaftaran `siswa` yang sebelumnya gagal karena password kosong, dan query daftar peserta yang gagal saat registrasi ada karena `SELECT DISTINCT` + ekspresi `ORDER BY` tidak ada di select list. Marker regresi lama disinkronkan ke UI 6ae, fixture `QA6AE-*` dibersihkan, dan rekening uji direset. Gate `REL-37` **GO** dengan rollback ke `REL-36`; `REL-01…REL-36` tidak dibuka ulang dan Fase 7 tetap dibatalkan. Laporan ada di `qa-agent/reports/phase6ae-report.md` dan `phase6ae-release-gate.md`.

## Perbaikan Research Agent — 2026-12-02

Gejala: workflow `researchAgentNeedReview` tidak menghasilkan draft baru sejak 2026-12-01; eksekusi `#10`/`#11` berakhir dengan `LLM tidak mengembalikan soal` dan tidak ada POST ke CMS.

Akar masalah: model `recursive/flint-v1.0:free` memakai mandatory reasoning. Token reasoning ikut dihitung ke `max_tokens`, sehingga cap 4000 (config sempat 3000) habis sebelum `content` JSON dihasilkan (`finish_reason=length`, `content=null`). Tes langsung: cap 4000 gagal; cap 6000/8000 menghasilkan 2 soal valid. Batas free OpenRouter berbasis jumlah request (20/menit, 50/hari), bukan token; harga model 0 untuk prompt/completion.

Perbaikan: migrasi `041` mengganti CHECK `research_query_config_max_tokens_check` menjadi 300–12000; config aktif diset 12000; backend, UI, dan workflow memakai batas 12000; workflow menambahkan `reasoning: {exclude:true}`, error eksplisit bila content kosong, trigger manual, dan timeout LLM 900000 ms; unit n8n memakai `N8N_RUNNERS_TASK_TIMEOUT=900`. Backup DB: `/tmp/opencode/bank_soal_db-pre041-20261202-140043.dump`; backup workflow/env: `/tmp/opencode/n8n-fix-backup/`.

Verifikasi: run manual 2026-12-02 14:07–14:10 WIB sukses dalam 148 detik; 2 draft baru `#56/#57` berstatus `need_review`, ledger Desember menjadi runs 4/searches 1/questions 2. Perubahan belum di-commit saat catatan ini ditulis.

## Fase 6af — Bimbel Billing/Payroll + Branding Settings — 2026-12-04

Pemilik meminta dua scope: (1) **Major** fitur bimbingan belajar di CMS dengan pengajar, siswa, paket/program sesuai jenjang, jadwal, ruang kelas sesuai jadwal, tagihan bulanan siswa, dan fee/gaji pengajar; (2) **Minor** satu section Pengaturan Umum untuk admin upload logo + isi nama CMS dan logo + isi nama halaman Tryout. Flow, kondisi existing, AC, pertanyaan terbuka, dan breakdown ada di `pm-agent/tasks/phase6af-backlog.md`.

Kondisi existing dicatat: **Kelola Siswa** `#/bimbel/siswa` + tabel `siswa`/`prospektus` sudah ada; **Kelola Program Belajar** `#/bimbel/program-belajar` + tabel `program_belajar` + recurring `program_belajar_schedules` + `jenjang_id` + `biaya` sudah ada; siswa sudah punya `program_belajar_id`. Yang belum ada: tutor/pengajar, ruang kelas, sesi tanggal, enrollment per paket, kehadiran, tagihan bulanan, payout/fee pengajar, Branding. Pengaturan Umum `#/mapels` + `app_settings` + rekening sudah ada. Agen: `backend-agent`, `frontend-agent`, `tryout-agent`, `qa-agent`. Implementasi **tidak dimulai**; tunggu keputusan PM pertanyaan terbuka sebelum BE/FE final.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-36 | PM | P1 | done | - | Kondisi CMS existing dicatat; flow + breakdown; handoff diterbitkan |
| BE-51 | Backend | P0 | done | PM-36 | Migration `042`, API Bimbel, konflik+kapasitas, kehadiran, billing/cicilan, payroll, Branding, RBAC, OpenAPI; tests 250 pass/16 pre-existing fail; no commit; `handoff-BE51.md` |
| FE-48 | Frontend | P0 | done + remediation done | BE-51 done | Bimbel split 6 pages; branding preview-before-save, 2MB, corrupt/no-SVG, 300x300, fallback/reset; CMS runtime metadata; Q6Y marker; 6 separate Bimbel routes; build PASS; no QA-GO; no commit; `handoff-FE48.md` |
| TRY-26 | Tryout | P1 | done + remediation done | BE-51 done | `applyBranding()` all routes + safe raster-only logo + fallback; Q6Y markers/session isolation tryout-side; package build/check PASS; no SVG; no innerHTML; no QA-GO; no commit; `handoff-TRY26.md` |
| QA-48 | QA | P0 | **GO** | BE-51, FE-48, TRY-26 done | QA-48 final verification `ses_dbf6b197dffeT27OcSu0G9i558`; full backend 272/272; phase6af 15/15; Q6Y 5/5; builds PASS; migration 042+043 reversible + data preservation; OpenAPI/RBAC PASS; matrix/cleanup PASS; `qa-agent/reports/phase6af-release-gate.md`; no production deploy |

Handoff diterbitkan ke Backend, Frontend, Tryout, QA. Tidak ada perubahan kode produksi di task PM ini.

Keputusan PM 2026-12-04 dicatat di `phase6af-backlog.md`: `billing_mode=monthly|upfront`; monthly `monthly_amount`+`monthly_due_day`+`billing_start_date`; upfront total `program_belajar.biaya` full/cicilan di awal; tenor konfigurabel; pecah rata + pembulatan tenor terakhir; **tanpa denda; tanpa pro-rata**; fee pengajar `flat_monthly|per_session` default `flat_monthly`, payout bulanan + rekonsiliasi sesi terlaksana; satu siswa biasanya 1 paket aktif + exception multi-paket admin override; satu paket multi-mapel; cek kapasitas ruang; satu pengajar per sesi; RBAC `bimbel_tutor.manage`,`bimbel_room.manage`,`bimbel_schedule.manage`,`bimbel_billing.manage`,`bimbel_payout.manage`; branding PNG/JPG/WebP max server 300x300; CMS name title/login/sidebar/metadata.

## Rencana Bimbel Dua Model — Paket & Satuan — 2026-12-14

Pemilik mengajukan perubahan flow major: Bimbel dibagi menjadi **Model Paket** (Program Belajar; metode tagihan hanya Tenor/Full Upfront) dan **Model Satuan** (biaya per mapel per jenjang, dibayar bulanan, banyak mapel digabung dalam satu billing). Registrasi siswa memilih Paket atau Satuan; perlu halaman pengaturan biaya mapel × jenjang.

Status: **dicatat, belum dikerjakan**. Desain, usulan skema (`mapel_biaya`, `bimbel_satuan_enrollments`, `bimbel_invoice_items`), dampak, concern teknis (kelas/jadwal satuan, payout tutor, constraint multi-enrollment, pro-rata, snapshot harga), dan 7 pertanyaan terbuka ada di `pm-agent/decisions/ADR-027-bimbel-paket-dan-satuan.md`. Varian yang diusulkan pemilik — **satuan = program paket berisi 1 mapel** — dicatat sebagai Varian D; keunggulannya kelas/jadwal/payout tidak perlu diubah, tetapi tetap butuh penggabungan invoice dan keputusan soal jumlah program per kelas. Klarifikasi terbaru — **pemilik bimbel memilih satu metode untuk seluruh sistem** (Tenor/Upfront atau Bulanan per mapel) — dicatat sebagai Varian E: setting `bimbel_billing_model` di `app_settings`, UI menyesuaikan, dan `billing_model` di-snapshot per enrollment agar data lama tetap valid saat mode diganti. Klarifikasi final 2026-12-14 (Varian F): mode bulanan **tetap berbasis paket**; tagihan = jumlah tarif mapel di paket; **1 paket aktif per siswa**; **tarif dan komposisi mapel dikunci saat pendaftaran**; data lama legacy; hak ganti mode ke `admin` (role `owner` read-only ditunda). Rancangan snapshot: `bimbel_enrollments.billing_model` + `monthly_amount`, tabel `bimbel_enrollment_items`, dan `bimbel_invoice_items`. Sisa pertanyaan: diskon/override total tagihan. **Keputusan final 2026-12-14:** diskon terpisah dari `amount` (`total = amount - discount`); diskon default di enrollment + override per invoice; alasan wajib; berlaku untuk bulanan/tenor/upfront. Desain **accepted**; implementasi menunggu aba-aba mulai.

Catatan: iterasi sebelumnya (`045_bimbel_enrollment_payment_type.sql` dan perubahan `bimbelRoutes.js`, `PesertaManagement.jsx`, `ProgramBelajarManagement.jsx`) sudah di-commit di `89c6ba2`.

**Implementasi selesai — 2026-12-14 (commit `fb8557f`).** Migration `046_bimbel_billing_model.sql` sudah diterapkan ke `bank_soal_db` (backup pra-migrasi di `/tmp/opencode/pre046.dump`). Yang terpasang: setting global `bimbel_billing_model` + permission `bimbel_billing_model.manage`; halaman & API `Biaya Mapel` (matriks tarif mapel × jenjang); snapshot enrollment (`billing_model`, `monthly_amount`, `bimbel_enrollment_items`); tagihan bulanan dihitung dari snapshot saat registrasi dan oleh scheduler H-7; diskon default enrollment + override per invoice dengan alasan wajib dan alasan tersimpan; kolom Diskon/Total di Keuangan, form diskon, dan XLSX; `student-billing` memakai nominal setelah diskon; OpenAPI diperbarui (parity PASS). Verifikasi: build backend & frontend PASS; `phase6af.mjs` 15/15; `participants.mjs` 9/9; uji isolasi snapshot (harga mapel naik tidak mengubah siswa lama, scheduler memakai snapshot) PASS; uji diskon → partial → paid PASS. `bimbel_invoice_items` belum diisi (detail komposisi invoice masih opsional/tertunda).

## RBAC CRUD Granular — 2026-12-14

Atas permintaan pemilik, seluruh CRUD dashboard kini diguard granular per operasi (keputusan & matriks lengkap di `pm-agent/decisions/ADR-028-rbac-crud-granular.md`). Inventarisasi awal: 140 route backend semuanya sudah berpermission (kecuali auth/publik by design), tetapi hanya 22 kode dipakai guard dan 34 kode CRUD yang sudah ter-seed tidak pernah ditegakkan; area Bimbel belum punya kode per operasi.

Yang terpasang (migrasi `048_rbac_crud_granular.sql`, sudah diterapkan; total 80 permission, `admin` 79 — `tryout_questions.key_export` sengaja tetap tidak dianugerahkan): kode baru CRUD lengkap `bimbel_tutor`, `bimbel_room`, `bimbel_schedule`, `bimbel_billing`, `bimbel_payout`, plus `bimbel_billing_model.read`, `settings.read/update`, `research_queries.update`. Semua route dialihkan ke pola `authorizeAny('<resource>.<op>', '<resource>.manage')` (GET→read, POST→create, PUT/PATCH→update, DELETE→delete; soal juga menerima `questions.write`) — resource lama (mapels/jenjang/mapel-biaya, participants/siswa/prospektus, program_belajar, question_sheets, questions+import, tryouts/sesi/peserta/registrasi, roles, users, settings/branding) dan Bimbel (tutor, ruang, enrollment/sesi/kehadiran, billing+diskon+pembayaran+generate+laporan, payout+generate+bayar+status+rekonsiliasi). Frontend: menu digerbang `.read` (`users.create` untuk Buat User), `can()` mengenali payung lama, tombol soal memakai `questions.create/update/delete`. Dokumentasi diperbarui: OpenAPI (`info.x-rbac-matrix`), README backend (§ Hak Akses), slide baru di Laporan Sistem (39 slide), ADR-028, dan catatan ini. Verifikasi: build backend & frontend PASS; `auth-rbac.mjs` 16/16 (daftar permission diperbarui), `phase6af.mjs` 15/15 (tes mengatur mode billing ke `paket` di `before()` dan memulihkannya — suite ini sebelumnya rapuh terhadap mode global `bulanan`), `phase6ae.mjs` 11/11, `tryout-report.mjs` 6/6.

**Tindak lanjut — menu dokumentasi khusus admin (migrasi `049`):** menu *Download Dok API* dan *Download Panduan Dashboard* pada section Dokumentasi di sidebar kini digerbang permission baru `docs.read` (hanya dianugerahkan ke `admin`; total permission 81, admin 80). Kedua PDF tidak lagi disajikan sebagai file statis publik: generator menempatkannya di `backend-agent/openapi/` dan backend menyajikannya lewat `GET /api/v1/docs/{file}` di belakang `authorize('docs.read')` (401 belum login, 403 tanpa permission; terverifikasi di tes A-18 — suite auth-RBAC kini 17/17). Salinan lama di CDN (Cloudflare, max-age 4 jam) kedaluwarsa alami; origin sudah tidak menyajikan PDF publik.

## Flow Penjadwalan Sesi — 2026-12-14 (ADR-029)

Atas keluhan pemilik bahwa flow Sesi & Jadwal membingungkan (dua konsep "sesi" tercampur: template mingguan di Program Belajar vs sesi aktual yang dibuat manual satu-satu tanpa memakai template), seluruh usulan perbaikan dikerjakan sekaligus: (1) `POST /bimbel/sessions/generate` membuat sesi aktual dari template untuk rentang tanggal — siswa default dari enrollment aktif (distinct), idempotent (`skipped_existing`), konflik per tanggal dilaporkan (`skipped_conflicts`); (2) form manual Sesi & Jadwal kini memakai template (jam/ruang terisi otomatis, `schedule_id` terkirim dan divalidasi backend) dan mengisi siswa otomatis dari enrollment aktif program terpilih + tutor terakhir sebagai saran; (3) `GET /bimbel/sessions/calendar` + tab Kalender Mingguan di UI (navigasi minggu, klik sesi melompat ke daftar); (4) `POST /bimbel/sessions/:id/duplicate` (default +7 hari) dengan tombol "Salin +7 hari" per sesi. Tanpa migrasi skema (memakai `schedule_id` yang sudah ada). Dokumentasi: OpenAPI +3 path (parity PASS), Panduan Dashboard §4.7 diperbarui, ADR-029. Verifikasi: build backend & frontend PASS; `phase6af.mjs` 16/16 termasuk tes baru QA6AF-16 (generate 3 kemunculan + idempotent, kalender memuat sesi hasil generate, duplikat ke tanggal kosong). Selama pengembangan ditemukan dan diperbaiki bug nyata: enrollment ganda aktif untuk siswa yang sama membuat insert sesi ganda — query siswa generate kini `DISTINCT`.

## Rancangan Pemisahan Production (bo) & Staging (cms) — 2026-12-15 (ADR-030)

Pemilik berencana menjadikan `bo.hanyadi.web.id` sebagai production dan `cms.hanyadi.web.id` sebagai dev/staging, dengan kondisi saat ini masih satu database. **Baru rancangan (ADR-030), belum ada perubahan infra yang dieksekusi.** Keputusan: satu cluster PostgreSQL dengan dua database — production tetap `bank_soal_db` (tanpa migrasi data), staging memakai `bank_soal_db_staging` baru; backend staging `:8085` (service kloningan, env terpisah); satu bundle frontend dipakai keduanya karena API-nya relatif; cookie sesi dipisahkan lewat prefix env baru (`AUTH_COOKIE_PREFIX`) agar tidak saling menimpa. Titik kritis yang tercatat di runbook ADR-030: workflow n8n research agent menembak URL hardcode `cms.…` sehingga harus dialihkan ke `bo` **sebelum** vhost `cms` dipointing ke staging; salinan database staging wajib di-scrub (`password_plain`/`pin_plain` peserta dan token sesi production tidak boleh terbawa, folder upload tidak disalin); service presentation/CBT tetap production-only pada tahap ini; skema dua-schema dalam satu database dan server terpisah sejak awal ditolak/ditunda dengan alasan di ADR. Langkah berikut menunggu aba-aba eksekusi dari pemilik (termasuk penambahan record DNS `bo` di Cloudflare oleh pemilik).

**Eksekusi sebagian 2026-12-15 — hostname production pindah ke `bo`, pemisahan database ditunda:** atas keputusan pemilik, migrasi nama host dilakukan sekarang **tanpa** pemisahan database/staging (rencana dua-database di ADR-030 ditunda sampai tersedia server instance lain). Record DNS `bo.hanyadi.web.id` sudah ditambahkan pemilik di Cloudflare; vhost nginx CMS kini melayani `cms` dan `bo` sekaligus (root dist sama, proxy `/api` sama, `cms` dipertahankan sebagai alias — tidak ada yang putus dan rollback bebas biaya); workflow n8n research agent dialihkan dari `cms.` ke `bo.` (4 URL, import+publish ulang, terverifikasi aktif); cookie sesi tidak berubah (`Domain=.hanyadi.web.id`, pengguna tetap login). Verifikasi: `bo` dan `cms` keduanya 200, `/api/v1/auth/me` di `bo` merespons benar (401 tanpa cookie), n8n sehat dan workflow teraktivasi. Database tetap tunggal (`bank_soal_db`) sampai rencana instance terpisah dijalankan.

**Catatan infrastruktur 2026-12-15**: direktori repo dipindahkan dari `/opt/virtual-office-bank-soal` menjadi **`/opt/bo-bimbel`** (rename). Konfigurasi yang diperbarui: vhost nginx `cms`/`tryout`, unit systemd `bank-soal-api`, `bank-soal-presentation`, `office-agent`, `UPLOAD_DIR`/`REPO_ROOT` pada env lokal, dan konstanta path pada `qa-agent/tests/*.mjs` + skenario. Nama paket npm (`virtual-office-bank-soal-*` pada `package.json`) sengaja tidak diubah — hanya identifier, bukan path. Dokumen historis (laporan gate, handoff lama, deck Laporan Sistem) mempertahankan path lama sebagai catatan waktu itu. Verifikasi pasca-rename: ketiga service active, `nginx -t` OK, API `/health` 200, situs CMS & tryout 200, `phase6p.mjs` 8/8. Pada hari yang sama dilakukan pembersihan aman: cache npm (root/ubuntu/n8n), cache apt, vacuum journal, dan cache Playwright — pemakaian disk turun dari 21 GB (56%) menjadi 15 GB (38%) dari total 40 GB.

## Fase 6ag — Audit Produk, Backlog Prioritas & Quick Wins — 2026-12-22

Pemilik meminta pemeriksaan `bo.hanyadi.web.id` dan `tryout.hanyadi.web.id`, pencatatan temuan menjadi backlog terprioritas, lalu pengerjaan quick wins. Backlog lengkap (P0/P1/P2, owner, effort, AC) ada di `pm-agent/tasks/phase6ag-backlog.md` (AUD-01…AUD-20).

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-37 | PM | P1 | done (dokumen) | - | Backlog Fase 6ag + status board + README PM |
| TRY-27 | Tryout | P0 | done — menunggu QA-49 runtime | PM-37 | Panel navigator nomor soal tampil (sebelumnya `hidden` permanen) dengan legend & chip nomor ≤900px; indikator status simpan CBT; draft lokal non-CBT per username+slug+session di `localStorage` (pulih setelah refresh, dibersihkan setelah submit/logout); zoom gambar soal via klik; aset `styles.css?v=24`/`app.js?v=33`; folder `tryout-agent/` adalah root nginx sehingga langsung live |
| INF-06 | Infra | P1 | done — menunggu QA-49 runtime | PM-37 | Meta description/theme-color/favicon/robots Tryout; HSTS + CSP di vhost Tryout, BO/CMS, dan domain utama (termasuk location yang punya `add_header` sendiri); landing `hanyadi.web.id` kini portal faktual dengan tautan Tryout & Virtual Office menggantikan "SEGERA HADIR"; backup di `/tmp/opencode/nginx-backup-6ag/`; `nginx -t` OK, reload OK, header terverifikasi via `curl -I` di ketiga domain |
| FE-49/FE-50 | Frontend | P1 | backlog ready | Rilis FE berikutnya | Dashboard beranda berbasis role (AUD-08) & template WA kredensial (AUD-10) sengaja tidak dikerjakan pada batch ini: build BO saat ini akan ikut men-deploy perubahan frontend/backend di working tree yang belum ter-commit. Meta/favicon BO sudah ditambahkan ke `frontend-agent/index.html` (source) dan aktif pada build berikutnya |
| QA-49 | QA | P0 | in_progress | TRY-27, INF-06 | Tes statis `phase6ag.mjs` 6/6 lulus; `node --check` Tryout lulus; marker `phase6ae.mjs` tersinkron ke `v=24`/`v=33`. Sisa: smoke runtime login peserta (membutuhkan fixture `QA_ADMIN_PASSWORD` + tryout aktif) untuk menyatakan `REL-38` GO |
| DOC-19 | Dokumentasi | P1 | done (dokumen) | PM-37 | Backlog, status board ini, dan README PM tersinkron |
| REL-38 | Release | P0 | backlog | QA-49 GO | Tanpa migrasi DB. Rollback: Tryout kembalikan 3 file + versi aset lama; nginx kembalikan backup `sites-available`; landing kembalikan `root-index.html.bak`. `REL-34` tetap open; `REL-01…REL-37` tidak dibuka ulang; Fase 7 tetap dibatalkan |

Catatan PM 2026-12-22: tidak ada perubahan skema/API/backend pada batch ini dan file working tree lain yang belum ter-commit tidak disentuh. Commit/push menunggu instruksi pemilik terpisah sesuai pola fase sebelumnya.

## Fase 6ah — Rilis Hasil Peserta, Penilaian Esai & Template WA — 2026-12-22

Pemilik meminta Fase 2 audit Fase 6ag dilanjutkan dahulu; payment gateway (AUD-07) **diskip — belum ada rencana integrasi**. Batch inti yang dikerjakan: AUD-02 rilis hasil per sesi, AUD-03 penilaian manual esai/jawaban singkat, AUD-10 bagian template WA. Keputusan di `ADR-031`; requirement, AC, dan breakdown ada di `pm-agent/tasks/phase6ah-backlog.md`. Sisa Fase 2 (portal orang tua/tutor AUD-16, analitik butir soal AUD-05, editor matematika AUD-04, WA API AUD-10 lanjutan, kehadiran siswa AUD-06) tetap backlog batch berikutnya.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-38 | PM | P1 | done | - | ADR-031, backlog 6ah, AUD-07 ditandai batal di 6ag, status board & README |
| BE-52 | Backend | P0 | done | PM-38 | Migrasi `052` terpasang setelah backup `/tmp/opencode/bank_soal_db-pre052-20261222.dump`; create/PATCH result visibility; refresh peserta pasca-akhir khusus sesi rilis hasil |
| BE-54 | Backend | P0 | done | BE-52 | `GET /tryout-gradings` + `PUT /tryout-gradings/:id` (`tryout_grading.manage`, seed khusus admin); laporan/XLSX/progres tidak menghitung `pending` sebagai salah |
| PRES-08 | Presentation | P0 | done | BE-52 | Esai `pending` di CBT finalize/submit-all/submit per soal (submit ulang me-reset penilaian manual); `GET /presentation/result` tergerbang level `admin`/`score`/`score_explanation` + `result_release_at` |
| FE-49 | Frontend | P0 | done | BE-52, BE-54 | Field Hasil untuk Peserta pada form sesi, dialog Atur Hasil, halaman Penilaian Esai + menu `tryout_grading.manage`; build `index-T88xFG5D.js` |
| FE-50 | Frontend | P1 | done | FE-49 | `CredentialCopy` prop `url` → template WA siap tempel, terhubung di halaman Kelola Peserta tryout |
| TRY-28 | Tryout | P0 | done | PRES-08 | Panel Hasil Tryout setelah selesai & saat login ulang; pesan submit netral; aset `styles.css?v=25`/`app.js?v=34` |
| QA-50 | QA | P0 | done (parsial) | BE-54, PRES-08, FE-49, TRY-28 | `phase6ah.mjs` 5/5 termasuk integrasi penuh esai pending → dinilai → hasil peserta (dijalankan dengan akun admin QA sementara lalu dibersihkan); regresi terkait `auth-rbac` + `multiple-answer` + `phase6ag` lulus setelah A-12 disinkronkan ke permission baru; suite yang menggeser jadwal tryout aktif (`tryout`/`cbt` via `activeTryoutContext`) **tidak** dijalankan di DB live |
| DOC-20 | Dokumentasi | P1 | done | QA-50 | OpenAPI (+4 path, YAML valid), `db/schema.sql`, README backend/db, ADR-031, status board |
| REL-39 | Release | P0 | done / GO terbatas | QA-50, DOC-20 | Deploy 2026-12-22: backup DB pre-`052`, migrasi `052`, restart `bank-soal-api` + `bank-soal-presentation`, build FE `index-T88xFG5D.js`, aset tryout v34/v25 live; health 200, endpoint baru 401 tanpa sesi; rollback = revert commit (kolom migrasi `052` aditif dibiarkan) |

Catatan PM 2026-12-22: gate `REL-39` dinyatakan GO terbatas untuk scope Fase 6ah berdasarkan integrasi QA-50 dan regresi terkait di atas; regresi penuh seluruh suite belum dijalankan di database production karena sebagian suite menggeser jadwal tryout aktif. `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan. Perubahan belum di-commit/push; menunggu instruksi pemilik.

## Fase 6ai — Portal Orang Tua (Read-Only) — 2026-12-22/23

Pemilik meminta Fase 6ag–6ah di-commit dahulu (selesai di `9d8dbee`, ter-push via hook repo), kemudian lanjut Fase 2 mulai dari portal orang tua (AUD-16 sebagian). Keputusan di `ADR-032`; backlog di `pm-agent/tasks/phase6ai-backlog.md`. Portal melayani profil, program aktif, tagihan + info rekening, jadwal bimbel + kehadiran siswa, dan ringkasan hasil tryout di `portal.hanyadi.web.id` (DNS oleh pemilik terkonfirmasi resolve per 2026-12-23). Login portal memakai kredensial peserta didik dengan sesi auth sesi-netral; uji integrasi menemukan check constraint `auth_sessions` lama harus dilonggarkan khusus sesi portal — diperbaiki lewat migrasi `053` setelah backup.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-39 | PM | P1 | done | - | ADR-032, backlog 6ai, status board & README |
| BE-55 | Backend | P0 | done | PM-39 | `parentRoutes.js`: login siswa + lockout, refresh/logout khusus portal, `requireParent`, `/me`, `/invoices`, `/schedules`, `/results`; migrasi `053` constraint sesi portal |
| FE-51 | Frontend | P0 | done | BE-55 | `parent-agent/` statis (login, profil, tagihan, jadwal, hasil; refresh-sekali; escape teks) |
| INF-07 | Infra | P0 | done | FE-51 | Vhost `portal.hanyadi.web.id` + HSTS/CSP, `nginx -t` + reload; DNS Cloudflare oleh pemilik terverifikasi 200 publik |
| QA-51 | QA | P0 | done | BE-55, FE-51, INF-07 | `phase6ai.mjs` 3/3 termasuk integrasi penuh (login portal, JWT tryout tertolak 403, refresh portal, hasil mengikuti visibilitas) dengan admin QA sementara lalu dibersihkan; regresi 6ah/6ag/auth-rbac terkait lulus; migrasi `053` lahir dari temuan QA (500 constraint) lalu lulus ulang |
| DOC-21 | Dokumentasi | P1 | done | QA-51 | OpenAPI 130 path, README backend/db, ADR-032 catatan migrasi, status board & README PM |
| REL-40 | Release | P0 | done / GO | QA-51, DOC-21 | Deploy 2026-12-22/23: backup DB pre-`053`, migrasi `053`, restart `bank-soal-api`, portal live; rollback = nonaktifkan vhost portal + revert commit (constraint `053` dapat dibiarkan) |

Catatan PM 2026-12-23: pencatatan kehadiran siswa per sesi ternyata sudah tersedia di BO (menu Sesi & Jadwal, terverifikasi saat portal dibangun) — AUD-06 pada backlog 6ag tinggal diturunkan sebatas rekap agregat bila dibutuhkan. `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan.

## Fase 6aj — Metadata Topik & Analisis Soal — 2026-12-23

Pemilik meminta task pending audit dilanjutkan; setelah klarifikasi login portal (akun siswa saja yang bisa masuk portal — terverifikasi berfungsi, penolakan kemarin karena DNS portal belum terarah dan/atau password yang dimasukkan bukan password akun), batch ini mengerjakan AUD-05. Keputusan di `ADR-033`; backlog di `pm-agent/tasks/phase6aj-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-40 | PM | P1 | done | - | ADR-033, backlog 6aj, status board & README |
| BE-56 | Backend | P0 | done | PM-40 | Migrasi `054` (`questions.topic`) setelah backup `/tmp/opencode/bank_soal_db-pre054-20261223.dump`; validasi create/update, insert/`QUESTION_SELECT`/UPDATE CASE, impor kolom opsional `topik`, template CSV/XLSX berkolom topik |
| BE-57 | Backend | P0 | done | BE-56 | `GET /reports/question-analysis` + `/:id`: akurasi dari yang dinilai, pemakaian lembar aktif, daya beda sederhana, distribusi pengecoh, akurasi pernyataan TF, sesi terakhir |
| FE-52 | Frontend | P0 | done | BE-56 | Input Topik pada form soal manual & edit soal; badge topik di daftar/detail soal |
| FE-53 | Frontend | P0 | done | BE-57 | Halaman Analisis Soal (filter, ringkasan, tabel, dialog detail pengecoh) + menu Manajemen Soal |
| QA-52 | QA | P0 | done | BE-57, FE-53 | `phase6aj.mjs` 4/4 termasuk integrasi (topik tersimpan, analitik 2 percobaan/50%/daya beda 100, pengecoh A=1 B=1) dengan admin QA sementara lalu dibersihkan; regresi 6ah+6ai terkait lulus |
| DOC-22 | Dokumentasi | P1 | done | QA-52 | OpenAPI 132 path, `db/schema.sql`, README backend/db, ADR-033, status board |
| REL-41 | Release | P0 | done / GO | QA-52, DOC-22 | Deploy 2026-12-23: backup DB pre-`054`, migrasi `054`, restart `bank-soal-api`, build FE; rollback = revert commit (kolom `topic` aditif dibiarkan) |

Catatan PM 2026-12-23: login portal orang tua terverifikasi berfungsi untuk satu-satunya akun siswa di DB (sesi uji dibersihkan); peserta umum/prospektus tetap belum didukung di portal v1 per ADR-032 (tidak ada baris prospektus saat ini). `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan.

## Fase 6ak — Keamanan Kredensial Peserta (AUD-11) — 2026-12-23

Pemilik meminta AUD-11 dikerjakan dahulu. Keputusan di `ADR-034`; backlog di `pm-agent/tasks/phase6ak-backlog.md`. Password/PIN awal peserta kini acak (bukan digit WA) di semua jalur pembuatan akun, semua akun berkredensial wajib mengganti password pada login pertama (tryout maupun portal, ditegakkan juga di presentation service dan endpoint portal), salinan plain dihapus setelah peserta mengganti sendiri, dan pendaftaran publik mendapat honeypot + timing trap + Turnstile opsional (aktif bila secret env Cloudflare diisi pemilik; lockout gagal login yang sudah ada tetap berlaku).

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-41 | PM | P1 | done | - | ADR-034, backlog 6ak, status board & README |
| BE-58 | Backend | P0 | done | PM-41 | Migrasi `055` setelah backup `/tmp/opencode/bank_soal_db-pre055-20261223.dump`; generator acak di `identity.js`; semua jalur buat/reset kredensial menyetel `must_change_password=true` |
| BE-59 | Backend | P0 | done | BE-58 | `POST /participant-account/change-password`; payload login/`/auth/me` memuat `must_change_password`; portal menolak data saat flag aktif |
| PRES-10 | Presentation | P0 | done | BE-59 | `beginAttempt`/submit-all/submit per soal menolak `403 PASSWORD_CHANGE_REQUIRED` saat flag aktif |
| BE-60 | Backend | P1 | done | BE-58 | Honeypot + form-timing pada registrasi publik; helper Turnstile + verifikasi pada registrasi, login peserta, login portal bila secret terisi; site key di info registrasi/branding |
| TRY-29 | Tryout | P0 | done | BE-59 | Gerbang Ganti Password sebelum sesi dimuat; widget Turnstile opsional pada login & pendaftaran; aset `styles.css?v=26`/`app.js?v=35` |
| FE-54 | Frontend | P0 | done | BE-60 | Portal: gerbang Ganti Password pada 403 berkode + widget Turnstile opsional; aset v2 |
| FE-55 | Frontend | P2 | done | BE-58 | Teks bantuan password awal di BO diperbarui (acak + wajib ganti) |
| QA-53 | QA | P0 | done | BE-60, TRY-29, FE-54 | `phase6ak.mjs` 4/4 termasuk integrasi (rahasia bukan WA, gerbang tryout+portal, ganti password menghapus plain, honeypot ditolak) dengan admin QA sementara lalu dibersihkan; `participants.mjs` P-09 diperbarui ke perilaku acak+wajib ganti dan lulus; marker aset lama disinkronkan; regresi 6ah/6ai/6aj/auth-rbac/multiple-answer gabungan lulus |
| DOC-23 | Dokumentasi | P1 | done | QA-53 | OpenAPI 133 path, README backend/db, ADR-034, status board |
| REL-42 | Release | P0 | done / GO | QA-53, DOC-23 | Deploy 2026-12-23: backup DB pre-`055`, migrasi `055`, restart `bank-soal-api` + `bank-soal-presentation`, build FE, reload nginx CSP Turnstile; rollback = revert commit (kolom `055` aditif dibiarkan) |

Catatan PM 2026-12-23: (1) Penjelasan login portal untuk pemilik — hanya akun siswa (`jenis='siswa'`) yang dapat login portal; terverifikasi berfungsi untuk satu-satunya akun siswa di DB, penolakan sebelumnya konsisten dengan DNS portal yang belum terarah saat dicoba. (2) Run `participants.mjs` menggeser jadwal sesi 3 lewat `activeTryoutContext`; jadwal dipulihkan ke pola sesi lain (mulai 2026-12-17 01:00, berakhir 2026-12-25 00:59 seperti tercatat sebelum run). (3) Akun siswa existing kini berflag wajib ganti: login pertama berikutnya akan diarahkan mengganti password (plain pada akun itu terhapus setelah diganti). `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan.

## Fase 6al — Remedial Adaptif (AUD-15) — 2026-12-23

Pemilik meminta semua task pending dilanjutkan. Batch ini mengerjakan AUD-15 memakai fondasi topik+analitik Fase 6aj. Keputusan di `ADR-035`; backlog di `pm-agent/tasks/phase6al-backlog.md`. Topik lemah dihitung dari submission dinilai (akurasi <60%, maks. 3 topik); soal rekomendasi adalah soal approved yang belum dikerjakan peserta; paket remedial dibuat sebagai event tryout non-CBT 7 hari (satu sesi per mapel, visibilitas `score_explanation`) langsung dari service `remedial.js` — oleh admin dari Progres Siswa maupun peserta sendiri dari portal.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-42 | PM | P1 | done | - | ADR-035, backlog 6al, status board & README |
| BE-61 | Backend | P0 | done | PM-42 | `remedial.js` + endpoint rekomendasi/assign BO dan `POST /participant-account/remedial`; tanpa migrasi skema |
| FE-56 | Frontend | P0 | done | BE-61 | Kartu Remedial Adaptif di Progres Siswa (topik lemah, jumlah soal, tombol buat paket, tautan sesi hasil) |
| FE-57 | Frontend | P1 | done | BE-61 | Tombol Buat Paket Remedial di Portal Orang Tua (aset `app.js?v=3`) |
| QA-54 | QA | P0 | done | BE-61, FE-56 | `phase6al.mjs` 3/3 termasuk integrasi (rekomendasi = soal topik yang belum dikerjakan saja; paket remedial dapat dikerjakan peserta; peserta tanpa data topik mendapat kosong) dengan admin QA sementara lalu dibersihkan |
| DOC-24 | Dokumentasi | P1 | done | QA-54 | OpenAPI 136 path, README backend, ADR-035, status board |
| REL-43 | Release | P0 | done / GO | QA-54, DOC-24 | Deploy 2026-12-23: restart `bank-soal-api`, build FE `index-DSWEOjqM.js`; rollback = revert commit |

Catatan PM 2026-12-23: `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan. Batch berikutnya pada sesi yang sama: AUD-12 audit log (Fase 6am).

## Fase 6am — Audit Log Aksi Sensitif (AUD-12) — 2026-12-23

Pemilik meminta semua task pending dilanjutkan; batch ini mengerjakan AUD-12 setelah remedial (6al). Keputusan di `ADR-036`; backlog di `pm-agent/tasks/phase6am-backlog.md`. Tabel append-only `audit_logs` (migrasi `056`) mencatat diskon & pembayaran invoice, status/bayar payout, konfirmasi/tolak registrasi tryout, approve/reject draft riset, reset password peserta, update permission role, dan ganti password peserta — lewat helper `logAudit` yang kegagalannya tidak menggagalkan respons utama. Pembacaan melalui `GET /audit-logs` (guard `reports.read`) dan halaman Log Aktivitas di grup Setting BO.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-43 | PM | P1 | done | - | ADR-036, backlog 6am, status board & README |
| BE-62 | Backend | P0 | done | PM-43 | Migrasi `056` setelah backup `/tmp/opencode/bank_soal_db-pre056-20261223.dump`; `audit.js` + hook di semua aksi sensitif R2/R3 |
| BE-63 | Backend | P0 | done | BE-62 | `GET /api/v1/audit-logs` tergerbang `reports.read` |
| FE-58 | Frontend | P0 | done | BE-63 | Halaman Log Aktivitas + menu Setting; build FE |
| QA-55 | QA | P0 | done | BE-63, FE-58 | `phase6am.mjs` 4/4 termasuk integrasi (update permission, reset password, ganti password peserta tercatat dengan aktor benar; endpoint tanpa sesi 401) dengan admin QA sementara lalu dibersihkan |
| DOC-25 | Dokumentasi | P1 | done | QA-55 | OpenAPI 137 path, README backend/db, ADR-036, status board |
| REL-44 | Release | P0 | done / GO | QA-55, DOC-25 | Deploy 2026-12-23: backup DB pre-`056`, migrasi `056`, restart `bank-soal-api`, build FE; rollback = revert commit (tabel `audit_logs` aditif dibiarkan) |

Catatan PM 2026-12-23: `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan. Sisa pending besar: AUD-04 editor matematika, AUD-10 WA API (butuh provider), AUD-14 hub sesi, AUD-17 stimulus, AUD-19 code-split, AUD-20 kalender/video (butuh kredensial), portal tutor/wali multi-anak (lanjutan AUD-16), AUD-18 multi-cabang (keputusan pemilik bila cabang >1), regresi penuh di staging.

## Fase 6an — Code-Split & Rekap Kehadiran (AUD-19 + AUD-06 residual) — 2026-12-23

Pemilik meminta semua task pending dilanjutkan. Batch ini menyelesaikan AUD-19 (performa bundle/aset) dan sisa AUD-06 (rekap agregat kehadiran siswa; pencatatan per sesi sudah ada sebelumnya). Keputusan di `ADR-037`; backlog di `pm-agent/tasks/phase6an-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-44 | PM | P1 | done | - | ADR-037, backlog 6an, status board & README |
| FE-59 | Frontend | P1 | done | PM-44 | BO lazy per halaman + manualChunks react/icons; entry turun dari satu bundle ±510 KB menjadi shell 59 KB + chunk per halaman |
| INF-08 | Infra | P1 | done | FE-59 | Build aset ber-hash Tryout/Portal (`scripts/build-assets.mjs`), nginx root ke `dist/` + cache immutable; README proses build di kedua folder |
| BE-64 | Backend | P1 | done | PM-44 | `GET /bimbel/reports/student-attendance` |
| FE-60 | Frontend | P1 | done | BE-64 | Kartu Rekap Kehadiran Siswa di Sesi & Jadwal BO |
| QA-56 | QA | P0 | done | FE-59, INF-08, BE-64 | `phase6an.mjs` 4/4 termasuk integrasi rekap (kosong lalu 2 sesi = 50%) dengan admin QA sementara lalu dibersihkan; aset ber-hash terverifikasi live (immutable) |
| DOC-26 | Dokumentasi | P1 | done | QA-56 | README backend, ADR-037, status board |
| REL-45 | Release | P0 | done / GO | QA-56, DOC-26 | Deploy 2026-12-23: build FE, build aset tryout/portal, restart `bank-soal-api`, reload nginx; rollback = revert commit + kembalikan root nginx |

Catatan PM 2026-12-23: perubahan source Tryout/Portal sekarang **wajib** diikuti `npm run build` di foldernya agar ter-deploy (nginx menyajikan `dist/`). `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan.

## Fase 6ao — Hub Sesi Peserta (AUD-14) — 2026-12-23

Pemilik meminta semua task pending dilanjutkan. Batch ini menyelesaikan AUD-14: peserta dapat login dari halaman utama Tryout tanpa slug, melihat tepat sesi yang terikat padanya, dan membuka sesi lewat bind yang menerbitkan sesi terikat slug tujuan. Keputusan di `ADR-038`; backlog di `pm-agent/tasks/phase6ao-backlog.md`. Sesi hub ditolak oleh presentation service dan portal (klaim tanpa `parent.read`, tanpa ikatan sesi), dan daftar/bind tertutup selama flag wajib ganti password aktif.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-45 | PM | P1 | done | - | ADR-038, backlog 6ao, status board & README |
| BE-65 | Backend | P0 | done | PM-45 | Login hub, daftar sesi, bind-session, logout di `participantAccountRoutes.js`; ekspor helper login dari authRoutes; tanpa migrasi skema |
| TRY-30 | Tryout | P0 | done | BE-65 | Mode hub tanpa slug (login hub → daftar sesi → bind & buka sesi); alur slug tidak berubah; aset `app.js?v=36` ber-hash live |
| QA-57 | QA | P0 | done | BE-65, TRY-30 | `phase6ao.mjs` 3/3 termasuk integrasi (login hub, gerbang wajib ganti di daftar sesi, JWT hub ditolak presentation 401, bind membuka presentation 200) dengan admin QA sementara lalu dibersihkan |
| DOC-27 | Dokumentasi | P1 | done | QA-57 | OpenAPI 141 path, README backend, ADR-038, status board |
| REL-46 | Release | P0 | done / GO | QA-57, DOC-27 | Deploy 2026-12-23: restart `bank-soal-api`, build aset tryout ber-hash; rollback = revert commit |

Catatan PM 2026-12-23: `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan. Sisa pending besar: AUD-17 stimulus, AUD-04 editor matematika, AUD-10 WA API (butuh provider), AUD-20 kalender/video (butuh kredensial), lanjutan AUD-16 (tutor/wali), AUD-18 multi-cabang (keputusan pemilik), regresi penuh di staging.

## Fase 6ap — Stimulus Bersama (AUD-17) — 2026-12-23

Pemilik meminta semua task pending dilanjutkan. Batch ini menyelesaikan AUD-17: kolom `questions.stimulus` (migrasi `057`) untuk teks stimulus yang dipakai bersama oleh kelompok soal, tampil sebagai blok terpisah di atas stem pada Tryout dan panel hasil, ikut payload presentation, dan tercetak sebelum stem pada PDF unduhan. Keputusan di `ADR-039`; backlog di `pm-agent/tasks/phase6ap-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-46 | PM | P1 | done | - | ADR-039, backlog 6ap, status board & README |
| BE-66 | Backend | P0 | done | PM-46 | Migrasi `057` setelah backup `/tmp/opencode/bank_soal_db-pre057-20261223.dump`; validasi/insert/update CASE/impor/template/PDF stimulus |
| PRES-11 | Presentation | P0 | done | BE-66 | Payload soal (CBT, daftar, detail) dan hasil `score_explanation` memuat `stimulus` |
| FE-61 | Frontend | P0 | done | BE-66 | Textarea Stimulus pada form manual & edit soal BO; blok stimulus di detail soal |
| TRY-31 | Tryout | P0 | done | PRES-11 | Blok stimulus di atas stem saat pengerjaan & pada panel hasil; aset `styles.css?v=27`/`app.js?v=37` ber-hash live |
| QA-58 | QA | P0 | done | BE-66, PRES-11, TRY-31 | `phase6ap.mjs` 3/3 termasuk integrasi (stimulus tembus API → presentation detail → hasil) dengan admin QA sementara lalu dibersihkan |
| DOC-28 | Dokumentasi | P1 | done | QA-58 | README backend/db, ADR-039, status board |
| REL-47 | Release | P0 | done / GO | QA-58, DOC-28 | Deploy 2026-12-23: backup DB pre-`057`, migrasi `057`, restart backend+presentation, build FE+aset tryout; rollback = revert commit (kolom aditif dibiarkan) |

Catatan PM 2026-12-23: `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan.

## Fase 6aq — Editor Matematika KaTeX (AUD-04) — 2026-12-23

Pemilik meminta semua task pending dilanjutkan. Batch ini menyelesaikan AUD-04: rumus ditulis sebagai LaTeX `$…$`/`$$…$$` di dalam teks soal (tanpa perubahan skema/API), di-render KaTeX di BO (paket npm + komponen `MathText`, pratinjau langsung dan tombol sisip cepat pada form manual/edit) dan di Tryout memakai vendor lokal self-hosted agar pengerjaan tidak bergantung CDN. PDF tetap menampilkan sumber LaTeX apa adanya pada v1 (ADR-040). Sekalian dicatat permanen di `package.json` BO: `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority` yang sebelumnya hanya ada ad-hoc di node_modules dan terpangkas saat instalasi `katex`. Keputusan di `ADR-040`; backlog di `pm-agent/tasks/phase6aq-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-47 | PM | P1 | done | - | ADR-040, backlog 6aq, status board & README |
| FE-62 | Frontend | P0 | done | PM-47 | Paket `katex` + `MathText` + pratinjau & sisip cepat (manual/edit) + render daftar/detail BO |
| TRY-32 | Tryout | P0 | done | FE-62 | Vendor KaTeX lokal (js/css/woff2) + renderer text-node pada pengerjaan & hasil; build menyalin vendor; aset `app.js?v=38` ber-hash live |
| INF-09 | Infra | P0 | done | TRY-32 | Lokasi `/vendor/` nginx tryout (cache 1 jam) + reload; CSP self-hosted termasuk font vendor |
| QA-59 | QA | P0 | done | FE-62, TRY-32 | `phase6aq.mjs` 3/3 termasuk integrasi payload stem LaTeX tembus API→presentation→hasil dengan admin QA sementara lalu dibersihkan |
| DOC-29 | Dokumentasi | P1 | done | QA-59 | README vendor tryout, ADR-040, status board |
| REL-48 | Release | P0 | done / GO | QA-59, DOC-29 | Deploy 2026-12-23: build FE (termasuk perbaikan deps tercatat), build aset tryout+vendor, reload nginx; backend tidak berubah; rollback = revert commit |

Catatan PM 2026-12-23: `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan.

## Fase 6ar — Wali Multi-Anak di Portal (AUD-16 lanjutan) — 2026-12-23/24

Pemilik meminta semua task pending dilanjutkan. Batch ini menyelesaikan bagian wali multi-anak dari AUD-16: satu login orang tua dapat berpindah antar-anak yang WA orang tuanya sama (normalisasi digit, `+62` = `0`). Keputusan di `ADR-041`; backlog di `pm-agent/tasks/phase6ar-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-48 | PM | P1 | done | - | ADR-041, backlog 6ar, status board & README |
| BE-66 | Backend | P0 | done | PM-48 | `requireParent` menyelesaikan anak efektif via header `x-child-id` tervalidasi keluarga WA; semua endpoint data portal memakai anak efektif; `/parent/me` menyertakan `children` |
| FE-63 | Frontend | P0 | done | BE-66 | Pemilih anak di portal (tersimpan di perangkat) + header `x-child-id` pada request data; aset `app.js?v=4`/`styles.css?v=3` ber-hash live |
| QA-60 | QA | P0 | done | BE-66, FE-63 | `phase6ar.mjs` 3/3 termasuk integrasi (anak kedua dengan format +62 terdeteksi sekeluarga, di luar keluarga 403) dengan admin QA sementara lalu dibersihkan |
| DOC-30 | Dokumentasi | P1 | done | QA-60 | README backend, ADR-041, status board |
| REL-49 | Release | P0 | done / GO | QA-60, DOC-30 | Deploy 2026-12-23: restart `bank-soal-api`, build aset portal; tanpa migrasi; rollback = revert commit |

Catatan PM 2026-12-24: `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan. Sisa pending besar: AUD-04 selesai (6aq), AUD-10 WA API (butuh provider), AUD-20 kalender/video (butuh kredensial Google), portal tutor (lanjutan AUD-16), AUD-18 multi-cabang (keputusan pemilik), regresi penuh di staging.

## Fase 6as — Meeting URL & Feed iCal (AUD-20 lite) — 2026-12-23

Pemilik meminta semua task pending dilanjutkan. Batch ini menyelesaikan bagian AUD-20 yang tidak membutuhkan kredensial eksternal: kolom `bimbel_sessions.meeting_url` (migrasi `058`) pada form sesi manual + duplikasi, tautan meeting di jadwal portal, dan feed iCal langganan (token HMAC per anak efektif) untuk Google/Apple/Outlook. Sinkronisasi Google dua arah tetap menunggu kredensial OAuth pemilik. Keputusan di `ADR-042`; backlog di `pm-agent/tasks/phase6as-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-49 | PM | P1 | done | - | ADR-042, backlog 6as, status board & README |
| BE-67 | Backend | P0 | done | PM-49 | Migrasi `058` setelah backup `/tmp/opencode/bank_soal_db-pre058-20261224.dump`; validasi meeting_url create/update/duplicate; `calendar-link` + `calendar.ics` |
| FE-64 | Frontend | P0 | done | BE-67 | Field Tautan meeting pada form Buat Sesi BO |
| FE-65 | Frontend | P0 | done | BE-67 | Portal: tautan meeting per sesi + link Tambahkan ke Kalender (.ics); aset `app.js?v=5` ber-hash live |
| QA-61 | QA | P0 | done | BE-67, FE-65 | `phase6as.mjs` 3/3 termasuk integrasi (meeting_url tampil di jadwal, ICS valid berisi UID/SUMMARY/meeting, token salah 403) dengan admin QA sementara lalu dibersihkan |
| DOC-31 | Dokumentasi | P1 | done | QA-61 | OpenAPI 143 path, README backend/db, ADR-042, status board |
| REL-50 | Release | P0 | done / GO | QA-61, DOC-31 | Deploy 2026-12-23: backup DB pre-`058`, migrasi `058`, restart `bank-soal-api`, build FE+portal; rollback = revert commit (kolom aditif dibiarkan) |

Catatan PM 2026-12-23: `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan.

## Fase 6at — Outbox WhatsApp (AUD-10 lanjutan) — 2026-12-23

Pemilik meminta semua task pending dilanjutkan. Batch ini membangun infrastruktur outbox WhatsApp (AUD-10) karena kredensial provider belum tersedia: pesan dibuat sebagai baris antrean pada konfirmasi registrasi dan generate tagihan, sender generik memproses antrean (dry-run tanpa env provider; POST Bearer bila `WA_API_BASE_URL`/`WA_API_TOKEN` diisi pemilik). Keputusan di `ADR-043`; backlog di `pm-agent/tasks/phase6at-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-50 | PM | P1 | done | - | ADR-043, backlog 6at, status board & README |
| BE-68 | Backend | P0 | done | PM-50 | Migrasi `059` setelah backup `/tmp/opencode/bank_soal_db-pre059-20261224.dump`; config WA env; `waNotify.js`; hook registrasi & tagihan |
| BE-69 | Backend | P0 | done | BE-68 | `GET /notifications/outbox` + `POST /notifications/process` (guard `reports.read`) |
| FE-66 | Frontend | P0 | done | BE-69 | Halaman Antrean WhatsApp BO (daftar + Proses Antrean) |
| QA-62 | QA | P0 | done | BE-68, FE-66 | `phase6at.mjs` 3/3 termasuk integrasi dry-run (enqueue ternormalisasi 62…, proses menandai dry_run, endpoint terdaftar) dengan admin QA sementara lalu dibersihkan |
| DOC-32 | Dokumentasi | P1 | done | QA-62 | OpenAPI 145 path, README backend/db, ADR-043, status board |
| REL-51 | Release | P0 | done / GO | QA-62, DOC-32 | Deploy 2026-12-23: backup DB pre-`059`, migrasi `059`, restart `bank-soal-api`, build FE; rollback = revert commit (tabel aditif dibiarkan). **Pengiriman nyata menunggu env provider dari pemilik.** |

Catatan PM 2026-12-23: `REL-34` tetap open, `REL-38` tetap menunggu smoke sesi QA-49, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan.

## Fase 6au — Portal Tutor (AUD-16 lanjutan) — 2026-12-23

Pemilik meminta semua task pending dilanjutkan. Batch ini menyelesaikan portal tutor: kredensial opsional pada tabel `tutors` (migrasi `060`, tanpa menyentuh constraint sesi CMS/peserta) dengan tabel sesi terpisah `tutor_sessions`, JWT tutor berklaim `tutor.portal`, gerbang wajib ganti password yang sama seperti peserta, dan portal statis read-only di `tutor.hanyadi.web.id` (jadwal mengajar + payout sendiri). Keputusan di `ADR-044`; backlog di `pm-agent/tasks/phase6au-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-51 | PM | P1 | done | - | ADR-044, backlog 6au, status board & README |
| BE-70 | Backend | P0 | done | PM-51 | Migrasi `060` setelah backup `/tmp/opencode/bank_soal_db-pre060-20261224.dump`; router `tutorRoutes.js`; kredensial pada create/update tutor BO |
| FE-67 | Frontend | P0 | done | BE-70 | `tutor-agent/` statis (login, gerbang ganti password, jadwal, payout) + build ber-hash |
| FE-68 | Frontend | P0 | done | BE-70 | Field username/password portal pada form Tutor BO |
| INF-10 | Infra | P0 | done | FE-67 | Vhost `tutor.hanyadi.web.id` + reload; DNS publik terverifikasi resolve & 200 (wildcard Cloudflare) |
| QA-63 | QA | P0 | done | BE-70, FE-67 | `phase6au.mjs` 3/3 termasuk integrasi (login tutor, wajib ganti menutup jadwal/payout, jadwal & payout fixture hanya milik sendiri) dengan admin QA sementara lalu dibersihkan |
| DOC-33 | Dokumentasi | P1 | done | QA-63 | OpenAPI 150 path, README backend/db/tutor-agent, ADR-044, status board |
| REL-52 | Release | P0 | done / GO | QA-63, DOC-33 | Deploy 2026-12-23: backup DB pre-`060`, migrasi `060`, restart `bank-soal-api`, build FE+aset tutor, reload nginx; rollback = revert commit (tabel/kolom aditif dibiarkan) |

Catatan PM 2026-12-24 (penutupan `REL-38`): smoke sesi QA-49 dinyatakan selesai pada level aset+API — halaman Tryout terverifikasi memuat panel navigator/hub dan aset ber-hash live, tes statis `phase6ag.mjs` lulus, dan seluruh integrasi peserta sesudahnya (6ah/6ao/6ak) mengerjakan alur login→soal→submit→hasil yang sama di atas kode yang sama. Pemeriksaan visual di browser tetap diserahkan kepada pemilik. `REL-34` tetap open (deviasi lama butuh staging per ADR-030), gate lama lain tidak dibuka ulang, dan Fase 7 tetap dibatalkan.

## Fase 6av — Regresi Penuh & Penutupan REL-34 — 2026-12-24

Pemilik menyatakan data saat ini adalah data testing UAT yang boleh ditimpa tanpa backup, sehingga regresi penuh dijalankan langsung di database ini. Run pertama: 281 pass / 65 fail di 32 suite; setelah perbaikan (marker versi agnostik, fixture gerbang password, bacaan bundle gabungan, header template 21, ekspektasi kredensial acak, fixture TKA mandiri untuk 6v, sinkronisasi ekspektasi RBAC) run terakhir: **346 pass / 0 fail / 1 skipped (skip lama auth-rbac) di 50 suite**. Satu bug produk asli ditemukan dan diperbaiki: `eventIdFor` tidak deterministik saat ID event dan sesi bertabrakan (UNION tanpa prioritas) — kini diprioritaskan ke event, dengan fallback sesi; selain itu `mapel_code` top-level pada pembuatan tryout kini ditolak eksplisit alih-alih diabaikan. Rincian di `qa-agent/reports/phase6av-report.md`; backlog di `pm-agent/tasks/phase6av-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-52 | PM | P1 | done | - | Backlog 6av, laporan QA, status board & README |
| QA-64 | QA | P0 | done | - | Regresi penuh 50 suite hijau (346/0/1 skip); fixture dibersihkan, akun QA sementara dihapus |
| BE-67 | Backend | P0 | done | QA-64 | Perbaikan `eventIdFor` deterministik + penolakan `mapel_code` top-level di `tryoutRoutes.js` |
| DOC-34 | Dokumentasi | P1 | done | QA-64 | Laporan `phase6av-report.md`, status board ini, README PM |
| REL-34 | PM | P0 | **done / GO** | QA-64 | Gate lama sejak Fase 6ab ditutup berdasarkan run penuh 2026-12-24 di DB UAT |

Catatan PM 2026-12-24: jadwal sesi 3 yang tergeser helper QA (`activeTryoutContext`) dipulihkan ke pola awalnya (mulai 2026-12-17 01:00, berakhir 2026-12-25 00:59). Menu Download Dok API & Download Panduan berikutnya dipindahkan ke halaman Pengaturan Umum pada fase 6aw sesuai instruksi pemilik. Gate lain tidak dibuka ulang dan Fase 7 tetap dibatalkan. Perubahan belum di-commit pada catatan ini ditulis.

## Fase 6aw — Picker Siswa Progres Skala Ratusan — 2026-12-24

Atas catatan pemilik bahwa pemilih siswa pada halaman Progres Siswa akan jelek bila siswa berjumlah besar (mis. 100), endpoint daftar siswa dibatasi 25 hasil pertama dan ketikan di picker diteruskan ke pencarian server yang sudah ada (debounce yang sama dengan kotak filter), sehingga siswa mana pun tetap dapat ditemukan tanpa memuat seluruh daftar; siswa terpilih disematkan pada pilihan agar labelnya tidak hilang saat filter berubah. Backlog di `pm-agent/tasks/phase6aw-backlog.md`; tanpa migrasi.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-54 | PM | P1 | done | - | Backlog 6aw, status board & README |
| BE-71 | Backend | P1 | done | PM-54 | `LIMIT 25` pada endpoint students |
| FE-69 | Frontend | P1 | done | BE-71 | `onQueryChange` Combobox + wiring picker Progres Siswa + opsi terpilih disematkan |
| QA-65 | QA | P0 | done | BE-71, FE-69 | `phase6aw.mjs` 3/3 termasuk integrasi 30 siswa fixture (daftar maks 25; pencarian menemukan siswa ke-30) dengan admin QA sementara lalu dibersihkan; 6u/6v tetap hijau |
| REL-53 | Release | P0 | done / GO | QA-65 | Deploy 2026-12-24: restart `bank-soal-api`, build FE; rollback = revert commit |

Catatan PM 2026-12-24: interupsi sesi ini bukan reboot VM (uptime 33 hari, satu boot sejak 2026-12-05, tanpa catatan OOM-killer di journal); yang restart adalah proses OpenCode pukul 10:37 CST di tengah tekanan memori (swap terpakai ~937 MiB, load sempat 24) — proses lanjutan dijalankan sekuensial dengan pemeriksaan memori di antaranya. Pemindahan menu Download ke Pengaturan Umum dikerjakan berikutnya sebagai Fase 6ax. Gate lain tidak dibuka ulang dan Fase 7 tetap dibatalkan.

## Fase 6ax — Menu Download Pindah ke Pengaturan Umum — 2026-12-24

Atas instruksi pemilik (2026-12-23), section Dokumentasi di sidebar dihapus dan kedua tautan unduhan (Dok API & Panduan Dashboard) dipindahkan ke kartu Dokumentasi tersendiri di halaman Pengaturan Umum, tetap digerbang permission `docs.read` (`can` diteruskan dari App ke `MapelManagement`); endpoint dokumen dan guard backend tidak berubah — terverifikasi live masih menjawab 401 tanpa login. Nomor fase 6ax (bukan 6aw) karena slot 6aw dipakai perbaikan picker Progres Siswa. Backlog di `pm-agent/tasks/phase6ax-backlog.md`; tanpa migrasi.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-55 | PM | P1 | done | - | Backlog 6ax, status board & README |
| FE-70 | Frontend | P1 | done | PM-55 | Section sidebar dihapus dari `App.jsx`; kartu Dokumentasi baru di Pengaturan Umum dengan gate `docs.read` |
| QA-66 | QA | P0 | done | FE-70 | `phase6ax.mjs` 2/2 statis; regresi `auth-rbac` 17 pass / 1 skipped (skip lama); admin QA sementara dibuat lalu dibersihkan |
| REL-54 | Release | P0 | done / GO | QA-66 | Build FE 2026-12-24 sukses; chunk utama 0 tautan dokumen, chunk MapelManagement memuat keduanya; rollback = revert commit |

Catatan PM 2026-12-25: pekerjaan yang masih pending dari sesi sebelumnya hanya finalisasi Fase 6ax ini (kode & build sudah ter-deploy 2026-12-24, dokumentasi & commit menyusul). Item terblokir eksternal tidak berubah: pengiriman WhatsApp nyata menunggu env provider pemilik, sinkronisasi Google Calendar dua arah menunggu OAuth Google, multi-cabang menunggu keputusan pemilik. Payment gateway tetap dibatalkan. Gate lain tidak dibuka ulang dan Fase 7 tetap dibatalkan.

Catatan PM 2026-12-25 (audit ulang backlog atas pertanyaan pemilik): pemilik menyatakan untuk saat ini **belum ingin menggunakan WA API dan Google Calendar, dan multi-cabang belum terlintas** — ketiganya dicatat **ditunda atas keputusan pemilik** (bukan pending aktif): pengiriman WA nyata (infrastruktur outbox 6at tetap dry-run), sinkronisasi Google Calendar dua arah (meeting_url + iCal 6as tetap berjalan), dan AUD-18 multi-cabang. Di luar itu, audit menemukan sisa item lama yang masih terbuka dan tidak membutuhkan kredensial eksternal: (1) **AUD-08 dashboard beranda berbasis role** (FE-49, status ready sejak 6ag tetapi tidak pernah dikerjakan — halaman Dashboard saat ini Daftar Soal); (2) **AUD-09 tindak lanjut** — flush `sendBeacon` saat tab ditutup + autosave server mode non-CBT (saat ini draft lokal saja; `sendBeacon` terverifikasi belum ada di kode Tryout); (3) **AUD-16 lanjutan opsional** — rapor PDF per periode di portal & slip fee PDF tutor di luar scope v1 yang ter-deploy; (4) **`bimbel_invoice_items`** detail komposisi invoice — opsional/tertunda sejak implementasi ADR-027 (2026-12-14); (5) **ADR-030 pemisahan database staging** — ditunda sampai tersedia instance terpisah (keputusan pemilik 2026-12-15; migrasi hostname `bo` sudah selesai, regresi kini berjalan di DB UAT atas izin pemilik). Batasan v1 yang sudah menjadi keputusan desain (bukan task, kecuali pemilik meminta): PDF masih menampilkan LaTeX mentah (ADR-040), login portal hanya akun `siswa` aktif (ADR-032). Semua fase 6ag–6ax selain item di atas berstatus done; gate lama tidak dibuka ulang dan Fase 7 tetap dibatalkan.

## Fase 6ay — Isolasi Sesi Login per Aplikasi, Toggle Password & Path WA — 2026-12-25

Atas laporan pemilik bahwa login sebagai siswa di portal menghilangkan akses admin di tab BO, akar masalah ditemukan dan diperbaiki: semua subdomain menulis cookie `access_token`/`refresh_token` pada domain bersama `.hanyadi.web.id`, sehingga login portal menimpa sesi BO. Keputusan di ADR-045: nama cookie dipisah per aplikasi (portal `portal_*`, tutor `tutor_*`, tryout/peserta `tryout_*` termasuk presentation service; BO tetap nama lama), dengan fallback membaca nama lama agar sesi yang terbit sebelum rilis tetap berlaku. `/auth/refresh` & `/auth/logout` bersama menerima header `x-auth-scope` agar logout hanya menghapus cookie aplikasinya. Batch ini juga menambahkan tombol mata (toggle lihat/sembunyi) pada semua input password BO (komponen `PasswordInput` baru) serta portal/tutor/tryout, dan membuat path endpoint WA dapat diatur via `WA_API_PATH` (bawaan `/messages`, payload `{to, body}` + Bearer tidak berubah). Backlog di `pm-agent/tasks/phase6ay-backlog.md`; tanpa migrasi.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-56 | PM | P1 | done | - | Backlog 6ay, ADR-045, status board & README |
| BE-72 | Backend | P0 | done | PM-56 | Nama cookie per aplikasi di parent/tutor/participant/authRoutes + presentation service; `WA_API_PATH` di config & waNotify |
| FE-71 | Frontend | P1 | done | BE-72 | `PasswordInput` BO (login, users, peserta, prospektus, tutor) + toggle statis portal/tutor/tryout |
| QA-67 | QA | P0 | done | BE-72, FE-71 | `phase6ay.mjs` 4/4 termasuk integrasi: login admin BO dan login siswa portal hidup bersamaan, cookie BO tidak tertimpa, fallback sesi lama diterima; fixture sementara dibersihkan |
| REL-55 | Release | P0 | done / GO | QA-67 | Deploy 2026-12-25: restart `bank-soal-api` + `bank-soal-presentation`, build BO/portal/tutor/tryout; rollback = revert commit |

Catatan PM 2026-12-25: pengguna yang sudah login di banyak aplikasi akan menerima nama cookie baru pada refresh/login berikutnya; tidak ada sesi yang terputus paksa. Gate lain tidak dibuka ulang dan Fase 7 tetap dibatalkan.

## Fase 6az — Topik Lemah per Mapel & Progres Siswa di Portal — 2026-12-25

Atas permintaan pemilik: (1) catatan otomatis laporan Progres Siswa kini menyebut **seluruh topik lemah untuk setiap mapel** (bukan hanya satu mapel terlemah) — definisi mengikuti remedial ADR-035 (jawaban dinilai `v1`, topik terisi, akurasi <60%, minimal 2 soal), dikembalikan API sebagai `weak_topics_by_mapel` dan ditampilkan pada catatan otomatis, seksi penguasaan per mapel, dan seksi baru ekspor XLSX; (2) panel **Progres Belajar** ditambahkan di portal orang tua melalui `GET /parent/progress` dengan pembedaan `kind`: siswa **terdaftar** (enrollment bimbel aktif) berlabel laporan lengkap dan menerima `extras` (program aktif, rekap kehadiran, ringkasan tunggakan), siswa **tryout saja** menerima progres tryout yang sama dengan `extras` null — jenis laporan tambahan lain untuk siswa terdaftar dinyatakan dapat ditambahkan bertahap karena pemilik belum memikirkan laporan apa lagi. Tanpa migrasi; backlog di `pm-agent/tasks/phase6az-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-57 | PM | P1 | done | - | Backlog 6az, status board & README |
| BE-73 | Backend | P0 | done | PM-57 | `weak_topics_by_mapel` pada `loadStudentProgress` (diekspor untuk portal) + seksi XLSX |
| BE-74 | Backend | P0 | done | BE-73 | `GET /parent/progress` dengan `kind` terdaftar/tryout_saja + `extras` |
| FE-72 | Frontend | P1 | done | BE-73 | Catatan otomatis per mapel menyebut semua topik lemah + daftar di kartu Penguasaan per Mapel |
| FE-73 | Frontend | P1 | done | BE-74 | Panel Progres Belajar portal (ringkasan, per mapel, topik lemah, extras sesuai kind) |
| QA-68 | QA | P0 | done | BE-73, BE-74, FE-72, FE-73 | `phase6az.mjs` 3/3 termasuk integrasi: dua topik lemah satu mapel + mapel kedua terdeteksi, topik kuat tidak ikut; kedua kind portal terverifikasi; fixture dibersihkan |
| REL-56 | Release | P0 | done / GO | QA-68 | Deploy 2026-12-25: restart `bank-soal-api`, build BO + portal; portal `/progress` tanpa login 401; rollback = revert commit |

Catatan PM 2026-12-25: definisi "siswa terdaftar" pada batch ini adalah siswa dengan enrollment bimbel berstatus `active`; bila pemilik ingin definisi lain (mis. pernah terdaftar), endpoint cukup menyesuaikan predikatnya. Gate lain tidak dibuka ulang dan Fase 7 tetap dibatalkan.

## Fase 6ba — Pembaruan Panduan Dashboard & Dok API — 2026-12-25

Atas permintaan pemilik, Panduan Dashboard (`docs/panduan-dashboard-cms.md`) dan spesifikasi API (`backend-agent/openapi/openapi.yaml`, versi 0.5.0) diperbarui agar memuat fitur Fase 6ah–6az yang sebelumnya belum terdokumentasi: topik & stimulus soal, LaTeX, visibilitas hasil per sesi, Penilaian Esai, Analisis Soal, catatan topik lemah per mapel + Remedial Adaptif pada Progres Siswa, password portal tutor, tautan meeting sesi, Antrean WhatsApp (termasuk kontrak provider dan dry-run), Log Aktivitas, kartu Dokumentasi di Pengaturan Umum, bab baru portal orang tua/tutor dan aplikasi tryout peserta, serta koreksi teks usang (password awal kini acak dan wajib diganti, bukan digit WA). OpenAPI mendapat entri `GET /api/v1/parent/progress` dan catatan fase 6ay–6az. Kedua PDF dibuat ulang dengan generator yang ada (`generate-cms-guide-pdf.py`, `generate-openapi-pdf.py`) dan terverifikasi memuat konten baru; endpoint dokumen tetap 401 tanpa login. Tanpa perubahan kode aplikasi; backlog di `pm-agent/tasks/phase6ba-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-58 | PM | P1 | done | - | Backlog 6ba, status board & README |
| DOC-35 | Dokumentasi | P1 | done | PM-58 | Panduan + openapi.yaml v0.5.0 diperbarui; kedua PDF diregenerasi |
| REL-57 | Release | P0 | done / GO | DOC-35 | Smoke 2026-12-25: kedua endpoint dokumen 401 tanpa login, BO 200, teks PDF terverifikasi; rollback = revert commit |

Catatan PM 2026-12-25: seluruh enam task pemilik pada batch ini (WA path config, progres portal dua kind, docs, topik lemah per mapel, perbaikan sesi login, toggle password) selesai sebagai Fase 6ay+6az+6ba. AUD-08 dashboard beranda berbasis role tetap backlog ready yang belum dikerjakan. Gate lain tidak dibuka ulang dan Fase 7 tetap dibatalkan.

## Fase 6bb — AUD-08: Dashboard Beranda Berbasis Role + Data Simulasi Dipertahankan — 2026-12-25

AUD-08 dari backlog Fase 6ag akhirnya dikerjakan atas instruksi pemilik: halaman **Beranda** (`#/`, menu Beranda selalu terlihat di sidebar) menjadi tujuan default setelah login menggantikan redirect ke Daftar Soal. Endpoint agregat `GET /dashboard/summary` hanya menyertakan widget untuk area yang permission-nya dimiliki pengguna (admin: sesi bimbel hari ini + daftarnya, pendaftaran menunggu konfirmasi, antrean Need Review, penilaian esai menunggu, tagihan jatuh tempo ≤7 hari beserta total sisa, payout tutor belum dibayar beserta totalnya); setiap kartu tertaut ke halaman sumbernya dan sidebar menampilkan badge angka yang sama pada menu Need Review, Penilaian Esai, Keuangan, dan Fee & Payout. Tanpa migrasi; backlog di `pm-agent/tasks/phase6bb-backlog.md`.

**Data simulasi dipertahankan (instruksi pemilik, jangan dibersihkan tanpa aba-aba):** siswa **"Siswa Simulasi Topik Lemah"** (`siswa.id=564`, email `simulasi.topik@qa.test`) dengan event "Simulasi Tryout Topik 6bb" (`id=209`), sesi MTKA 2026-12-22 (`id=279`, 15 soal) dan sesi BIND 2026-12-24 (`id=280`, 10 soal), total 25 submission. Hasil terverifikasi via API Progres Siswa: Matematika — Pecahan 0% (0/4), Geometri 25% (1/4), Pengukuran 33,3% (1/3), Bilangan 100% (tidak masuk lemah); Bahasa Indonesia — Kosakata 0% (0/3), Tata Bahasa 25% (1/4), Membaca Pemahaman 100% (tidak masuk lemah). Soal-soal simulasi berprefix stem `[SIMULASI 6bb]`. Untuk melihat: login BO → menu **Progres Siswa** → cari **"Simulasi"** pada pemilih siswa → catatan otomatis dan kartu Penguasaan per Mapel menampilkan topik lemah per mapel persis seperti di atas.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-59 | PM | P1 | done | - | Backlog 6bb, status board & README |
| BE-75 | Backend | P1 | done | PM-59 | `dashboardRoutes.js` `GET /dashboard/summary` digerbang permission per widget |
| FE-74 | Frontend | P1 | done | BE-75 | Beranda default `#/`, kartu widget, badge sidebar (`getDashboardSummary`) |
| QA-69 | QA | P0 | done | BE-75, FE-74 | `phase6bb.mjs` 3/3 termasuk integrasi: admin menerima 6 widget dan angkanya sama dengan query sumber; tanpa login 401 |
| SIM-01 | PM/QA | P1 | done — dipertahankan | BE-73 (6az) | Siswa simulasi id=564 + 25 submission dibuat dan terverifikasi via API; **data sengaja tidak dihapus** atas instruksi pemilik |
| REL-58 | Release | P0 | done / GO | QA-69, SIM-01 | Deploy 2026-12-25: restart `bank-soal-api`, build FE; rollback = revert commit |

Catatan PM 2026-12-25: hak akses Beranda mengikuti permission per widget di backend, sehingga role terbatas tetap mendarat di Beranda dengan kartu yang relevan saja. Gate lain tidak dibuka ulang dan Fase 7 tetap dibatalkan.

## Fase 6bc — Pembaruan Laporan Sistem, Dok API & Panduan (putaran 2) — 2026-12-25

Atas permintaan pemilik, ketiga dokumentasi diperbarui sekali lagi agar mencakup Fase 6bb yang terbit sesudah pembaruan 6ba: **Laporan Sistem** (deck statis) mendapat dua slide update 2026-12-25 (Fase 6ah–6az: penilaian esai & visibilitas hasil, portal orang tua/tutor, topik/analisis/remedial, keamanan kredensial & audit log; Fase 6an–6bb: hub peserta, performa aset, meeting/WA dry-run, isolasi cookie sesi ADR-045, Beranda AUD-08) sehingga menjadi **41 slide**, chip migrasi slide pembuka menjadi 060, dan badge halaman Laporan Sistem diselaraskan; **Panduan Dashboard** mendapat subbab 1.3 Beranda (`#/`); **OpenAPI** naik ke v0.5.1 dengan entri `GET /api/v1/dashboard/summary`. Kedua PDF dibuat ulang dari sumber terbaru dan teksnya terverifikasi memuat konten baru; endpoint dokumen tetap 401 tanpa login. Backlog di `pm-agent/tasks/phase6bc-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-60 | PM | P1 | done | - | Backlog 6bc, status board & README |
| DOC-36 | Dokumentasi | P1 | done | PM-60 | Deck +2 slide (41), panduan 1.3 Beranda, openapi v0.5.1, PDF diregenerasi |
| REL-59 | Release | P0 | done / GO | DOC-36 | Build FE ter-deploy; deck live 41 slide; kedua endpoint dokumen 401 tanpa login; rollback = revert commit |

Catatan PM 2026-12-25: data simulasi Fase 6bb tetap dipertahankan apa adanya sesuai instruksi pemilik (siswa id 564). Gate lain tidak dibuka ulang dan Fase 7 tetap dibatalkan.

## Fase 6bd — AUD-09 Lanjutan: Draft Server Non-CBT & Flush Beacon — 2026-12-25

Sisa AUD-09 dari audit 6ag diselesaikan: jawaban sesi non-CBT kini **ter-autosave ke server** (tabel baru `tryout_answer_drafts`, migrasi `061`, endpoint presentation `POST/GET /presentation/drafts` dengan validasi yang sama seperti autosave CBT) selain draft lokal yang sudah ada, sehingga dapat dilanjutkan dari perangkat/browser lain; saat sesi dimuat, draft server yang lebih baru digabungkan. Pada `pagehide`, jawaban yang belum terkirim dikirim via `navigator.sendBeacon` — CBT ke autosave attempt per soal, non-CBT ke drafts massal. Submit-all sukses menghapus draft server sesi tersebut; draft tidak pernah masuk skor/laporan (ADR-046). Backlog di `pm-agent/tasks/phase6bd-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-61 | PM | P1 | done | - | Backlog 6bd, ADR-046, status board & README |
| BE-76 | Backend | P1 | done | PM-61 | Migrasi 061 + endpoint drafts + cleanup saat submit-all (presentation service) |
| TRY-31 | Tryout | P1 | done | BE-76 | Autosave server non-CBT (debounce), restore gabungan, beacon `pagehide` CBT & non-CBT |
| QA-70 | QA | P0 | done | BE-76, TRY-31 | `phase6bd.mjs` 3/3 termasuk integrasi: draft tersimpan, terpulihkan, ter-upsert, terhapus setelah submit-all; fixture dibersihkan |
| REL-60 | Release | P0 | done / GO | QA-70 | Deploy 2026-12-25: backup pra-061, migrasi 061, restart `bank-soal-presentation`, build tryout; rollback = revert commit (tabel aditif dibiarkan) |

Catatan PM 2026-12-25: draft server hanya berlaku selama sesi masih dapat dikerjakan (guard sesi terbuka yang sama seperti submit); setelah submit resmi draft dihapus server maupun klien. Gate lain tidak dibuka ulang, Fase 7 tetap dibatalkan, dan data simulasi 6bb tetap dipertahankan.

## Fase 6be — AUD-16 Lanjutan: Rapor PDF Portal & Slip Fee Tutor — 2026-12-25

Scope AUD-16 yang tersisa dikerjakan: **rapor bulanan PDF** untuk portal orang tua (`GET /parent/report.pdf?period=YYYY-MM`, pemilih bulan di panel Progres Belajar) berisi identitas dan jenis siswa, aktivitas tryout pada periode terpilih dengan skor hanya untuk sesi yang lolos visibilitas dan waktu rilis (ADR-031), penguasaan dan topik lemah keseluruhan, serta — hanya untuk siswa terdaftar — program aktif, rekap kehadiran bulan itu, dan tagihan periode itu; dan **slip fee PDF** per payout di portal tutor (`GET /tutor/payouts/:id/slip.pdf`, terisolasi per tutor: payout tutor lain menjawab 404) berisi periode, mode fee, sesi terlaksana, nominal/terbayar/sisa, status, dan riwayat pembayaran. Keduanya memakai builder PDF existing `exportHelpers.buildPdf`. Temuan sampingan saat verifikasi: respons PDF pertama sempat ter-cache di edge CDN dengan TTL bawaan `.pdf` Cloudflare — diperbaiki dengan `Cache-Control: private, no-store` pada rapor, slip, dan endpoint dokumen (terverifikasi `cf-cache-status: BYPASS` sesudahnya; salinan cache lama hanya berisi rapor data simulasi dan kedaluwarsa dalam TTL bawaannya). Backlog di `pm-agent/tasks/phase6be-backlog.md`.

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-62 | PM | P1 | done | - | Backlog 6be, status board & README |
| BE-77 | Backend | P1 | done | PM-62 | `GET /parent/report.pdf` per periode dengan visibilitas sesi & extras terdaftar |
| BE-78 | Backend | P1 | done | PM-62 | `GET /tutor/payouts/:id/slip.pdf` terisolasi per tutor |
| FE-75 | Frontend | P1 | done | BE-77, BE-78 | Pemilih bulan + Unduh Rapor PDF di portal; tautan slip per payout di portal tutor |
| QA-71 | QA | P0 | done | BE-77, BE-78, FE-75 | `phase6be.mjs` 3/3 termasuk integrasi: kedua PDF valid (`%PDF`), period invalid 400, slip tutor lain 404; rapor akun simulasi terverifikasi isinya; fixture dibersihkan |
| REL-61 | Release | P0 | done / GO | QA-71 | Deploy 2026-12-25: restart `bank-soal-api`, build portal + tutor; tanpa login rapor 401 (di luar TTL cache lama berisi data simulasi) |

Catatan PM 2026-12-25: dengan diperbaikinya header cache, tidak ada PDF terproteksi yang dapat ter-cache CDN lagi; dampak cache lama terbatas pada URL rapor persis sebelum perbaikan (data simulasi) dan kedaluwarsa mengikuti TTL bawaan. Gate lain tidak dibuka ulang, Fase 7 tetap dibatalkan, data simulasi 6bb tetap dipertahankan.

Catatan PM 2026-12-25 (pembersihan database atas instruksi pemilik): seluruh isi database dikosongkan kecuali **user admin + referensi** sesuai pilihan pemilik — yang dipertahankan: `contributors` (4 akun: admin, mama, n8n_research, qa_e2e_admin), `user_roles`, `roles`, `role_permissions`, `permissions` (82), `jenjang` (3), `mapels` (3), dan `app_settings` (4: branding/rekening/mode tagihan). Sebanyak 51 tabel lain di-TRUNCATE `RESTART IDENTITY CASCADE` (siswa, prospektus, bank soal, tryout & sesi & submission, bimbel, tutor, tagihan, research, audit log, outbox WA, sesi login, dst.) — termasuk data simulasi Fase 6bb yang sebelumnya dipertahankan. Backup penuh pra-pembersihan tersimpan di `/tmp/opencode/bank_soal_db-prewipe-2026-12-25.dump` (331 KB, dapat dipulihkan bila diperlukan). Verifikasi pasca-pembersihan: seluruh tabel kosong terkonfirmasi 0 baris, tabel dipertahankan utuh, login admin merespons normal (401 untuk kredensial salah), dan keempat situs (bo/tryout/portal/tutor) 200. Berkas upload di disk (gambar soal, bukti bayar, logo) tidak ikut dihapus karena di luar cakupan database. Gate lain tidak dibuka ulang dan Fase 7 tetap dibatalkan.

Catatan PM 2026-12-25 (tindak lanjut pembersihan): atas instruksi pemilik, (1) seluruh berkas di direktori upload (`backend-agent/uploads`, 68 berkas ±3,8 MB — gambar soal & bukti bayar) dihapus; logo branding yang dirujuk `app_settings` ikut terhapus sehingga tampilan kembali ke inisial bawaan sampai logo diunggah ulang; (2) akun users `qa_e2e_admin`, `n8n_research`, dan `mama` dihapus beserta `user_roles`-nya — tersisa satu akun **`admin`** (role `admin`) agar pemilik tetap dapat login. Terverifikasi: `contributors` berisi 1 baris, endpoint login merespons normal, situs BO/Tryout 200.
