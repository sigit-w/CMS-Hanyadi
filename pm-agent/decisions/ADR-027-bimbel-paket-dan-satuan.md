# Decision Log — ADR-027

| Field | Isi |
|---|---|
| ID | ADR-027 |
| Tanggal | 2026-12-14 |
| Pemilik | PM / Pemilik produk |
| Status | **accepted (desain)** — keputusan terkunci; implementasi menunggu aba-aba mulai |
| Terkait | Bimbel Fase 6af (`042`–`045`), Program Belajar sesi/jadwal (`044`) |
| Keputusan | Mode global `paket`/`bulanan`; bulanan berbasis paket; snapshot tarif & komposisi; diskon terpisah |

## Konteks

Saat ini Bimbel hanya punya **satu model produk**: `program_belajar` (paket) dengan
`biaya`, `billing_mode` (`monthly|upfront`), `monthly_amount`, `monthly_due_day`,
`billing_start_date`, `upfront_installments`. Metode pembayaran per siswa
(`payment_type`: `upfront|bulanan|tenor`) dikirim saat registrasi dan disimpan di
`bimbel_enrollments` (migrasi `045`, belum di-commit). Tagihan disimpan di
`bimbel_invoices` dengan `program_id NOT NULL` dan `kind`
(`monthly|upfront_installment`); satu invoice = satu program.

Pemilik mengajukan perubahan flow major: **dua jenis Bimbel**.

1. **Model Paket** — seperti sekarang. Program Belajar = paket belajar.
   Metode tagihan hanya **Tenor** dan **Full Upfront**.
2. **Model Satuan** — biaya **per mata pelajaran**, dibayar **bulanan**.
   Satu siswa boleh mengambil banyak mapel, dan beberapa mapel digabung
   menjadi **satu billing bulanan**.

Selain itu pemilik meminta **halaman pengaturan biaya per mapel per jenjang**
(harga tiap mapel berbeda untuk SD/SMP/SMA).

Batasan: **jangan dikerjakan dulu**; catat desain dan concern.

## Keputusan yang sudah jelas dari pemilik

- D1 — `program_belajar` tetap menjadi identitas **paket**. Model satuan tidak
  memakai `program_belajar`.
- D2 — Paket: metode tagihan hanya `tenor` dan `upfront` (bulanan dihapus dari paket).
- D3 — Satuan: tarif per mapel per jenjang, ditagih bulanan, digabung dalam satu billing.
- D4 — Registrasi siswa memilih **Daftar Paket** atau **Daftar Satuan**.
- D5 — Model satuan: siswa memilih ≥ 1 mapel; total bulanan = jumlah tarif mapel
  terpilih untuk jenjang siswa.

## Rancangan data (usulan, belum final)

```
mapel_biaya
  id BIGSERIAL PK
  mapel_id  -> mapels(id)
  jenjang_id -> jenjang(id)
  monthly_amount NUMERIC(14,2) >= 0
  is_active BOOLEAN DEFAULT true
  UNIQUE (mapel_id, jenjang_id)

bimbel_satuan_enrollments
  id BIGSERIAL PK
  siswa_id -> siswa(id)
  mapel_id -> mapels(id)
  started_at DATE
  ended_at DATE NULL
  status active|paused|ended
  price_snapshot NUMERIC(14,2)   -- harga saat didaftarkan
  UNIQUE (siswa_id, mapel_id) WHERE status='active'

bimbel_invoice_items            -- rincian mapel dalam satu invoice satuan
  id BIGSERIAL PK
  invoice_id -> bimbel_invoices(id) ON DELETE CASCADE
  mapel_id -> mapels(id)
  amount NUMERIC(14,2)
```

Perubahan `bimbel_invoices`:

- `program_id` perlu **nullable** untuk invoice satuan (atau dipertahankan dan
  diisi `NULL`), dan `kind` perlu nilai baru `satuan_monthly`.
