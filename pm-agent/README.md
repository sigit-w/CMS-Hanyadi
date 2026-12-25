# PM Agent — Project Manager

## Fungsi

Memecah pekerjaan menjadi task, menentukan prioritas dan dependency, memantau progres, serta mengatur alur serah terima antar agent.

## File yang dikelola

| File | Fungsi |
|---|---|
| `tasks/phase3-backlog.md` | Indeks backlog dan aturan prioritas Fase 3 |
| `tasks/phase6-backlog.md` | Backlog & AC Fase 6: manajemen role + login CMS/tryout |
| `tasks/handoff-template.md` | Format serah terima antar agent |
| `tasks/handoff-BE13-17.md` | Serah terima PM→Backend Fase 6 |
| `tasks/handoff-FE10-13.md` | Serah terima PM→Frontend Fase 6 |
| `tasks/handoff-TRY04-06.md` | Serah terima PM→Tryout Fase 6 |
| `tasks/handoff-QA11-14.md` | Serah terima PM→QA Fase 6 |
| `tasks/phase6g-backlog.md` | Backlog & AC Fase 6g: manajemen tryout |
| `tasks/phase6j-backlog.md` | Backlog & AC Fase 6j: penyederhanaan soal & pagination |
| `tasks/phase6l-backlog.md` | Requirement & AC draft Fase 6l: Lembar Soal |
| `tasks/phase6n-backlog.md` | Requirement, keputusan, & AC Fase 6n: Manajemen Bimbel |
| `tasks/handoff-BE31.md` | Serah terima PM→Backend Fase 6n: verifikasi kontrak & dokumentasi |
| `tasks/handoff-FE28.md` | Serah terima PM→Frontend Fase 6n: grup/menu/rute Manajemen Bimbel |
| `tasks/handoff-QA28.md` | Serah terima PM→QA Fase 6n: marker, skenario navigasi, regresi |
| `tasks/phase6o-backlog.md` | Requirement, keputusan, & AC Fase 6o: alur Buat Tryout & Peserta Umum |
| `tasks/handoff-BE32.md` | Serah terima PM→Backend Fase 6o: migrasi, participant umum, jadwal & lembar, auth |
| `tasks/handoff-FE29.md` | Serah terima PM→Frontend Fase 6o: form Buat Tryout & popup Peserta Umum |
| `tasks/handoff-TRY12.md` | Serah terima PM→Tryout Fase 6o: login Nama + PIN |
| `tasks/handoff-QA29.md` | Serah terima PM→QA Fase 6o: review ADR, U-01..U-10, regresi, gate REL-17 |
| `tasks/handoff-BE25-PRES02.md` | Serah terima PM→Backend/Presentation Fase 6j |
| `tasks/handoff-FE21-TRY10.md` | Serah terima PM→Frontend/Tryout Fase 6j |
| `tasks/handoff-QA22-REL10.md` | Serah terima PM→QA/PM Fase 6j |
| `progress/status-board.md` | Papan status seluruh task Fase 3–6 |
| `decisions/adr-template.md` | Template log keputusan |
| `decisions/ADR-001-auth-role.md` | Keputusan auth, model role, dan perubahan schema Fase 6 |
| `decisions/ADR-002-manajemen-tryout.md` | Keputusan model data & enforcement Manajemen Tryout |
| `decisions/ADR-004-penyederhanaan-soal.md` | Keputusan status approved, versi nonaktif, dan pagination Fase 6j |
| `decisions/ADR-006-manajemen-bimbel.md` | Keputusan grup menu, rute, dan permission Manajemen Bimbel Fase 6n |
| `decisions/ADR-007-peserta-umum-tryout.md` | Keputusan alur Buat Tryout, lembar soal, Peserta Umum, PIN, dan login Fase 6o |
| `tasks/phase6p-backlog.md` | Requirement, keputusan, & AC Fase 6p: peserta tryout, detail, hapus relasi, & Prospektus |
| `tasks/handoff-BE33.md` | Serah terima PM→Backend Fase 6p: migrasi 023, endpoint hapus relasi & prospektus |
| `tasks/handoff-FE30.md` | Serah terima PM→Frontend Fase 6p: picker siswa, detail baris, trash icon, & halaman Prospektus |
| `tasks/handoff-TRY13.md` | Serah terima PM→Tryout Fase 6p: verifikasi non-regresi login |
| `tasks/handoff-QA30.md` | Serah terima PM→QA Fase 6p: PR-01..PR-08, regresi, & gate REL-18 |
| `decisions/ADR-008-peserta-tryout-dan-prospektus.md` | Keputusan Default peserta, picker, detail, hapus relasi, & status prospek Fase 6p |
| `tasks/phase6q-backlog.md` | Requirement, keputusan, & AC Fase 6q: kelola peserta dari Daftar Tryout |
| `tasks/handoff-BE34.md` | Serah terima PM→Backend Fase 6q: endpoint lampir peserta ke tryout tersimpan |
| `tasks/handoff-FE31.md` | Serah terima PM→Frontend Fase 6q: hapus helper text & popup Kelola Peserta A/B |
| `tasks/handoff-QA31.md` | Serah terima PM→QA Fase 6q: QP-01..QP-05, regresi, & gate REL-19 |
| `decisions/ADR-009-kelola-peserta-tryout.md` | Keputusan popup Kelola Peserta, target draft/manage, & endpoint attach Fase 6q |
| `tasks/phase6t-backlog.md` | Requirement, keputusan, & AC Fase 6t: tryout multi-mapel & alur peserta |
| `tasks/handoff-BE39.md` | Serah terima PM→Backend Fase 6t: migrasi 029 & API multi-mapel |
| `tasks/handoff-FE36.md` | Serah terima PM→Frontend Fase 6t: form mapel, lembar soal, & picker siswa |
| `tasks/handoff-TRY18.md` | Serah terima PM→Tryout Fase 6t: toast violation & submit global |
| `tasks/handoff-PRES06.md` | Serah terima PM→Presentasi Fase 6t: submit-all & payload violation |
| `tasks/handoff-QA36.md` | Serah terima PM→QA Fase 6t: verifikasi R1–R5 & gate REL-26 |
| `tasks/handoff-DOC07.md` | Serah terima PM→Dokumentasi Fase 6t: arsitektur multi-mapel |
| `tasks/handoff-REL26.md` | Serah terima PM→Release Fase 6t: backup, deploy, & smoke test |
| `decisions/ADR-016-tryout-multi-mapel-dan-alur-peserta.md` | Keputusan multi-mapel, lembar soal, notifikasi, submit global, & picker siswa |
| `tasks/phase6u-backlog.md` | Requirement, keputusan, & AC Fase 6u: tryout bersesi, laporan, & lanjutan sesi |
| `tasks/handoff-BE40.md` | Serah terima PM→Backend Fase 6u: migrasi `030`, API sesi, & ekspor |
| `tasks/handoff-FE37.md` | Serah terima PM→Frontend Fase 6u: form sesi, prospektus, & laporan |
| `tasks/handoff-TRY19.md` | Serah terima PM→Tryout Fase 6u: tab sesi & lanjut/keluar |
| `tasks/handoff-PRES07.md` | Serah terima PM→Presentasi Fase 6u: soal per sesi & deadline |
| `tasks/handoff-QA37.md` | Serah terima PM→QA Fase 6u: verifikasi R1–R11 & gate REL-27 |
| `tasks/handoff-DOC08.md` | Serah terima PM→Dokumentasi Fase 6u: arsitektur & ekspor |
| `tasks/handoff-REL27.md` | Serah terima PM→Release Fase 6u: backup, deploy, & smoke test |
| `decisions/ADR-017-tryout-bersesi-dan-laporan.md` | Keputusan induk–sesi, prospektus, status, laporan, ekspor, & lanjutan sesi |
| `tasks/phase6v-backlog.md` | Requirement, keputusan, & AC Fase 6v: filter dan format laporan tryout |
| `tasks/handoff-BE41.md` | Serah terima PM→Backend Fase 6v: `search` sesi & filter `tryout_name` ekspor |
| `tasks/handoff-FE38.md` | Serah terima PM→Frontend Fase 6v: hapus section, filter sesi, & unduh berfilter |
| `tasks/handoff-QA38.md` | Serah terima PM→QA Fase 6v: `Q6V-01…Q6V-04` & regresi `REL-24…REL-27` |
| `tasks/handoff-DOC09.md` | Serah terima PM→Dokumentasi Fase 6v: README/OpenAPI & arsitektur filter |
| `tasks/handoff-REL28.md` | Serah terima PM→Release Fase 6v: rollback `REL-27`, deploy, & smoke test |
| `decisions/ADR-018-filter-dan-format-laporan-tryout.md` | Keputusan filter sesi, filter nama tryout, ekspor, & format laporan Fase 6v |
| `tasks/phase6w-backlog.md` | Requirement, keputusan, AC, & breakdown Fase 6w: laporan tryout, jenjang pendidikan, & kredensial peserta |
| `decisions/ADR-019-laporan-jenjang-dan-kredensial-peserta.md` | Keputusan hapus teks XLSX, dropdown React/popup tryout, `WAKTU` Jakarta, jenjang, username login, & kredensial WA |
| `tasks/phase6x-backlog.md` | Requirement, AC, & breakdown Fase 6x: edit tryout & unduh soal PDF |
| `decisions/ADR-020-edit-tryout-dan-ekspor-soal-pdf.md` | Keputusan akar masalah edit tryout, endpoint update, & dua ekspor ZIP berisi PDF |
| `tasks/phase6y-backlog.md` | Requirement, AC, & breakdown Fase 6y: grouping tryout, URL sesi, & validasi lembar soal |
| `decisions/ADR-021-flow-tryout-grouping-dan-url-sesi.md` | Keputusan accepted grouping tryout, URL canonical per sesi, & jawaban Q1–Q5 |
| `tasks/phase6z-backlog.md` | Requirement, AC, & breakdown Fase 6z: pemakaian soal, import CSV/XLSX, copy kredensial, & Peserta Umum |
| `decisions/ADR-022-daftar-soal-impor-csv-xlsx-dan-peserta-umum.md` | Keputusan accepted daftar soal, import CSV/XLSX tanpa payload, template, copy kredensial, & jawaban Q1–Q6 |
| `tasks/phase6aa-backlog.md` | Requirement, AC, & breakdown Fase 6aa: jenjang pendidikan di soal, lembar, tryout, & program belajar |
| `decisions/ADR-023-jenjang-pendidikan-soal-lembar-tryout-program.md` | Keputusan accepted backfill `SD`, kode lembar `LS-[mapel]-[jenjang]-[mmyy]`, slug tryout auto, & isolasi `REL-33` |
| `tasks/handoff-BE46.md` | Serah terima PM→Backend Fase 6aa: migrasi `034`, API soal/import/lembar/tryout/program, & OpenAPI |
| `tasks/handoff-FE43.md` | Serah terima PM→Frontend Fase 6aa: form/filter soal, flow lembar & tryout, tabel tryout, & program belajar |
| `tasks/handoff-TRY23.md` | Serah terima PM→Tryout Fase 6aa: verifikasi non-regresi login, URL sesi, submit, & laporan |
| `tasks/handoff-QA43.md` | Serah terima PM→QA Fase 6aa: marker baru, skenario `Q6AA-01…Q6AA-08`, regresi, & cleanup |
| `tasks/handoff-DOC14.md` | Serah terima PM→Dokumentasi Fase 6aa: template CSV/XLSX, OpenAPI, README, & laporan sistem |
| `tasks/phase6ac-backlog.md` | Requirement, keputusan, AC, & breakdown Fase 6ac: flow manajemen soal, tab, need review, pagination, & notifikasi |
| `decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md` | Keputusan accepted tipe `true_false_single`, tab soal/lembar, draft manual `need_review`, pagination per halaman, & pop-up |
| `tasks/handoff-BE48.md` | Serah terima PM→Backend Fase 6ac: tipe soal, draft manual, filter `usage`/`name`, & OpenAPI |
| `tasks/handoff-FE45.md` | Serah terima PM→Frontend Fase 6ac: tab, filter, pagination selector, & toast/modal CMS |
| `tasks/handoff-TRY24.md` | Serah terima PM→Tryout Fase 6ac: modal konfirmasi, tipe baru, & bump aset |
| `tasks/handoff-N8N02.md` | Serah terima PM→n8n Fase 6ac: prompt tipe baru & source manual vs n8n |
| `tasks/handoff-QA45.md` | Serah terima PM→QA Fase 6ac: `Q6AC-01…Q6AC-10`, regresi, & cleanup |
| `tasks/handoff-DOC16.md` | Serah terima PM→Dokumentasi Fase 6ac: template, OpenAPI, README, & laporan sistem |
| `tasks/handoff-REL35.md` | Serah terima PM→Release Fase 6ac: backup, deploy, smoke test, & gate |
| `tasks/phase6ad-backlog.md` | Requirement, keputusan, AC, & breakdown Fase 6ad: detail pemilih soal, unduh PDF lembar, & perapian PDF |
| `decisions/ADR-025-detail-pemilihan-soal-dan-ekspor-pdf-lembar.md` | Keputusan accepted ringkasan picker, PDF lembar soal tanpa kunci, & layout PDF bersama |
| `tasks/handoff-BE49.md` | Serah terima PM→Backend Fase 6ad: picker `usage_count`, endpoint PDF, & layout |
| `tasks/handoff-FE46.md` | Serah terima PM→Frontend Fase 6ad: ringkasan picker & tombol unduh per lembar |
| `tasks/handoff-QA46.md` | Serah terima PM→QA Fase 6ad: `Q6AD-01…Q6AD-08`, PDF, regresi, & cleanup |
| `tasks/handoff-DOC17.md` | Serah terima PM→Dokumentasi Fase 6ad: OpenAPI, README, laporan sistem, & status |
| `tasks/handoff-REL36.md` | Serah terima PM→Release Fase 6ad: deploy, smoke test, & gate |
| `tasks/phase6ag-backlog.md` | Backlog prioritas hasil audit produk 2026-12-22 (AUD-01…AUD-20) + quick wins TRY-27/INF-06 |
| `tasks/phase6ah-backlog.md` | Backlog Fase 6ah: rilis hasil peserta, penilaian esai, template WA (ADR-031) |
| `decisions/ADR-031-fase6ah-hasil-peserta-dan-penilaian-esai.md` | Keputusan accepted visibilitas hasil per sesi, grading manual, refresh pasca-akhir, payment gateway batal |
| `tasks/phase6ai-backlog.md` | Backlog Fase 6ai: portal orang tua read-only (ADR-032, migrasi 053) |
| `tasks/phase6aj-backlog.md` | Backlog Fase 6aj: metadata topik & analisis soal (ADR-033, migrasi 054) |
| `decisions/ADR-033-analisis-soal-dan-topik.md` | Keputusan accepted topik teks bebas, definisi analitik, daya beda sederhana |
| `tasks/phase6al-backlog.md` | Backlog Fase 6al: remedial adaptif/AUD-15 (ADR-035) |
| `decisions/ADR-035-remedial-adaptif.md` | Keputusan accepted topik lemah, rekomendasi soal belum dikerjakan, paket event remedial |
| `tasks/phase6am-backlog.md` | Backlog Fase 6am: audit log aksi sensitif/AUD-12 (ADR-036, migrasi 056) |
| `tasks/phase6an-backlog.md` | Backlog Fase 6an: code-split & rekap kehadiran/AUD-19+06 (ADR-037) |
| `tasks/phase6ao-backlog.md` | Backlog Fase 6ao: hub sesi peserta/AUD-14 (ADR-038) |
| `tasks/phase6ap-backlog.md` | Backlog Fase 6ap: stimulus bersama/AUD-17 (ADR-039, migrasi 057) |
| `tasks/phase6aq-backlog.md` | Backlog Fase 6aq: editor matematika KaTeX/AUD-04 (ADR-040) |
| `tasks/phase6ar-backlog.md` | Backlog Fase 6ar: wali multi-anak di portal/AUD-16 lanjutan (ADR-041) |
| `tasks/phase6as-backlog.md` | Backlog Fase 6as: meeting URL & feed iCal/AUD-20 lite (ADR-042, migrasi 058) |
| `tasks/phase6at-backlog.md` | Backlog Fase 6at: outbox WhatsApp/AUD-10 lanjutan (ADR-043, migrasi 059) |
| `tasks/phase6au-backlog.md` | Backlog Fase 6au: portal tutor/AUD-16 lanjutan (ADR-044, migrasi 060) |
| `tasks/phase6av-backlog.md` | Backlog Fase 6av: regresi penuh & penutupan REL-34 |
| `qa-agent/reports/phase6av-report.md` | Laporan regresi penuh 2026-12-24 (346 pass / 0 fail) |
| `tasks/phase6aw-backlog.md` | Backlog Fase 6aw: picker siswa skala ratusan |
| `tasks/phase6ax-backlog.md` | Backlog Fase 6ax: pindah menu Download ke Pengaturan Umum |
| `tasks/phase6ay-backlog.md` | Backlog Fase 6ay: isolasi cookie sesi per aplikasi (ADR-045), toggle password, WA_API_PATH |
| `tasks/phase6az-backlog.md` | Backlog Fase 6az: topik lemah per mapel + progres siswa di portal (dua kind) |
| `tasks/phase6ba-backlog.md` | Backlog Fase 6ba: pembaruan Panduan Dashboard & Dok API (PDF regenerasi) |
| `tasks/phase6bb-backlog.md` | Backlog Fase 6bb: AUD-08 dashboard beranda berbasis role + data simulasi dipertahankan |
| `tasks/phase6bc-backlog.md` | Backlog Fase 6bc: pembaruan Laporan Sistem, Dok API & Panduan (putaran 2) |
| `tasks/phase6bd-backlog.md` | Backlog Fase 6bd: AUD-09 lanjutan — draft server non-CBT + sendBeacon (ADR-046) |
| `tasks/phase6be-backlog.md` | Backlog Fase 6be: AUD-16 lanjutan — rapor PDF portal & slip fee tutor |
| `decisions/ADR-039-stimulus-soal.md` | Keputusan accepted stimulus per soal, tampil di pengerjaan/hasil/PDF |
| `decisions/ADR-037-code-split-dan-rekap-kehadiran.md` | Keputusan accepted lazy BO, aset ber-hash tryout/portal, rekap kehadiran |
| `tasks/phase6ak-backlog.md` | Backlog Fase 6ak: keamanan kredensial peserta/AUD-11 (ADR-034, migrasi 055) |

