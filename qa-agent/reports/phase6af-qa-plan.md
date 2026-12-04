# Fase 6af — QA Plan (QA-48)

**Tanggal:** 2026-12-04 · **Owner:** qa-agent · **Status:** PLANNING ONLY — tidak ada eksekusi test yang diklaim di dokumen ini.
**Sumber:** `pm-agent/tasks/phase6af-backlog.md`, `pm-agent/tasks/handoff-QA48.md`, Keputusan PM 2026-12-04 (poin 1–6, final).
**Dependency:** BE-51, FE-48, TRY-26. **RBAC names:** penamaan final dikunci saat migrasi setelah QA review; skenario di bawah memakai kode usulan (`bimbel_tutor.manage`, `bimbel_room.manage`, `bimbel_schedule.manage`, `bimbel_billing.manage`, `bimbel_payout.manage`, `program_belajar.manage`, `tryouts.manage`, `mapels.manage`) — substitusi nama aktual wajib mencerminkan keputusan migrasi.
**Non-overlapping:** file ini hanya plan QA; tidak mengubah production code atau test. Implementasi backend/frontend berjalan paralel.

---

## A. Skenario Fitur Major — Bimbingan Belajar

### Reuse master (tidak ada duplikasi)
- **Q6AF-01** Siswa existing `#/bimbel/siswa` (`PesertaManagement.jsx`, `/api/v1/participants`, tabel `siswa`+`prospektus`) dipakai untuk enrollment; tidak ada master siswa baru (tidak ada tabel/form baru).
- **Q6AF-02** Paket existing `#/bimbel/program-belajar` (`/api/v1/program-belajar`, `program_belajar`+`program_belajar_schedules`) dipakai; tidak ada master paket baru; `biaya` existing dipetakan ke tagihan `upfront`, bukan diduplikasi buta (audit `biaya` terdokumentasi).
- **Q6AF-03** `program_belajar_schedules` recurring dipakai sebagai template jadwal bila memungkinkan; template tidak menjadi sesi tanggal tanpa konversi.

### Master Pengajar/Tentor & Ruang Kelas
- **Q6AF-04** CRUD Pengajar/Tentor: nama, kontak, `fee_mode=flat_monthly|per_session`, `fee_amount`, status aktif. Default `fee_mode=flat_monthly`.
- **Q6AF-05** CRUD Ruang Kelas: nama, kapasitas, lokasi, jadwal ketersediaan ruang; capacity > 0.
- **Q6AF-06** Pengajar boleh mengajar multi paket/mapel dan muncul di beberapa sesi selama tidak bentrok (Q PM-4); satu paket bisa multi-mapel (`program_belajar_mapel` many-to-many).

### Paket & enrollment
- **Q6AF-07** Paket sesuai jenjang (`jenjang_id`); satu paket bisa multi-mapel; satu siswa biasanya hanya 1 paket aktif; multi-paket hanya **admin override** (tercatat + audit).
- **Q6AF-08** Enrollment siswa ke paket + pengajar; validasi jenjang siswa vs paket; validasi paket aktif; enrollment duplikat ditolak.

### Jadwal/sesi belajar
- **Q6AF-09** Sesi mencatat tepat satu pengajar + siswa + paket + ruang + tanggal/waktu; tidak ada multi pengajar per sesi.
- **Q6AF-10** Konflik pengajar ditolak (overlap waktu pengajar lain).
- **Q6AF-11** Konflik siswa ditolak (siswa sudah terjadwal di sesi lain overlap).
- **Q6AF-12** Konflik ruang ditolak (ruang terisi overlap).
- **Q6AF-13** Ruang harus cocok jadwal (ruang aktif, tersedia pada waktu sesi); ruang tidak aktif/terbooking ditolak.
- **Q6AF-14** Cek kapasitas ruang sebelum simpan; tolak overbooking (jumlah siswa sesi > kapasitas ruang).
- **Q6AF-15** Sesi dibatalkan/reschedule dicatat status; reschedule memvalidasi ulang konflik + kapasitas.

### Kehadiran
- **Q6AF-16** Kehadiran pengajar dan siswa per sesi tercatat; sesi terlaksana vs dibatalkan vs no-show pengajar dibedakan.
- **Q6AF-17** Sesi dibatalkan / reschedule / no-show pengajar **tidak** dihitung sebagai sesi terlaksana untuk payroll.

### Pembayaran paket (PM keputusan 1)
- **Q6AF-18** `billing_mode=monthly`: tagihan bulanan `monthly_amount`, `monthly_due_day` konfigurabel, `billing_start_date`; tanpa denda; tanpa pro-rata.
- **Q6AF-19** `billing_mode=upfront`: total `program_belajar.biaya`; bayar **full** atau **cicilan** di awal; tenor konfigurabel per paket/pengaturan (contoh total 4jt → 3x); pecah rata, sisa pembulatan masuk tenor terakhir; tanpa denda; tanpa pro-rata.
- **Q6AF-20** Cicilan hanya memecah pembayaran awal, tidak menambah tagihan; status tagihan dihitung total + pembayaran (terbuka/lunas/parsial), konsisten saat pembayaran parsial.
- **Q6AF-21** Catat pembayaran (nominal, tanggal, metode, referensi); riwayat pembayaran per tagihan/siswa; total terbayar ≤ total tagihan (kelebihan ditolak/validasi).