- Unik bulanan satuan tidak boleh memakai `(siswa_id, program_id, period_month)`
  karena `program_id` NULL; perlu indeks unik parsial
  `(siswa_id, period_month) WHERE kind='satuan_monthly'`.
- `enrollment_id` untuk satuan tidak menunjuk satu program; perlu kolom
  penanda model (`billing_model` di enrollment) atau tabel enrollment satuan
  terpisah.

## Rancangan UI (usulan)

- **Halaman baru "Biaya Mapel"** (di bawah Pengaturan Umum atau menu Bimbel):
  matriks mapel × jenjang, isi nominal bulanan, aktif/nonaktif. RBAC baru
  `mapel_biaya.manage` atau menumpang `mapels.manage`.
- **Program Belajar** tetap mengelola paket + sesi + jadwal + daftar mapel paket.
  Field metode tagihan dihapus dari halaman ini (hanya tenor/upfront per siswa).
- **Kelola Siswa**: pilih jenis pendaftaran **Paket** atau **Satuan**.
  - Paket → form seperti sekarang (pilih sesi, tenor/upfront, nominal auto-fill).
  - Satuan → pilih jenjang, lalu centang banyak mapel; tampilkan tarif per mapel
    dan total bulanan; tanggal mulai; sistem membuat billing bulanan gabungan.
- **Keuangan**: kolom Program/Paket untuk satuan menampilkan mis. "Satuan — 3 mapel"
  dengan detail rincian mapel di popup; filter dan ekspor XLSX ikut menyesuaikan.

## Model billing

### Paket

- `upfront`: satu invoice penuh (atau nominal override admin), seperti sekarang.
- `tenor`: N invoice dibuat saat registrasi, dibagi rata, sisa pembulatan di
  cicilan terakhir, tanpa denda/pro-rata.
- Scheduler H-7 tidak lagi membuat invoice paket.

### Satuan

- Saat registrasi: billing bulanan pertama langsung dibuat bila H-7 sudah lewat;
  jika belum, scheduler H-7 membuatnya (pola sama seperti bulanan sekarang).
- Nominal invoice = Σ `price_snapshot` mapel aktif siswa.
- Scheduler berjalan per siswa (bukan per program), idempotent per
  `(siswa_id, period_month)`.
- Rincian per mapel disimpan di `bimbel_invoice_items` agar laporan & perubahan
  harga di masa depan tetap dapat diaudit.

## Varian D — Satuan sebagai paket 1 mapel (usulan pemilik, 2026-12-14)

Pemilik mengusulkan agar **satuan tidak menjadi entitas baru**, melainkan
`program_belajar` bertipe **satuan** yang berisi **tepat 1 mapel**. Jika siswa
mengambil beberapa mapel, ia terdaftar di beberapa program satuan.

Keuntungan:

- Skema kelas/jadwal/tutor/ruang/kehadiran/payout **tidak perlu diubah**;
  setiap program satuan sudah punya sesi & jadwal sendiri.
- Enrollment, invoice, laporan, dan RBAC sebagian besar dapat dipakai ulang.
- Tidak ada duplikasi konsep “mapel” di luar `program_belajar`.

Biaya yang tetap harus dibayar:

1. **Ledakan jumlah program.** `program_belajar.kelas` hanya satu nilai, jadi
   “Matematika SD” tidak bisa melayani kelas 1–6 dalam satu baris. Pilihan:
   - satu program per mapel × jenjang × kelas (12 × N baris), atau
   - tambah rentang kelas / kelas pada sesi (perubahan skema lebih besar).
   Halaman Program Belajar perlu tab/filter **Paket** vs **Satuan**, dan
   program satuan sebaiknya dibuat otomatis dari halaman Biaya Mapel, bukan
   diketik manual satu per satu.
2. **Sumber harga ganda.** Jika `program_belajar.biaya`/`monthly_amount` diisi
   manual, harganya bisa berbeda dari `mapel_biaya`. Rekomendasi: harga satuan
   **selalu** dibaca dari `mapel_biaya`; field harga di program satuan
   read-only/otomatis, atau halaman Biaya Mapel yang menulis ke program.