Sumber kebenaran backlog Fase 3 ada di `docs/phase3-tasks.md`; Fase 6 ada di `tasks/phase6-backlog.md`; Fase 6j ada di `tasks/phase6j-backlog.md`; Fase 6l ada di `tasks/phase6l-backlog.md`; Fase 6n ada di `tasks/phase6n-backlog.md`; Fase 6o ada di `tasks/phase6o-backlog.md`; Fase 6p ada di `tasks/phase6p-backlog.md`; Fase 6q ada di `tasks/phase6q-backlog.md`; Fase 6t ada di `tasks/phase6t-backlog.md`; Fase 6u ada di `tasks/phase6u-backlog.md`; Fase 6v ada di `tasks/phase6v-backlog.md`; Fase 6w ada di `tasks/phase6w-backlog.md`; Fase 6x ada di `tasks/phase6x-backlog.md`; Fase 6y ada di `tasks/phase6y-backlog.md`; Fase 6z ada di `tasks/phase6z-backlog.md`; Fase 6aa ada di `tasks/phase6aa-backlog.md`; Fase 6ab tercatat di status board; Fase 6ac ada di `tasks/phase6ac-backlog.md`; Fase 6ad ada di `tasks/phase6ad-backlog.md`. File di direktori ini dipakai untuk mengoperasionalkan backlog tersebut.

