# Fase 6af — Bimbel Billing/Payroll + Branding Settings

Tanggal: 2026-12-04
Owner: PM
Status: backlog (planning dicatat; implementasi belum dimulai)

## Kondisi CMS existing (hasil cek 2026-12-04)

- **Kelola Siswa** sudah ada di `#/bimbel/siswa`, komponen `PesertaManagement.jsx`, API `/api/v1/participants`, tabel `siswa` + `prospektus`. Siswa `siswa` sudah punya `program_belajar_id`, `kelas`, `jenjang_id`, `sekolah`, `wa_orang_tua`, kredensial login, dll. **Jangan buat master siswa baru.**
- **Kelola Program Belajar** sudah ada di `#/bimbel/program-belajar`, komponen `ProgramBelajarManagement.jsx`, API `/api/v1/program-belajar`, tabel `program_belajar` + `program_belajar_schedules`. Program sudah punya `name`, `kelas`, `description`, `biaya`, `jenjang_id`, dan jadwal berulang `day/start_time/end_time`. **Jangan buat master paket baru dari nol.**
- Jadwal existing hanya recurring per program, **tidak ada ruang kelas, pengajar, sesi tanggal, pendaftaran siswa per paket, kehadiran, tagihan, atau payroll**. `biaya` existing perlu diaudit untuk dipetakan ke tagihan bulanan, bukan diduplikasi buta.
- Pengaturan Umum sudah ada di `#/mapels`, tabel `app_settings`, backend `settingsRoutes.js`, permission `mapels.manage`, termasuk section rekening. **Branding baru menjadi section tambahan, bukan halaman baru.**
- Nama/logo CMS saat ini hardcoded (`Bank Soal`, `CMS Bank Soal`, `CMS Admin`, logo UI default); nama/logo Tryout saat ini hardcoded (`Tryout Bank Soal`, title `Tryout Bank Soal`) di `tryout-agent`.
- Agen tercatat: `pm-agent`, `backend-agent`, `frontend-agent`, `tryout-agent`, `qa-agent`.

## Fitur Major — Bimbingan Belajar

Flow yang dikunci untuk breakdown:

1. Reuse **Kelola Siswa** + **Kelola Program Belajar**.
2. Tambah master **Pengajar/Tentor** dan **Ruang Kelas**.
3. Tambah **pendaftaran/enrollment** siswa ke paket belajar (sesuai jenjang) + pengajar; satu siswa biasanya hanya 1 paket aktif; satu paket bisa berisi lebih dari 1 mata pelajaran.
4. Tambah **jadwal/sesi belajar**: satu pengajar per sesi + siswa + paket + ruang + tanggal/waktu; validasi konflik pengajar, siswa, ruang; ruang harus cocok jadwal; **cek kapasitas ruang**. Existing `program_belajar_schedules` recurring dipakai sebagai template bila memungkinkan.
5. Catat **kehadiran** pengajar & siswa per sesi.
6. **Pembayaran paket**: paket `billing_mode = monthly | upfront`. **Monthly**: tagihan bulanan nominal `monthly_amount`, `monthly_due_day` konfigurabel + `billing_start_date`. **Upfront**: total `program_belajar.biaya`, bayar **full** atau **cicilan** di awal; jumlah tenor konfigurabel per paket/pengaturan (contoh total 4 jt bisa 3x), pecah rata sisa pembulatan masuk tenor terakhir. **Tidak ada denda. Tidak ada pro-rata.** Status tagihan dihitung total + pembayaran; cicilan hanya memecah pembayaran awal, bukan menambah tagihan.
7. **Fee/gaji pengajar bulanan**: `fee_mode = flat_monthly | per_session`; **default `flat_monthly`**; payout bulanan; **rekonsiliasi berdasarkan sesi terlaksana**; `per_session` = sesi terlaksana × rate; sesi dibatalkan/reschedule/no-show pengajar tidak dihitung; status payout; riwayat pembayaran + laporan rekonsiliasi.
8. Laporan admin: tagihan siswa, pembayaran siswa, payout pengajar.

## Fitur Minor — Branding Settings

1. Di **Pengaturan Umum** tambah section **Branding**.
2. Admin upload **logo CMS** + isi **nama CMS**.
3. Admin upload **logo Tryout** + isi **nama Tryout**.
4. Simpan ke `app_settings` key terpisah; upload file; validasi tipe ukuran; preview; fallback default.
5. CMS web memakai branding CMS; halaman tryout memakai branding Tryout; tidak mengubah data rekening/mapel. Logo medium 300x300 px; CMS name mengubah title/login/sidebar/metadata; fallback default.