3. **Billing gabungan tetap butuh lapisan baru.** Invoice sekarang unik per
   `(siswa_id, program_id, period_month)`. Untuk menggabungkan 3 mapel menjadi
   1 billing, tetap perlu salah satu:
   - invoice induk per siswa+periode + `bimbel_invoice_items` per program/mapel
     (`program_id` invoice nullable), atau
   - invoice per program tetapi UI/ekspor mengelompokkan per siswa+periode.
     Opsi kedua lebih murah, tetapi pembayaran tetap per invoice, bukan satu
     pembayaran gabungan.
4. **Constraint multi-enrollment.** `uq_bimbel_one_active_enrollment` harus
   dilonggarkan: maksimal 1 paket aktif, tetapi boleh banyak satuan aktif.
5. **Snapshot harga** per enrollment/invoice item tetap diperlukan.

Jika yang dimaksud pemilik adalah **satu siswa hanya boleh 1 mapel satuan**
(tidak multi-mapel), maka varian ini jauh lebih murah lagi: cukup tambah
`program_type='paket'|'satuan'`, batasi metode bayar (paket: tenor/upfront;
satuan: bulanan), dan tidak perlu penggabungan invoice sama sekali.

## Varian E — Metode billing sebagai pengaturan global bimbel (klarifikasi pemilik, 2026-12-14)

Klarifikasi terbaru pemilik: yang diinginkan adalah **sistem yang fleksibel untuk
pemilik bimbel**. Pemilik memilih **satu** metode yang dipakai di sistemnya:

- **Mode Paket** — tagihan Tenor / Full Upfront.
- **Mode Bulanan (satuan)** — tagihan bulanan per mapel.

Jadi bukan dua model yang berjalan bersamaan di satu bimbel, melainkan
**konfigurasi tingkat sistem**. Arah ini lebih sederhana daripada Varian A–D
karena UI dan billing hanya perlu mengaktifkan satu cabang pada satu waktu.

Usulan:

- Simpan di `app_settings` (pola yang sudah dipakai `bank_account` dan
  `branding_*`), key mis. `bimbel_billing_model` = `paket|bulanan`.
- Di **Pengaturan Umum**, tambah pilihan “Metode Tagihan Bimbel” dengan dua
  kartu/opsi dan penjelasan konsekuensinya.
- UI menyesuaikan:
  - Mode `paket`: menu Program Belajar, Sesi & Jadwal, pendaftaran paket,
    field Tenor/Upfront.
  - Mode `bulanan`: menu Biaya Mapel, pendaftaran mapel (bisa banyak), billing
    bulanan gabungan; field Tenor/Upfront disembunyikan.
- **Snapshot per enrollment**: simpan `billing_model` pada enrollment/invoice
  agar data lama tetap valid saat pemilik mengganti mode. Perubahan setting
  hanya berlaku untuk pendaftaran/tagihan baru.
- Konfirmasi keras saat mengganti mode (mis. ketik nama bimbel) dan catat
  `updated_by`/waktu.

Yang perlu diputuskan:

1. **Satu mode untuk seluruh bimbel**, atau boleh beda per program/paket?
   (Klarifikasi saat ini mengarah ke satu mode global.)
2. **Sistem single-tenant atau multi-tenant?** Saat ini tidak ada konsep tenant;
   jika satu instalasi = satu bimbel, `app_settings` cukup. Jika multi-tenant,
   setting harus per tenant.
3. **Data lama saat mode diganti**: tetap tampil sebagai legacy, atau harus
   lunas/ditutup dulu? Rekomendasi: legacy tetap jalan, mode baru hanya untuk
   registrasi baru.
4. **Mode bulanan**: apakah multi-mapel digabung 1 invoice (permintaan awal),
   atau 1 mapel per siswa (Varian A)?