Fase 6o final 2026-11-24 dengan `REL-17` **GO**; bukti regresi dan keputusan rilis ada di `qa-agent/reports/phase6o-report.md` dan `qa-agent/reports/phase6o-release-gate.md`. Fase 6p final 2026-11-24 dengan `REL-18` **GO**; bukti regresi 150/150 dan keputusan rilis ada di `qa-agent/reports/phase6p-report.md` dan `qa-agent/reports/phase6p-release-gate.md`. Fase 6q final 2026-11-24 dengan `REL-19` **GO**; bukti regresi 155/155 dan keputusan rilis ada di `qa-agent/reports/phase6q-report.md` dan `qa-agent/reports/phase6q-release-gate.md`. Fase 6 ditutup 2026-11-24 dengan seluruh gate `REL-01…REL-21` GO, regresi final 169/169, dan penutup tercatat di `pm-agent/progress/status-board.md`. Fase 6t final 2026-11-24 dengan `REL-26` **GO**, regresi 21/21, commit `8507105`, dan push ke `origin/main`. Fase 6u final 2026-11-24 dengan `REL-27` **GO** secara gate QA/docs/deploy: regresi `32 tests, 32 pass, 0 fail`, `YAML OK 3.0.3 56`, dan `git diff --check` OK. Migrasi `030` sudah dijalankan, backup pre-`030` ada (187958 bytes), services sehat, baseline DB `1|1|1|2|10|1|3`. Seluruh task Fase 6u `done` dan gate `REL-27` **GO**; perubahan telah di-commit dan di-push ke `origin/main` di commit `b9f377a` — `Finalisasi Fase 6u — tryout bersesi dan tutup REL-27` — sesuai permintaan user. Fase 6v final 2026-11-24 dengan `REL-28` **GO**: QA `36 tests, 36 pass, 0 fail` (`cbt.mjs`, `tryout.mjs`, `phase6t.mjs`, `phase6u.mjs`, `phase6v.mjs`), `Q6V-01…Q6V-04` lolos, DOC `YAML OK 3.0.3 56` dan `git diff --check` OK, services active, `/health` 200, build frontend sukses, backup pre-6v `/tmp/opencode/bank_soal_db-pre6v-2026-11-24.dump` (332248 bytes), rollback ke `REL-27`, tanpa migrasi DB, baseline DB final `2|3|3|6|40|5|3`. Risiko diterima: nilai kosong mapel lain = 0 bila peserta tidak terdaftar di semua sesi; klien legacy wajib mengirim `event_id`/`eventId` yang valid. Gate `REL-01…REL-27` tetap berlaku dan tidak dibuka ulang; Fase 7 tetap dibatalkan. Seluruh perubahan telah di-commit dan di-push ke `origin/main` di commit `425ce3d` — `Finalisasi Fase 6v — filter dan format laporan tryout` — sesuai permintaan user. Fase 6w dicatat 2026-11-24 dengan `ADR-019` dan gate `REL-29`: sepuluh perubahan pada laporan tryout, jenjang pendidikan, dan kredensial peserta, dengan 2 requirement turunan (login via `username` dan filter jenjang). Seluruh pertanyaan awal dan lanjutan di `ADR-019` sudah dijawab pemilik; tidak ada pertanyaan terbuka untuk Fase 6w. Status `backlog` — PM hanya mencatat requirement dan breakdown; development, deploy, dan commit menunggu permintaan terpisah. Fase 6x dicatat 2026-11-24 dengan `ADR-020` dan gate `REL-30`: tombol `Ubah` + endpoint update tryout (akar masalah: tombol/endpoint edit memang belum ada, bukan blokiran status) serta dua unduhan PDF (soal saja dan soal + kunci). Seluruh pertanyaan di `ADR-020` sudah final: `Ubah` tersedia di semua status, permission `tryout_questions.key_export`, ekspor satu ZIP per klik berisi PDF per sesi untuk kedua varian; status `backlog`.