### Fee/gaji pengajar (PM keputusan 2)
- **Q6AF-22** Fee per pengajar `fee_mode=flat_monthly|per_session`; **default `flat_monthly`**; payout **bulanan**.
- **Q6AF-23** `per_session` = sesi terlaksana × rate; sesi dibatalkan/reschedule/no-show pengajar tidak dihitung.
- **Q6AF-24** Rekonsiliasi payout berdasarkan sesi terlaksana (daftar sesi masuk hitungan + sesi dikecualikan); status payout; riwayat pembayaran payout; laporan rekonsiliasi.

### Laporan admin
- **Q6AF-25** Laporan tagihan siswa; laporan pembayaran siswa; laporan payout pengajar; konsisten dengan data sumber; export bila tersedia.

---

## B. Skenario Fitur Minor — Branding Settings

- **Q6AF-26** Satu section **Branding** tambahan di **Pengaturan Umum** `#/mapels`; bukan halaman baru; tidak menyentuh section rekening/mapel.
- **Q6AF-27** Admin upload **logo CMS** + isi **nama CMS**; disimpan `app_settings` key terpisah; permission admin (`mapels.manage` atau permission eksplisit final); non-admin ditolak.
- **Q6AF-28** Admin upload **logo Tryout** + isi **nama Tryout** terpisah; disimpan key `app_settings` terpisah.
- **Q6AF-29** Validasi upload: format **PNG/JPG/WebP**; **tanpa SVG**; max size server; file korup ditolak; logo medium **300x300 px**; resize/crop preview.
- **Q6AF-30** Preview logo sebelum simpan; simpan; tampil kembali setelah reload.
- **Q6AF-31** **Fallback default**: tanpa setting → nama/logo default (`Bank Soal`/`CMS Bank Soal`/`CMS Admin` logo default; `Tryout Bank Soal`); setting kosong/invalid → fallback, tidak crash.
- **Q6AF-32** CMS web memakai branding CMS: **nama CMS mengubah `<title>`, halaman login, sidebar, metadata nama app** bila tersedia; logo CMS dipakai.
- **Q6AF-33** Halaman Tryout (`tryout-agent`, nama `Tryout Bank Soal`, title) memakai branding Tryout tersimpan + fallback default (TRY-26).
- **Q6AF-34** Regresi rekening: setting rekening existing tidak berubah/rusak oleh Branding; data mapel tidak tersentuh.

---

## C. Negative & RBAC (wajib)

Permission final dikunci saat migrasi; **tidak otomatis memakai `program_belajar.manage`** (PM keputusan 5). Per permission baru `bimbel_tutor.manage`, `bimbel_room.manage`, `bimbel_schedule.manage`, `bimbel_billing.manage`, `bimbel_payout.manage`, **dan** existing `program_belajar.manage`, `tryouts.manage`, `mapels.manage`:

- **Q6AF-N01** User tanpa permission → 403 untuk read/write endpoint terkait; tidak ada data bocor.
- **Q6AF-N02** User dengan permission satu fitur (mis. `bimbel_tutor.manage`) **tidak** boleh write fitur lain (mis. schedule/billing/payout) → 403.
- **Q6AF-N03** `program_belajar.manage` saja **tidak** otomatis memberi akses bimbel billing/schedule/payout/tutor/room.
- **Q6AF-N04** `tryouts.manage` (siswa) saja tidak memberi akses bimbel feature baru.
- **Q6AF-N05** Branding upload/save hanya admin permission; non-admin/readonly → 403.
- **Q6AF-N06** Non-authenticated → 401.
- **Q6AF-N07** API negative: payload invalid, field wajib hilang, tipe salah, ID tidak ada → 400/404; tidak ada partial write; response tidak membocorkan stack/internal.
- **Q6AF-N08** Billing negative: `monthly_amount` ≤0, `monthly_due_day` di luar 1–28/31 sesuai aturan, `billing_start_date` invalid, tenor ≤0, total cicilan ≠ total tagihan, pembayaran melebihi sisa, denda/pro-rata field ditolak/diabaikan → validasi error.
- **Q6AF-N09** Payroll negative: rate negatif, sesi non-terlaksana masuk perhitungan, double payout periode sama → ditolak.
- **Q6AF-N10** Schedule negative (lihat Q6AF-10..15): konflik, ruang tidak cocok, overbooking, waktu invalid, double-booking → ditolak atomically.
- **Q6AF-N11** Enrollment negative: jenjang tidak cocok, paket nonaktif, duplikat enrollment, multi-paket aktif tanpa admin override → ditolak.
- **Q6AF-N12** Branding negative: SVG ditolak, file > max size, tipe non-gambar, nama kosong → validasi; fallback default saat setting invalid.