5. **Kelas/jadwal di mode bulanan**: apakah tetap perlu kelas per mapel, atau
   bulanan murni penagihan?
6. Apakah pemilik boleh mengganti mode sendiri kapan saja, atau hanya admin
   sistem / butuh persetujuan?

## Varian F — Mode bulanan tetap berbasis paket, harga = jumlah tarif mapel (klarifikasi 2026-12-14)

Klarifikasi pemilik:

- **Satu mode untuk seluruh bimbel**; satu instalasi = satu bimbel; belum ada
  rencana SaaS/multi-tenant.
- Mode **bulanan**: siswa tetap memilih **satu paket Program Belajar**. Paket
  berisi daftar mapel. Tagihan bulanan = **jumlah tarif mapel** yang ada di paket
  tersebut, bukan harga paket yang diketik manual.
  - Paket berisi 2 mapel → tagihan = tarif mapel A + mapel B.
  - Paket berisi 3 mapel → tagihan = tarif A + B + C.
- Data lama saat mode diganti **dibiarkan sebagai legacy**.
- Penggantian mode hanya oleh **role owner** baru.

Contoh:

```
Program "Platinum SMP" → mapel: Matematika, Fisika
mapel_biaya: Matematika/SMP = 50.000; Fisika/SMP = 60.000
Siswa daftar Platinum → billing bulanan = 110.000
```

Implikasi penting:

- **Tidak perlu entitas satuan/enrollment mapel terpisah.** `program_belajar`
  tetap menjadi unit pendaftaran, sehingga `bimbel_invoices.program_id NOT NULL`
  dan constraint “1 enrollment aktif per siswa” **tidak perlu diubah**.
- **Tidak perlu invoice grouping** karena satu siswa = satu paket = satu invoice
  per bulan. Rincian mapel cukup disimpan sebagai item/snapshot di invoice.
- Yang benar-benar baru hanya:
  1. tabel `mapel_biaya (mapel_id, jenjang_id, amount)`;
  2. setting `bimbel_billing_model`;
  3. role `owner` + permission ganti mode;
  4. perhitungan billing bulanan dari komposisi mapel paket;
  5. tampilan rincian mapel di Keuangan.
- Mode paket memakai `program_belajar.biaya` + tenor/upfront seperti sekarang.
- Mode bulanan tidak memakai tenor/upfront; field `biaya` sebaiknya tidak
  menjadi dasar tagihan (boleh ditampilkan sebagai total referensi).

Pertanyaan yang masih perlu jawaban:

1. Apakah 1 siswa hanya boleh **1 paket aktif** di mode bulanan? (Constraint
   sekarang membolehkan 1; ide awal “banyak mapel” tetap terpenuhi lewat isi paket.)
2. Jika tarif mapel berubah, tagihan bulan berikutnya ikut tarif baru, atau
   dikunci saat siswa mendaftar?
3. Jika komposisi mapel dalam paket diubah, siswa lama ikut komposisi baru atau
   tetap memakai snapshot saat mendaftar?
4. Boleh admin kantor memberi diskon/override total tagihan, atau nominal murni
   penjumlahan tarif?
5. Role owner: hanya boleh mengganti mode, atau juga akses penuh seperti admin?

### Keputusan final Varian F (2026-12-14)

1. **Satu mode global per instalasi**, satu instalasi = satu bimbel.
2. **Mode bulanan tetap 1 paket aktif per siswa**; multi-mapel dipenuhi lewat
   isi paket, bukan enrollment mapel terpisah.
3. **Tarif dikunci saat pendaftaran.** Jika tarif mapel berubah, siswa lama tetap
   memakai tarif lama.
4. **Komposisi mapel dikunci saat pendaftaran.** Jika isi paket diubah, siswa
   lama tetap memakai snapshot saat mendaftar.