Fase 6w final 2026-11-24 dengan `REL-29` **GO** dan Fase 6x final 2026-11-24 dengan `REL-30` **GO**: `ADR-019`/`ADR-020` diimplementasikan, migrasi `031` (`jenjang` + seed `SD`/`SMP`/`SMA` + `username` peserta) dan `032` (`tryout_questions.key_export`) sudah dijalankan, backup pre-deploy `/tmp/opencode/bank_soal_db-pre6wx-2026-11-24.dump`, regresi penuh 194/194 (0 fail), backend/presentation `/health` OK, `git diff --check` OK, dan build frontend sukses menghasilkan `dist/assets/index-wgOfGZ4O.js` (326.65 kB, gzip 89.75 kB). Perbaikan lanjutan: helper `withQuery` null-safe mencegah error saat dipanggil tanpa parameter dan mencegah `jenjang_id=null` dikirim ke backend, label menu memakai `&` bukan `&amp;`, dan Combobox menutup opsi setelah dipilih, bisa dibuka ulang, serta meneruskan teks yang diketik. Seluruh perubahan masih di working tree dan belum di-commit/di-push; `REL-01…REL-28` tidak dibuka ulang dan Fase 7 tetap dibatalkan.

Fase 6y dicatat 2026-11-25 dengan `ADR-021` **accepted**: URL sesi membuka hanya sesi target, URL event lama ditolak jelas, tiap sesi minimal 1 lembar soal dengan `question_ids` ditolak, jadwal/CBT/peserta tetap tryout-level, dan format laporan tidak diubah. Implementasi BE/FE/TRY/DOC/QA selesai, regresi penuh 199/199 pass, 0 fail, dan `REL-31` **GO** 2026-11-25; perubahan di-commit di `38af84a` (`Finalisasi Fase 6y — grouping tryout, URL sesi, dan tutup REL-31`) dan sesi Fase 6y dinyatakan tutup.