---

## D. Regression List (baseline dipertahankan; deviasi lama bukan P0/P1 baru tanpa bukti)

Wajib re-run baseline existing + non-regresi baru:
- **R-01** Kelola Siswa existing (`#/bimbel/siswa`, `/api/v1/participants`) CRUD tetap.
- **R-02** Kelola Program Belajar existing CRUD + `program_belajar_schedules` recurring tetap.
- **R-03** Pengaturan Umum `#/mapels` (`app_settings`, `settingsRoutes.js`, `mapels.manage`): section rekening + mapel tidak berubah; data rekening non-regresi.
- **R-04** RBAC existing: permission lama tidak berubah semantic; role assignment tidak rusak.
- **R-05** Tryout app existing: nama/logo fallback default bila branding belum diset; fungsi tryout tidak berubah.
- **R-06** CMS app name/logo fallback default bila branding belum diset.
- **R-07** Build: backend build, frontend build, tryout-agent build hijau.
- **R-08** OpenAPI kontrak BE-51 konsisten dengan implementasi (endpoint + schema + permission).
- **R-09** DB migration: migration up/down bersih; data existing tidak hilang; `biaya` mapping tervalidasi.
- **R-10** Fixture cleanup: test data dibuat & dibersihkan; tidak meninggalkan state; tidak menyentuh record produksi.
- **R-11** Baseline regresi suite existing (scenarios-mvp, test-cases, release-gate existing) tidak menurun.

---

## E. Required Evidence (bukti hasil test; tidak diklaim di plan ini)

Per skenario Q6AF-*: hasil PASS/FAIL + link/screenshot/log. Wajib:
- Output test run (unit/integration/API + UI), versi build, commit SHA.
- Bukti RBAC negative (401/403) per permission.
- Bukti billing kalkulasi: monthly, upfront full, upfront cicilan (termasuk pembulatan tenor terakhir), tanpa denda, tanpa pro-rata, cicilan tidak menambah tagihan.
- Bukti payroll rekonsiliasi: flat_monthly, per_session, sesi terlaksana vs dibatalkan/reschedule/no-show pengajar, status payout, riwayat.
- Bukti konflik schedule + kapasitas ruang.
- Bukti branding: upload valid/invalid (PNG/JPG/WebP, tanpa SVG, max size, 300x300), preview, simpan, reload, fallback, CMS title/login/sidebar/metadata, Tryout applied, rekening non-regresi.
- Bukti build backend/frontend/tryout + API negative + migration log + fixture cleanup log.
- Known issues list + deviasi vs baseline (dengan bukti).

---

## F. Gate Criteria (GO/NO-GO; berdasarkan Keputusan PM final 2026-12-04)

**GO** hanya jika semua terpenuhi:
1. Semua skenario Major Q6AF-01..Q6AF-25 PASS.
2. Semua skenario Minor Q6AF-26..Q6AF-34 PASS.
3. Semua Negative/RBAC Q6AF-N01..N12 PASS; explicit permissions (tidak auto `program_belajar.manage`); nama permission final tercermin di test setelah dikunci migrasi.
4. Regression R-01..R-11 PASS; baseline tidak menurun; rekening & mapel non-regresi.
5. PM decisions terverifikasi di test: billing monthly/upfront + tenor + pembulatan tenor terakhir + tanpa denda + tanpa pro-rata + cicilan tidak menambah tagihan; `monthly_amount`/`monthly_due_day`/`billing_start_date`; fee `flat_monthly|per_session` default `flat_monthly` + payout bulanan + rekonsiliasi sesi terlaksana; satu siswa 1 paket aktif + admin override multi; multi-mapel `program_belajar_mapel`; satu pengajar per sesi; konflik + ruang cocok + kapasitas; branding PNG/JPG/WebP tanpa SVG + 300x300 + max size + fallback + CMS name title/login/sidebar/metadata + Tryout terpisah.
6. Required evidence lengkap (bukti, bukan klaim).
7. Build backend/frontend/tryout hijau; OpenAPI konsisten; migration bersih; fixture cleanup bersih.

**NO-GO** bila salah satu gagal, atau ada P0/P1 baru tanpa evidence, atau regression baseline menurun, atau PM decision tidak tercermin, atau evidence tidak lengkap. Deviasi lama tidak otomatis NO-GO (lihat R-note handoff) kecuali terbukti regresi baru.

**Output gate:** `qa-agent/reports/phase6af-release-gate.md` (GO/NO-GO + ringkasan + known issues) — dibuat setelah eksekusi, bukan di plan ini.

---

## Catatan
Tidak ada eksekusi test diklaim pada dokumen ini. Plan hanya. Tidak ada perubahan production code atau test.