5. **Data lama menjadi legacy** saat mode diganti.
6. **Hak ganti mode diberikan ke `admin`.** Role `owner` (read-only report)
   ditunda, tidak masuk fase ini.

Implikasi teknis dari snapshot:

- Tambah `bimbel_enrollments.billing_model` (`paket|bulanan`) dan
  `bimbel_enrollments.monthly_amount` (total snapshot).
- Tambah `bimbel_enrollment_items (enrollment_id, mapel_id, price)` untuk
  menyimpan komposisi + tarif saat mendaftar.
- Generator invoice bulanan membaca **snapshot enrollment**, bukan
  `program_belajar_mapel`/`mapel_biaya` live.
- Scheduler H-7 harus membaca `bimbel_enrollments.billing_model`, bukan setting
  global, agar enrollment legacy tetap ditagih sesuai aturannya.
- `bimbel_invoice_items` tetap disarankan agar rincian pada invoice yang sudah
  terbit tidak berubah bila snapshot enrollment diedit di kemudian hari.
- Setting global hanya mengatur **UI dan pendaftaran baru**, bukan cara menagih
  enrollment lama.

Validasi yang diperlukan:

- Program dalam mode bulanan wajib punya ≥ 1 mapel.
- Setiap mapel di paket wajib punya tarif untuk jenjang program; jika tidak,
  simpan program / pendaftaran ditolak dengan pesan jelas.
- Mode paket tidak memakai tarif mapel untuk billing.

### Pertanyaan diskon/override (perlu jawaban pemilik)

Maksud “diskon/override” adalah: tagihan bulanan normal = jumlah tarif mapel
(mis. 50.000 + 60.000 = 110.000). Apakah admin boleh mengubah total itu menjadi,
misalnya, 100.000 untuk siswa tertentu (diskon, anak karyawan, beasiswa)?

Pilihan:

- **A. Tanpa override** — tagihan selalu murni penjumlahan tarif. Paling
  sederhana, audit paling bersih.
- **B. Override total + alasan** — admin boleh mengisi total manual; sistem
  menyimpan nominal normal, nominal final, dan alasan. Rincian mapel tetap
  ditampilkan.
- **C. Diskon per mapel** — paling fleksibel, paling rumit.

Rekomendasi: **A** untuk fase ini; tambahkan **B** hanya jika diskon memang
sering dipakai.

### Keputusan diskon (2026-12-14)

Pemilik memilih diskon **tidak mengubah nominal tagihan**, tetapi menjadi
potongan terpisah pada billing:

```
amount          = nominal normal (hasil penjumlahan tarif mapel / harga paket)
discount_amount = nominal diskon
total_tagihan   = amount - discount_amount
sisa            = total_tagihan - total_pembayaran
```

Rancangan:

- Tambah `bimbel_invoices.discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0`
  dengan `CHECK (discount_amount >= 0)` dan `discount_amount <= amount`.
- Tambah `discount_note` (alasan, opsional/ wajib sesuai keputusan) dan audit
  `discount_updated_by`, `discount_updated_at`.
- Form khusus **Diskon** di popup Edit Billing: nominal + alasan, tombol simpan
  terpisah dari pembayaran.
- Status dan sisa tagihan dihitung dari `amount - discount_amount - paid`.
- Pembayaran tidak boleh melebihi `amount - discount_amount`.
- XLSX/laporan menampilkan Jumlah, Diskon, Total, Dibayar, Sisa.
- Diskon lama tidak mengubah invoice yang sudah paid kecuali admin membukanya
  kembali; diskon setelah ada pembayaran memicu recalculation status.
- Jika `paid > amount - discount`, status menjadi `paid`; kelebihan bayar tidak
  otomatis di-refund (di luar scope).

Pertanyaan:

1. Diskon hanya per invoice (bulanan tertentu), atau ada diskon default di
   enrollment yang otomatis diterapkan ke setiap invoice berikutnya?
   Rekomendasi: default di enrollment + bisa diubah per invoice.