Fase 6z dicatat 2026-11-25 dengan `ADR-022` **accepted**: Daftar Soal menampilkan jumlah pemakaian pada lembar aktif, import dibatasi CSV/XLSX dengan template valid dan tanpa payload, kredensial siswa/peserta ditampilkan berpasangan dengan tombol copy, serta `Peserta Tryout` diganti `Peserta Umum` dengan alias lama tetap redirect. Requirement R1–R8, AC, dan breakdown PM-30/BE-45/FE-42/QA-42/DOC-13/REL-32 ada di `tasks/phase6z-backlog.md`. Implementasi BE/FE/QA/DOC selesai, regresi penuh 206/206 pass dan 0 fail, build frontend sukses menghasilkan `index-C_etU5Vw.js`, backup pre-`REL-32` tersedia di `/tmp/opencode/bank_soal_db-pre032-2026-11-25.dump`, dan gate `REL-32` **GO** dengan rollback ke `REL-31`; perubahan belum di-commit. Revisi lanjutan memindahkan `Kelola Peserta` dari popup ke halaman `#/tryouts/{id}/peserta` bergaya Peserta Umum dengan form inline A/B.

Fase 6aa dicatat 2026-11-25 dengan `ADR-023` **accepted**: jenjang pendidikan ditambahkan ke soal, import/template, lembar soal, tryout, dan program belajar; kode lembar berubah menjadi `LS-[mapel]-[jenjang]-[mmyy]`; slug tryout tetap auto; kolom `Soal` di Daftar Tryout diganti `Jenjang`. Requirement R1–R8, AC, dan breakdown PM-31/BE-46/FE-43/TRY-23/QA-43/DOC-14/REL-33 ada di `tasks/phase6aa-backlog.md`. Handoff ke Backend, Frontend, Tryout, QA, dan Dokumentasi diterbitkan. Implementasi BE/FE/TRY/QA/DOC selesai, migrasi `034` terpasang setelah backup `/tmp/opencode/bank_soal_db-pre034-2026-11-25.dump`, regresi penuh 216/216 pass dan 0 fail, build frontend sukses menghasilkan `index-H1JcLzJU.js`, health API OK, dan gate `REL-33` **GO** dengan rollback ke `REL-32`; perubahan telah di-commit dan di-push.

Fase 6ab dicatat 2026-11-30 dengan provider LLM beralih ke OpenRouter karena kuota OpenAI habis. Migrasi `035`–`037` menambah `research_submissions`, `research_query_config`, dan `research_agent_usage`; halaman Need Review dan config query aktif; workflow n8n `researchAgentNeedReview` berhasil menghasilkan 2 draft `need_review`. Commit `cf67392`, `9831c83`, dan `c4bc8d0` sudah ter-push. Regresi penuh 211/228 dengan 17 deviasi lama membuat gate `REL-34` tetap **open**, bukan GO; `REL-01…REL-33` tidak dibuka ulang dan Fase 7 tetap dibatalkan.