## Acceptance criteria

### Major
- [ ] Siswa & paket existing tetap dipakai; tidak ada duplikasi master.
- [ ] Paket sesuai jenjang; satu paket bisa multi-mapel; satu siswa biasanya 1 paket aktif; pengajar & ruang terkelola.
- [ ] Jadwal sesi mencatat satu pengajar+siswa+paket+ruang+waktu; mencegah konflik + ruang tak cocok + overbooking kapasitas ruang.
- [ ] Kehadiran tercatat per sesi.
- [ ] Opsi paket `monthly` nominal `monthly_amount` + `monthly_due_day` + `billing_start_date` **atau** `upfront` total `program_belajar.biaya` full/cicilan di awal; tenor konfigurabel; **tanpa denda; tanpa pro-rata**.
- [ ] Fee/gaji pengajar bulanan otomatis + status payout + riwayat + rekonsiliasi sesi terlaksana; `fee_mode = flat_monthly | per_session`; default `flat_monthly`.
- [ ] Laporan admin.
- [ ] RBAC eksplisit per fitur (tidak otomatis memakai `program_belajar.manage` tanpa keputusan).

### Minor
- [ ] Satu section Branding di Pengaturan Umum.
- [ ] Upload logo + nama untuk CMS dan Tryout; preview; simpan; fallback default.
- [ ] CMS + Tryout membaca branding tersimpan; permission admin; regresi tidak menyentuh rekening.

## Breakdown

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| PM-36 | PM | P1 | done | - | Kondisi existing dicatat; flow & breakdown; handoff diterbitkan |
| BE-51 | Backend | P0 | backlog | PM-36 | Audit existing; schema; API; konflik; billing; payroll; branding storage/upload; RBAC; OpenAPI |
| FE-48 | Frontend | P0 | backlog | BE-51 (kontrak) | UI Manajemen Bimbel baru reuse siswa/paket; jadwal; kehadiran; billing; payroll; section Branding |
| TRY-26 | Tryout | P1 | backlog | BE-51, FE-48 | Terapkan logo+nama Tryout dari branding; fallback default; non-regresi |
| QA-48 | QA | P0 | backlog | BE-51, FE-48, TRY-26 | Skenario major+minor; regresi; bukti; gate |

Tidak ada pertanyaan blocking untuk mencatat ke board.

## Keputusan PM 2026-12-04 (jawaban pemilik)

1. **Pembayaran paket**: `billing_mode = monthly | upfront`. **Monthly**: `monthly_amount`, `monthly_due_day`, `billing_start_date`. **Upfront**: total `program_belajar.biaya`, full atau cicilan di awal; jumlah tenor konfigurabel; pecah rata + sisa pembulatan tenor terakhir. **Tidak ada denda. Tidak ada pro-rata.** Cicilan tidak menambah tagihan.
2. **Fee pengajar**: konfigurasi per pengajar `fee_mode = flat_monthly | per_session`. **Default `flat_monthly`.** Payout **bulanan**; **rekonsiliasi berdasarkan sesi terlaksana**; `per_session` = sesi terlaksana × rate; sesi dibatalkan/reschedule/no-show pengajar tidak dihitung.
3. **Satu siswa biasanya hanya 1 paket aktif; exception multi-paket hanya admin override.** Satu paket bisa berisi **lebih dari 1 mata pelajaran** (`program_belajar_mapel` many-to-many; existing `program_belajar` belum link mapel). **Cek kapasitas ruang** sebelum simpan sesi; tolak overbooking.
4. **Satu pengajar per sesi.** Tidak ada multi pengajar per sesi. Pengajar boleh mengajar multi paket/mapel dan muncul di beberapa sesi selama tidak bentrok.
5. **RBAC**: buat permission eksplisit, tidak otomatis `program_belajar.manage`. Usulan kode: `bimbel_tutor.manage`, `bimbel_room.manage`, `bimbel_schedule.manage`, `bimbel_billing.manage`, `bimbel_payout.manage`; paket existing `program_belajar.manage`; siswa existing `tryouts.manage`. Final nama dikunci saat migrasi setelah QA review.
6. **Branding**: logo **medium 300x300 px** cukup. Format **PNG/JPG/WebP**; max size server; resize/crop preview; fallback default; **tanpa SVG**. **CMS name** mengubah `<title>`, login, sidebar, dan metadata nama app bila tersedia. Tryout name/logo terpisah untuk halaman Tryout.

## Pertanyaan masih terbuka non-blocking
Tidak ada. Keputusan final di atas siap diimplementasikan.