2. Alasan diskon wajib diisi atau opsional?
3. Diskon boleh diberikan pada invoice tenor/upfront juga, atau hanya bulanan?

**Jawaban final 2026-12-14:**

1. **B — diskon default di enrollment + override per invoice.**
2. **Alasan diskon wajib diisi.**
3. **Berlaku untuk semua jenis tagihan** (bulanan, tenor, upfront), karena form
   diskon berada di billing. Diskon tetap terpisah dari `amount` dan tidak
   mengubah nominal normal.

Aturan final diskon:

- `bimbel_enrollments.discount_amount` = diskon default; invoice baru menyalin
  nilai ini ke `bimbel_invoices.discount_amount`.
- Admin dapat mengubah diskon per invoice tanpa mengubah diskon default.
- `discount_note` wajib.
- `total_tagihan = amount - discount_amount`; `sisa = total_tagihan - paid`.
- Diskon tidak boleh melebihi `amount`.
- Audit `discount_updated_by`/`discount_updated_at` dicatat.

## Rencana implementasi (belum dijalankan)

1. **Migrasi `046`**: `mapel_biaya`, `bimbel_enrollments.billing_model/tariff
   snapshot/discount_amount`, `bimbel_enrollment_items`, `bimbel_invoices.
   discount_amount/discount_note/audit`, setting `bimbel_billing_model`,
   permission `bimbel_billing_model.manage` untuk admin, seed role/permission
   bila perlu.
2. **Backend**: endpoint biaya mapel, endpoint mode billing (admin), validasi
   program bulanan wajib mapel & tarif, snapshot enrollment, generator invoice
   dari snapshot, diskon default → invoice, recalc status/sisa, XLSX, OpenAPI.
3. **Frontend**: halaman Biaya Mapel, pilihan mode di Pengaturan Umum, form
   Program menyesuaikan mode, form registrasi menyesuaikan mode + diskon,
   Keuangan (kolom diskon/total + form diskon), tab legacy.
4. **QA**: regresi paket lama, mode bulanan 2/3 mapel, perubahan tarif tidak
   mengubah siswa lama, perubahan komposisi paket tidak mengubah siswa lama,
   diskon, ganti mode dengan data legacy, OpenAPI parity.

## Concern teknis yang harus diselesaikan sebelum implementasi

1. **Kelas & jadwal untuk satuan.** `bimbel_sessions`, `rooms`, dan
   `bimbel_session_students` saat ini terikat ke `program_belajar`. Model satuan
   butuh "kelas mapel" (mapel + jenjang + jadwal + tutor + ruang) agar siswa tahu
   masuk kelas mana. Ini komponen besar yang belum ada di ide awal.
   Opsi: pakai `program_belajar` tersembunyi per mapel-jenjang, atau tabel
   `bimbel_mapel_classes` baru.
2. **Payout tutor satuan.** Payout sekarang per program/tutor. Untuk satuan,
   fee dihitung per sesi mapel atau flat per tutor? Perlu keputusan.
3. **Satu siswa, dua model.** Saat ini ada unique index
   `uq_bimbel_one_active_enrollment` (1 enrollment aktif per siswa). Satuan
   memerlukan banyak baris mapel; constraint harus diubah/dipisah agar paket
   dan satuan tidak saling mengunci.
4. **Multi-enrollment.** Bolehkah siswa punya 1 paket **dan** beberapa mapel
   satuan sekaligus, atau harus pilih salah satu?
5. **Perubahan di tengah bulan.** Jika siswa menambah/menghentikan mapel di
   tengah periode: berlaku bulan depan, atau pro-rata? (Keputusan lama: tanpa
   pro-rata.)
6. **Harga berubah.** `price_snapshot` per enrollment vs harga live. Usulan:
   snapshot, kenaikan harga hanya untuk pendaftaran baru / periode berikutnya
   dengan persetujuan admin.