Fase 6ac dicatat 2026-11-30 dengan `ADR-024` **accepted**: tambah tipe `true_false_single` tanpa mengganti `true_false` multi, tab Buat/Daftar Soal, sub-tab pemakaian soal, draft manual masuk `need_review`, tab Buat/Daftar Lembar Soal, filter nama/jenjang/mapel, pagination per halaman, dan notifikasi pop-up di CMS/tryout. Requirement R1–R9, AC, breakdown PM-33/BE-48/FE-45/TRY-24/N8N-02/QA-45/DOC-16/REL-35 ada di `tasks/phase6ac-backlog.md`; tujuh handoff sudah diterbitkan. Fase 6ac telah dirilis: QA `Q6AC` 10/10 dan regresi 222/238 (16 deviasi lama); pemilik menerima deviasi tersebut, workflow n8n dipublish ulang, dan gate `REL-35` **GO** dengan rollback ke `REL-34`, yang tetap open sampai deviasi lama ditutup.

Fase 6ad dicatat 2026-11-30 dengan `ADR-025` **accepted**: saat Buat Lembar Soal, pemilih soal menampilkan ringkasan seperti Daftar Soal (`Esai · medium · kunci: ada · sumber: manual · pemakaian: 0 lembar aktif`), setiap baris lembar soal mendapat tombol unduh PDF, dan semua PDF hasil download (`soal` dan `soal + kunci`) memakai satu normalisator layout. Requirement R1–R8, AC, breakdown PM-34/BE-49/FE-46/QA-46/DOC-17/REL-36 ada di `tasks/phase6ad-backlog.md`; lima handoff sudah diterbitkan ke Backend, Frontend, QA, Dokumentasi, dan Release. Fase 6ad telah dirilis: QA `Q6AD-01…Q6AD-08` 8/8, regresi penuh 230/246 dengan 16 deviasi lama dan 0 P0/P1 baru, build/deploy sukses, smoke test 8/8, dan gate `REL-36` **GO** 2026-11-30. `REL-35` tetap GO, `REL-34` tetap open, gate lama tidak dibuka ulang, dan Fase 7 tetap dibatalkan. Tidak ada handoff ke Tryout atau n8n karena tidak ada perubahan pada kedua area tersebut; seluruh perubahan telah di-commit dan di-push ke `origin/main`.

Fase 6ag dicatat 2026-12-22 dari audit produk `bo.hanyadi.web.id` dan `tryout.hanyadi.web.id`: backlog AUD-01…AUD-20 (P0: rilis hasil ke peserta, penilaian esai/rubrik, editor matematika, analitik butir soal, kehadiran siswa, payment gateway) ada di `tasks/phase6ag-backlog.md`. Quick wins yang dikerjakan pada batch ini: `TRY-27` (panel navigator nomor soal peserta yang sebelumnya `hidden` permanen kini tampil dengan legend & chip nomor mobile, indikator status simpan CBT, draft lokal non-CBT per username+slug+session, zoom gambar soal, aset `styles.css?v=24`/`app.js?v=33`) dan `INF-06` (meta/favicon Tryout & BO source, HSTS+CSP nginx Tryout/BO/root, landing portal `hanyadi.web.id`). Tes statis `phase6ag.mjs` 6/6 lulus dan marker `phase6ae.mjs` tersinkron; gate `REL-38` menunggu smoke runtime login peserta dari QA-49. Dashboard beranda (AUD-08) dan template WA (AUD-10) tercatat ready untuk rilis FE berikutnya agar tidak ikut meng-deploy perubahan working tree yang belum ter-commit. `REL-34` tetap open dan Fase 7 tetap dibatalkan.

Fase 6ah dikerjakan dan ter-deploy 2026-12-22 sesuai instruksi pemilik melanjutkan Fase 2 audit dengan payment gateway diskip (AUD-07 batal, ADR-031): migrasi `052` (visibilitas hasil per sesi + `grading_status`/`grade_note` + permission `tryout_grading.manage`), `PATCH /tryouts/:id/result-visibility`, API `tryout-gradings`, esai berstatus `pending` sampai dinilai manual, `GET /presentation/result` tergerbang level untuk peserta, halaman Penilaian Esai, dialog Atur Hasil, panel Hasil Tryout peserta (`app.js?v=34`), dan template WA pada salin kredensial. QA-50: integrasi `phase6ah.mjs` 5/5 (akun admin QA sementara, dibersihkan setelah tes) + regresi terkait lulus; suite yang menggeser jadwal tryout aktif tidak dijalankan di DB live, sehingga `REL-39` GO terbatas. Perubahan belum di-commit/push.

Fase 6ai dikerjakan setelah Fase 6ag–6ah di-commit (`9d8dbee`): portal orang tua read-only di `portal.hanyadi.web.id` (folder `parent-agent/`, router backend `parentRoutes.js`, login sesi-netral dengan klaim `parent.read`, migrasi `053` pelonggaran constraint sesi portal dari temuan QA-51). DNS portal oleh pemilik terkonfirmasi resolve dan portal publik merespons 200 per 2026-12-23. QA-51 lulus termasuk integrasi penuh (akun QA sementara dibersihkan); `REL-40` GO. Masih terbuka: smoke sesi `REL-38`/QA-49, regresi penuh di staging, dan sisa backlog Fase 2 (analitik butir soal AUD-05, editor matematika AUD-04, WA API AUD-10 lanjutan, keamanan kredensial AUD-11, audit log AUD-12, hub sesi AUD-14, remedial AUD-15, portal tutor/wali multi-anak dari AUD-16).

Fase 6aj dikerjakan dan ter-deploy 2026-12-23 (AUD-05): migrasi `054` kolom `questions.topic`, field Topik pada form manual/edit/import (kolom opsional `topik`), endpoint `GET /reports/question-analysis[/:id]` (akurasi dari submission dinilai, pemakaian lembar aktif, daya beda sederhana, distribusi pengecoh), dan halaman Analisis Soal di BO. QA-52 lulus termasuk integrasi penuh dengan admin QA sementara yang dibersihkan; `REL-40` (portal) dan `REL-41` GO. Klarifikasi login portal (2026-12-23): yang dapat login hanya akun siswa (`jenis='siswa'`) — terverifikasi berfungsi untuk akun siswa yang ada; penolakan saat dicoba pemilik kemarin konsisten dengan DNS portal yang belum terarah pada saat itu. Sisa pending besar: AUD-04 editor matematika, AUD-11 keamanan kredensial, AUD-12 audit log, AUD-10 WA API, AUD-14 hub sesi, AUD-15 remedial (kini dapat memakai analitik+topik 6aj), portal tutor/wali multi-anak.

Fase 6ak dikerjakan dan ter-deploy 2026-12-23 (AUD-11): password/PIN awal peserta acak pada semua jalur pembuatan akun, `must_change_password` (migrasi `055`) dengan gerbang ganti password di Tryout dan Portal serta penegakan di presentation service, penghapusan salinan plain setelah ganti sendiri, dan anti-bot pendaftaran publik (honeypot + timing + Turnstile opsional via env). QA-53 lulus termasuk integrasi penuh; `participants.mjs` P-09 diperbarui ke perilaku baru; `REL-42` GO. Akun siswa existing akan diminta mengganti password pada login pertama berikutnya. Sisa pending besar: AUD-15 remedial (fondasi topik/analitik sudah ada), AUD-04 editor matematika, AUD-12 audit log, AUD-10 WA API, AUD-14 hub sesi, portal tutor/wali multi-anak, smoke `REL-38`, regresi penuh di staging, `REL-34` lama.

Fase 6al dikerjakan dan ter-deploy 2026-12-23 (AUD-15): service `remedial.js` menghitung topik lemah dari submission dinilai dan membuat paket tryout remedial per peserta (admin dari Progres Siswa, peserta sendiri dari portal); QA-54 lulus termasuk integrasi paket dapat dikerjakan; `REL-43` GO. Audit log (AUD-12) dikerjakan berikutnya sebagai Fase 6am pada sesi yang sama.

Fase 6am dikerjakan dan ter-deploy 2026-12-23 (AUD-12): tabel append-only `audit_logs` (migrasi `056`) dengan helper `logAudit` pada diskon/pembayaran/payout, registrasi tryout, approve draft, reset & ganti password, dan update permission role; `GET /audit-logs` tergerbang `reports.read` plus halaman Log Aktivitas. QA-55 lulus termasuk integrasi; `REL-44` GO. Masih pending: AUD-04 editor matematika, AUD-10 WA API (butuh provider), AUD-14 hub sesi, AUD-17 stimulus, AUD-19 code-split, AUD-20 kalender/video (butuh kredensial), portal tutor/wali multi-anak, multi-cabang (keputusan bila >1), smoke `REL-38`, regresi penuh di staging, `REL-34` lama.

Fase 6an dikerjakan dan ter-deploy 2026-12-23 (AUD-19 + AUD-06 residual): BO di-code-split per halaman (entry 59 KB + vendor + chunk halaman), aset Tryout/Portal kini dibangun ber-hash ke `dist/` dan disajikan nginx dengan cache immutable (perubahan source wajib `npm run build` — lihat README `tryout-agent/`/`parent-agent/`), dan endpoint rekap kehadiran siswa dengan kartu di Sesi & Jadwal BO. QA-56 lulus termasuk integrasi rekap; `REL-45` GO.

Fase 6ao dikerjakan dan ter-deploy 2026-12-23 (AUD-14): login hub sesi-netral peserta, daftar sesi terikat, bind sesi yang menerbitkan sesi terikat slug, dan halaman utama Tryout tanpa slug menjadi hub sesi — alur tautan slug per sesi tidak berubah. QA-57 lulus termasuk integrasi hub→bind→presentation; `REL-46` GO.

Fase 6ap dikerjakan dan ter-deploy 2026-12-23 (AUD-17): kolom `questions.stimulus` (migrasi `057`) dengan field pada form manual/edit/impor BO, blok stimulus di atas stem pada pengerjaan dan panel hasil Tryout, serta stimulus tercetak pada PDF. QA-58 lulus termasuk integrasi; `REL-47` GO.

Fase 6aq dikerjakan dan ter-deploy 2026-12-23 (AUD-04): rumus LaTeX `$…$`/`$$…$$` pada teks soal di-render KaTeX di BO (komponen `MathText`, pratinjau + tombol sisip pada form manual/edit) dan di Tryout memakai vendor lokal self-hosted; PDF tetap menampilkan sumber LaTeX pada v1. Sekalian deps BO yang sebelumnya ad-hoc (`lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`) dicatat permanen di `package.json`. QA-59 lulus; `REL-48` GO.

Fase 6ar dikerjakan dan ter-deploy 2026-12-23 (AUD-16 lanjutan): portal orang tua dapat berpindah antar-anak sekeluarga (WA orang tua sama, header `x-child-id` tervalidasi server) dari satu login. QA-60 lulus termasuk integrasi; `REL-49` GO.

Fase 6as dikerjakan dan ter-deploy 2026-12-23 (AUD-20 lite): `meeting_url` per sesi bimbel (form manual BO + duplikasi + portal) dan feed iCal langganan bertoken HMAC untuk kalender keluarga, tanpa kredensial Google. QA-61 lulus termasuk integrasi ICS; `REL-50` GO. Sinkronisasi Google dua arah tetap menunggu kredensial OAuth pemilik.

Fase 6at dikerjakan dan ter-deploy 2026-12-23 (AUD-10 lanjutan): outbox WhatsApp (`notification_outbox`, migrasi `059`) dengan sender generik — dry-run sampai env `WA_API_BASE_URL`/`WA_API_TOKEN` diisi pemilik — pemicu konfirmasi registrasi & generate tagihan, endpoint daftar/proses, dan halaman Antrean WhatsApp. QA-62 lulus termasuk integrasi dry-run; `REL-51` GO untuk infrastruktur (pengiriman nyata menunggu kredensial provider).