7. **Ketersediaan mapel per jenjang.** Apakah semua mapel boleh dipilih semua
   jenjang, atau perlu matriks `mapel × jenjang` yang juga menandai
   tersedia/tidak (mis. IPAS hanya SD)?
8. **Paket vs mapel.** Paket saat ini sudah punya relasi `program_belajar_mapel`.
   Apakah daftar mapel paket hanya informasi, atau memengaruhi billing/tutor?
9. **Diskon & penyesuaian.** Paket punya override nominal. Satuan perlu override
   total (mis. diskon anak saudara) atau murni Σ tarif?
10. **Perubahan data lama.** Program `billing_mode=monthly` yang sudah ada:
    dianggap paket bulanan legacy (tetap jalan) atau dimigrasikan paksa ke
    tenor/upfront? Invoice lama tidak boleh berubah.
11. **Laporan & rekap.** `reports/student-billing`, `student-payments`, XLSX, dan
    kolom Keuangan harus bisa membedakan paket vs satuan, serta menampilkan
    rincian mapel.
12. **Penamaan menu.** "Model Satuan" bisa membingungkan; usulan label UI
    "Bimbel Mapel" / "Kelas Mapel" / "Satuan (per mapel)".

## Pertanyaan terbuka untuk pemilik

1. Kelas tatap muka untuk satuan: apakah tiap mapel punya jadwal/kelas sendiri
   (dan tutor/ruang sendiri), atau satuan hanya penagihan tanpa kelas terjadwal?
2. Bolehkah satu siswa mengambil **paket + satuan** sekaligus?
3. Jika siswa menambah mapel di tengah bulan, tagih bulan depan atau langsung?
4. Harga mapel yang sudah didaftarkan: dikunci saat pendaftaran, atau ikut
   harga terbaru setiap bulan?
5. Apakah semua mapel tersedia untuk semua jenjang, atau perlu penanda
   ketersediaan per jenjang?
6. Untuk satuan, perlu diskon/override nominal per siswa atau tidak?
7. Program paket lama yang masih `monthly`: dipertahankan sebagai legacy atau
   dimigrasikan?

## Konsekuensi bila disetujui

- Migrasi baru: `mapel_biaya`, `bimbel_satuan_enrollments`,
  `bimbel_invoice_items`, perubahan `bimbel_invoices` (nullable `program_id`,
  `kind` baru, indeks unik baru), perubahan constraint enrollment.
- Perubahan backend: registrasi satuan, generator billing satuan, scheduler H-7
  per siswa, laporan/ekspor, RBAC.
- Perubahan frontend: halaman Biaya Mapel, form registrasi dua mode, Keuangan
  (rincian mapel), Program Belajar (hapus field metode tagihan).
- OpenAPI + QA regression baru.

## Catatan status kerja

Per 2026-12-14 ada perubahan **belum di-commit** dari iterasi sebelumnya
(`045_bimbel_enrollment_payment_type.sql`, `bimbelRoutes.js`,
`PesertaManagement.jsx`, `ProgramBelajarManagement.jsx`) yang memindahkan
metode tagihan ke registrasi dan menambah popup Create Billing. Perubahan ini
**selaras sebagian** dengan ide baru (payment type per enrollment) dan bisa
dijadikan titik awal, tetapi keputusan final menunggu ADR ini.

## Alternatif yang dipertimbangkan

- **A. Satuan sebagai program_belajar otomatis** (1 program per mapel-jenjang):
  sedikit perubahan skema billing, tetapi menghasilkan banyak "program" palsu,
  membingungkan halaman Program Belajar, dan menyulitkan penggabungan billing.
- **B. Tabel satuan terpisah + invoice items** (usulan ADR ini): paling bersih
  untuk penggabungan billing dan laporan, tetapi butuh skema & UI baru.
- **C. Tetap satu model, harga per mapel hanya sebagai komponen paket**:
  perubahan paling kecil, tetapi tidak memenuhi permintaan "satu siswa banyak
  mapel dengan billing gabungan".