Fase 6au dikerjakan dan ter-deploy 2026-12-23 (AUD-16 lanjutan): akun login tutor opsional (migrasi `060`, sesi `tutor_sessions` terpisah) dengan portal tutor read-only di `tutor.hanyadi.web.id` — jadwal mengajar dan payout sendiri, gerbang wajib ganti password sama seperti peserta. QA-63 lulus termasuk integrasi; `REL-52` GO dan DNS publik portal tutor terverifikasi. Sekalian `REL-38` dinyatakan selesai pada level aset+API (smoke sesi QA-49, lihat status board 6au).

Fase 6av dikerjakan 2026-12-24: regresi penuh 50 suite dijalankan di DB UAT (pemilik menyatakan data boleh ditimpa tanpa backup) — run pertama 281/65, setelah perbaikan marker/fixture/ekspektasi dan satu bug asli (`eventIdFor` tidak deterministik + penolakan `mapel_code` top-level) run terakhir **346 pass / 0 fail / 1 skipped**, sehingga `REL-34` ditutup GO. Rincian di `qa-agent/reports/phase6av-report.md`.

Fase 6aw dikerjakan dan ter-deploy 2026-12-24: daftar siswa Progres dibatasi 25 hasil server-side, ketikan picker diteruskan ke pencarian server (debounce sama), dan siswa terpilih disematkan pada pilihan — halaman tetap nyaman pada ratusan siswa. QA-65 lulus termasuk integrasi batas 25 + pencarian menemukan siswa ke-30; `REL-53` GO.

Fase 6ax dikerjakan dan ter-deploy 2026-12-24: menu Download Dok API & Download Panduan Dashboard dipindahkan dari sidebar ke kartu Dokumentasi tersendiri di halaman Pengaturan Umum, tetap digerbang `docs.read` dan endpoint yang sama (live tanpa login tetap 401). QA-66 lulus (`phase6ax.mjs` 2/2 + regresi `auth-rbac`); `REL-54` GO.

Fase 6ay dikerjakan dan ter-deploy 2026-12-25: nama cookie sesi dipisah per aplikasi (`portal_*`, `tutor_*`, `tryout_*`; BO tetap lama, ADR-045) sehingga login siswa di portal tidak lagi menimpa sesi admin di BO, tombol mata pada semua input password, dan path WA diatur via `WA_API_PATH`. QA-67 lulus termasuk integrasi kedua sesi hidup bersamaan; `REL-55` GO.

Fase 6az dikerjakan dan ter-deploy 2026-12-25: laporan Progres Siswa kini menyebut seluruh topik lemah per mapel (beberapa topik per mapel, definisi sama dengan remedial), dan portal orang tua mendapat panel Progres Belajar dengan dua kind — siswa terdaftar (enrollment aktif, laporan lengkap + extras program/kehadiran/tagihan) vs siswa tryout saja (progres tryout saja). QA-68 lulus termasuk integrasi kedua kind; `REL-56` GO.

Fase 6ba dikerjakan 2026-12-25: Panduan Dashboard dan Dok API (OpenAPI v0.5.0) diperbarui memuat fitur 6ah–6az dan kedua PDF dibuat ulang; `REL-57` GO.

Fase 6bb dikerjakan dan ter-deploy 2026-12-25: AUD-08 dashboard beranda berbasis role menjadi landing default BO (widget agregat digerbang permission per area + badge sidebar), disertai data simulasi tryout yang dipertahankan atas instruksi pemilik ("Siswa Simulasi Topik Lemah", siswa id 564) untuk melihat topik lemah per mapel secara langsung. QA-69 lulus termasuk konsistensi angka widget dengan sumbernya; `REL-58` GO.

Fase 6bc dikerjakan 2026-12-25: Laporan Sistem diperbarui menjadi 41 slide (dua slide update Fase 6ah–6bb), Panduan mendapat subbab Beranda, dan OpenAPI v0.5.1 memuat `/dashboard/summary`; kedua PDF dokumentasi dibuat ulang. `REL-59` GO.

Fase 6bd dikerjakan dan ter-deploy 2026-12-25: sisa AUD-09 ditutup — jawaban non-CBT ter-autosave ke server (migrasi `061`, endpoint drafts presentation, ADR-046) dan dapat dipulihkan lintas perangkat, plus flush `sendBeacon` saat `pagehide` untuk jawaban CBT/non-CBT yang belum terkirim. QA-70 lulus termasuk siklus draft→submit→terhapus; `REL-60` GO.

Fase 6be dikerjakan dan ter-deploy 2026-12-25: sisa AUD-16 ditutup — rapor PDF bulanan di portal orang tua (hormat visibilitas sesi; extras bimbel untuk siswa terdaftar) dan slip fee PDF per payout di portal tutor (terisolasi per tutor), keduanya dengan `Cache-Control: private, no-store` setelah temuan cache edge CDN pada PDF pertama. QA-71 lulus termasuk isolasi slip; `REL-61` GO.

## Ritme Kerja

1. Pastikan setiap task punya ID, owner, prioritas, dependency, dan acceptance criteria.
2. Update `progress/status-board.md` setiap hari kerja.
3. Untuk setiap serah terima, salin `tasks/handoff-template.md` dan isi lengkap.
4. Eskalasi blocker lebih dari 1 hari kerja lewat `decisions/adr-template.md`.
5. Di akhir Fase 3, jalankan release gate bersama QA (`PM-04`).

## Prioritas

- `P0`: wajib selesai sebelum rilis.
- `P1`: penting, boleh menyusul jika tidak menghambat P0.
- `P2`: penyiapan Fase 4.
