# Panduan Penggunaan Dashboard CMS

**Bank Soal CMS — Hanyadi Virtual Office**

Panduan ini menjelaskan cara menggunakan dashboard CMS untuk mengelola bank soal, lembar soal, tryout (termasuk CBT dan pendaftar mandiri berbayar), laporan hasil tryout, serta modul Bimbel (siswa, program belajar, tutor, ruangan, jadwal, tagihan, dan fee pengajar). Bagian akhir memuat matriks hak akses dan alur kerja ujung ke ujung.

---

## 1. Memulai

### 1.1 Masuk dan navigasi

- Buka alamat CMS lalu masuk dengan akun pengguna yang diberikan administrator.
- Menu di sidebar dikelompokkan menjadi **Manajemen Soal**, **Manajemen Tryout**, **Manajemen Bimbel**, dan **Setting**. Menu yang tidak Anda miliki izinnya tidak akan tampil — hak akses (RBAC) diatur per operasi CRUD (lihat Lampiran A).
- Gunakan menu **Buat User** / **Kelola Role** (hanya admin) untuk mengelola akun pengguna CMS dan role.
- Untuk keluar, gunakan tombol **Log Out** di sidebar. Sesi login berakhir otomatis bila ditutup administrator atau password diubah.

### 1.2 Istilah penting

- **Jenjang**: tingkatan pendidikan (SD, SMP, SMA) yang dipakai di hampir semua data.
- **Mapel**: mata pelajaran (mis. Matematika/MTKA, Bahasa Indonesia/BIND, IPAS). Kode mapel selalu 4 karakter.
- **Lembar soal**: kumpulan soal terpilih untuk satu mapel dan jenjang, dengan kode (mis. `LS-MTKA-SD-1226`).
- **Tryout**: satu event/package ujian yang berisi beberapa **sesi** (satu sesi = satu mapel di satu jadwal).
- **CBT**: mode ujian online di aplikasi tryout peserta (dengan pengacakan soal/opsi, mode layar penuh, dan pencatatan pelanggaran bila diatur).
- **Snapshot**: harga/komposisi yang dikunci saat siswa mendaftar Bimbel; perubahan tarif kemudian tidak memengaruhi siswa lama.

---

## 2. Manajemen Soal

### 2.1 Daftar & Buat Soal (`#/questions`)

Halaman ini memiliki dua tab: **Buat Soal** dan **Daftar Soal**.

**Membuat soal manual**

1. Pada tab *Buat Soal*, isi **jenjang**, **mapel**, **tingkat kesulitan** (Mudah/Sedang/Sulit), dan **tipe soal**:
   - Pilihan Ganda (1 Jawaban)
   - Pilihan Ganda (Beberapa Jawaban)
   - Benar/Salah (Multi Pernyataan)
   - Benar/Salah (1 Jawaban)
   - Jawaban Singkat
   - Esai/Uraian
2. Tulis **stem** (pertanyaan), opsi/pernyataan beserta tanda mana yang benar, **kunci**, dan **pembahasan**. Gambar soal dapat diunggah (PNG/JPG/WebP).
3. Simpan. Soal manual dari CMS masuk ke antrean **Need Review** sebelum terbit di bank soal.

**Impor soal**

- Gunakan bagian **Impor Soal** untuk mengunggah berkas CSV/XLSX berisi banyak soal sekaligus. Soal hasil impor langsung berstatus disetujui.

**Daftar soal**

- Saring dengan **Filter** (jenjang, mapel, kesulitan, tipe, status), dan cari dengan kata kunci.
- Status yang tampil antara lain *Disetujui (aktif)* dan *Diarsipkan*; penanda pemakaian menunjukkan soal sudah dipakai lembar soal atau belum.
- Klik soal untuk melihat detail (stem, opsi, kunci, pembahasan, sumber, pemakaian).
- Tombol **Edit soal** mengubah isi soal; tombol **hapus** (ikon tempat sampah) hanya tampil bila Anda memiliki izin `questions.delete`.
- Soal yang sudah dipakai lembar soal sebaiknya tidak dihapus sembarangan karena memengaruhi lembar tersebut.

### 2.2 Need Review (`#/questions/need-review`)

- Antrean draft soal yang menunggu peninjauan — berasal dari input manual CMS dan dari **Research Agent** (n8n).
- Saring antrean, buka detail draft, lalu **Setujui** (masuk bank soal) atau **Tolak** dengan alasan bila perlu.
- Draft yang ditolak tidak diterbitkan; draft research agent membawa sumber dan tingkat kepercayaan (confidence) untuk membantu penilaian.

### 2.3 Lembar Soal (`#/question-sheets`)

1. Buat lembar baru: nama, **kode lembar** (dapat digenerate otomatis, format `LS-<mapel>-<jenjang>-<mmyy>`), jenjang, mapel, durasi, dan deskripsi.
2. Pilih soal melalui **pemilih soal** — ringkasan pemakaian membantu menghindari pemilihan soal yang sama berulang tanpa disadari.
3. Simpan, lalu lembar siap dipakai pada sesi tryout.
4. Dari daftar lembar, unduh **PDF lembar soal tanpa kunci**. Unduhan berisi kunci hanya tersedia dengan permission khusus `tryout_questions.key_export`.

---

## 3. Manajemen Tryout

### 3.1 Buat/Daftar Tryout (`#/tryouts`)

**Membuat tryout baru**

1. Isi nama tryout, **jenjang**, jadwal mulai–selesai, dan **biaya pendaftaran** (0 = gratis).
2. Tambahkan satu sesi per mapel: nama sesi, mapel, dan lembar soal yang dipakai. Satu sesi tepat satu mapel.
3. Atur sesi bila perlu: pengacakan soal/opsi, wajib layar penuh, durasi CBT, dan batas pelanggaran.
4. Pilih peserta awal bila sudah ada (dapat ditambah kemudian).
5. Simpan. Tautan pendaftaran publik (`/daftar/{slug}`) dibangkitkan otomatis — gunakan tombol salin untuk membagikannya.

**Daftar tryout**

- Lihat seluruh tryout beserta jadwal dan statusnya (terjadwal/berlangsung/selesai adalah status turunan dari jadwal).
- **Ubah** hanya dapat mengubah nama, jadwal, dan biaya (slug tidak berubah).
- Unduh soal per sesi sebagai ZIP/PDF (tanpa kunci); varian berkunci dibatasi permission `tryout_questions.key_export`.
- Hapus tryout akan menghapus sesi-sesinya; hati-hati, permanen.
- Tombol **Peserta** pada sebuah tryout membuka halaman Kelola Peserta untuk tryout itu.

**Tryout gratis vs berbayar**

- Biaya 0 = gratis: halaman pendaftaran publik tidak menampilkan informasi rekening dan tidak meminta bukti pembayaran.
- Biaya > 0 = berbayar: halaman pendaftaran menampilkan rekening pembayaran CMS dan **mewajibkan unggah bukti pembayaran** (gambar/PDF maks 5 MB).

### 3.2 Kelola Peserta (`#/tryouts/{id}/peserta`)

Halaman ini dibuka dari daftar tryout. Isinya dua bagian:

- **Daftar Peserta**: peserta yang sudah terdaftar pada sesi-sesi tryout ini, lengkap dengan status pembayaran (bila berasal dari pendaftaran mandiri), bukti bayar, username, dan kredensial yang dapat disalin. Klik baris untuk detail. Keluarkan peserta dari tombol yang tersedia bila diperlukan.
- **Tambah Peserta ke Tryout Ini**: lampirkan peserta yang sudah ada, atau buat peserta baru, ke tryout ini.

**Kartu Pendaftaran Mandiri** (bagian bawah halaman)

- Menampilkan seluruh pendaftar publik tryout ini beserta status bayarnya: *Menunggu konfirmasi* (pending), *Dikonfirmasi*, atau *Ditolak*.
- Pendaftar yang menuliskan dirinya **peserta didik bimbel** akan berlabel hijau *"Siswa bimbel terverifikasi"* bila username + WA orang tuanya cocok dengan data siswa, atau kuning *"pengenal tidak cocok"* bila tidak.
- Klik **Lihat bukti** untuk memeriksa bukti pembayaran, lalu **Konfirmasi** (akun peserta dibuatkan dan dilampirkan ke sesi; kredensial muncul) atau **Tolak** (sertakan alasan bila perlu).
- Pendaftar yang pengenalnya cocok langsung tertaut ke akun siswa existing — tidak dibuatkan akun baru.

### 3.3 Peserta Umum (`#/tryouts/peserta-umum`)

- Daftar peserta umum (login PIN) beserta statusnya sebagai prospek atau sudah bergabung menjadi siswa bimbel.
- Saring berdasarkan jenjang, status, dan pencarian nama/username.
- Buka detail untuk melihat kredensial dan riwayat; konversi prospek menjadi siswa bimbel lewat aksi pendaftaran ke program pada detailnya.
- Pendaftar tryout mandiri yang belum dikonfirmasi **tidak** berada di halaman ini — mereka ada di kartu Pendaftaran Mandiri pada halaman peserta tryout terkait.

### 3.4 Laporan Tryout (`#/reports/tryout`)

- Saring dengan **Cari tryout**, **Jenjang**, dan **Sesi tryout**, lalu tekan **Cari/Filter**.
- Setiap sesi ditampilkan sebagai kartu berisi: ringkasan peserta/mapel (jumlah soal, benar, salah, nilai), tabel **Attempt CBT** (status, waktu mulai/deadline/selesai, benar/total, skor, pelanggaran), dan **Log Pelanggaran** (klik *Lihat detail*).
- Di dalam kartu sesi Anda dapat **mencari nama peserta**, menyaring **status CBT** (semua / sudah submit / belum selesai / ada pelanggaran), dan mengurutkan (skor tertinggi atau nama). Peringkat dan distribusi skor tampil per sesi.
- Kartu sesi dapat dilipat/dibuka dengan tombol **Detail/Tutup**.
- **Unduh Excel**: pilih nama tryout pada dialog (kosong = semua yang cocok dengan filter), lalu unduh berkas `.xlsx` berisi rekap.

### 3.5 Progres Siswa (`#/reports/student-progress`)

- Saring siswa dengan **Nama/Sekolah**, **Jenjang**, dan **Kelas** (filter bekerja di server, tetap ringan untuk ribuan siswa).
- Tab **Detail Siswa**: pilih siswa untuk melihat KPI (total sesi, total soal, % benar, rata-rata, skor terakhir, pelanggaran), **benchmark kohort** sejenjang-sekelas, **catatan otomatis** (mapel terlemah, pola soal sulit, tren, pelanggaran berulang), **grafik tren skor per mapel** (garis berwarna per mapel; arahkan kursor ke titik untuk detail), penguasaan per mapel dan per tingkat kesulitan, serta tabel riwayat per sesi lengkap dengan peringkat di sesi.
- Tab **Daftar Kohort**: tabel semua siswa sesuai filter (sesi, soal, % benar, rata-rata, skor terakhir, tren, pelanggaran), dapat diurutkan; klik nama untuk membuka detailnya.
- **Unduh Excel** mengunduh riwayat satu siswa terpilih.

---

## 4. Manajemen Bimbel

### 4.1 Hal yang penting dipahami dulu: dua mode tagihan

Sistem memakai **satu metode tagihan global** untuk seluruh instalasi (diatur di Pengaturan Umum):

- **Paket** — harga dari program belajar; metode bayar di Kelola Siswa hanya **Tenor** atau **Full Upfront**.
- **Bulanan** — tagihan bulanan siswa = jumlah **tarif mapel** yang ada di dalam paket pilihannya; tarif diatur per mapel × jenjang di halaman Biaya Mapel.

Saat siswa mendaftar, **harga dan komposisi mapel dikunci (snapshot)** pada enrollment: perubahan tarif/biaya kemudian hanya memengaruhi pendaftar baru. Data lama tetap berjalan sebagai legacy walaupun mode diganti.

### 4.2 Kelola Siswa (`#/bimbel/siswa`)

- **Tambah Siswa**: isi nama, email, kelas, sekolah, jenjang, lalu pilih **program belajar dan sesi jadwal**. Berikutnya muncul pilihan pembayaran sesuai mode global: pada mode Paket pilih Tenor (isi jumlah tenor) atau Full Upfront — nominal billing terisi otomatis dari biaya paket dan dapat diubah admin; pada mode Bulanan tagihan otomatis berjumlah tarif mapel paket.
- **Diskon**: isi nominal diskon (terpisah dari nominal tagihan) beserta **alasan** (wajib bila diskon > 0). Diskon ini menjadi default dan tersalin ke setiap tagihan baru siswa.
- **Tanggal Mulai/Jatuh Tempo** dapat diisi untuk mengatur awal billing.
- Password awal siswa mengikuti digit nomor WA orang tua dan dapat diganti kemudian.
- **Daftar Siswa**: saring nama/jenjang; ubah data, reset password, dan buat billing susulan lewat popup **Create Billing** untuk siswa yang sudah terdaftar (nominal terisi otomatis dari tagihan terakhir/paket).

Catatan: siswa yang di sini adalah peserta didik bimbel. Pendaftar tryout mandiri yang belum dikonfirmasi tidak masuk daftar ini.

### 4.3 Kelola Program Belajar (`#/bimbel/program-belajar`)

- Buat/ubah program: nama, jenjang, kelas, deskripsi, dan satu atau lebih **sesi** beserta jadwal hari/jam dan ruangannya.
- Pada mode **Paket**: isi **biaya paket** dan tenor default.
- Pada mode **Bulanan**: pilih **mapel paket** (wajib, minimal satu) — tagihan siswa dihitung dari tarif mapel-mapel ini; atur juga tanggal jatuh tempo bulanan dan mulai tagihan.
- Daftar program menampilkan seluruh program; ubah/hapus dari barisnya.

### 4.4 Biaya Mapel (`#/bimbel/biaya-mapel`)

- Matriks tarif bulanan: baris = mata pelajaran, kolom = jenjang (SD/SMP/SMA).
- Isi nominal rupiah per sel (kosongkan bila mapel tidak ditawarkan untuk jenjang itu), lalu **Simpan Tarif**.
- Tarif hanya dipakai pada mode Bulanan saat pendaftaran siswa baru (kemudian terkunci sebagai snapshot).

### 4.5 Tutor / Pengajar (`#/bimbel/tutor`)

- Buat tutor: nama, kontak, catatan, **mode fee** — *flat bulanan* (nominal tetap) atau *per sesi* (tarif per sesi terlaksana) — dan nominalnya.
- Daftar tutor dapat diubah/dihapus dan dinonaktifkan.

### 4.6 Ruang Kelas (`#/bimbel/ruang-kelas`)

- Buat ruang dengan kapasitas. Kapasitas dipakai untuk memeriksa kecukupan ruangan saat sesi dibuat.

### 4.7 Sesi & Jadwal (`#/bimbel/sesi-dan-jadwal`)

Ada dua hal berbeda yang sama-sama disebut "sesi": **template jadwal mingguan** yang didefinisikan di Program Belajar (mis. "Senin 08:00–10:00, Ruang A") dan **sesi aktual** (pertemuan nyata pada tanggal tertentu) yang dikelola di halaman ini.

- **Buat sesi manual**: pilih program, tutor, ruang, tanggal, dan jam. Bila program memiliki template, pilih **Template Jadwal** — jam dan ruang terisi otomatis dari template. Daftar siswa otomatis terisi dari enrollment aktif program tersebut (tetap dapat diubah), dan tutor terakhir pada program yang sama ditawarkan sebagai isian awal. Sistem memeriksa konflik jadwal (tutor/ruang/siswa) dan kapasitas ruang; bila template dipilih, hari/jam/ruang harus sama dengan template.
- **Generate Jadwal dari Template**: pilih program, template, tutor, ruang (opsional, mengikuti template), dan rentang tanggal. Sistem membuat semua sesi aktual yang harinya cocok dengan template dalam rentang itu — siswa otomatis dari enrollment aktif. Tanggal yang sudah ada dilewati (aman dijalankan ulang), dan konflik pada tanggal tertentu dilaporkan per tanggal tanpa membatalkan sisanya.
- **Daftar Sesi**: ubah status sesi (mis. terlaksana/batal), isi **absensi** tutor dan siswa, hapus sesi, atau **Salin +7 hari** untuk menduplikasi sesi ke minggu berikutnya.
- **Kalender Mingguan**: tab kalender menampilkan sesi satu minggu penuh (navigasi minggu lalu/berikutnya/hari ini) berisi jam, program, tutor, ruang, status, dan jumlah siswa. Klik sesi untuk melompat ke detail dan kehadirannya di daftar.
- Payout tutor hanya menghitung sesi yang berstatus terlaksana; kehadiran tutor terekam per sesi.

### 4.8 Keuangan / Tagihan Paket (`#/bimbel/tagihan-paket`)

- Daftar billing dengan filter status dan nama. Kolom: **Jumlah** (nominal kotor), **Diskon**, **Total** (= Jumlah − Diskon), **Dibayar**, **Sisa**, Status.
- **Edit Billing**: catat pembayaran (nominal tidak boleh melebihi sisa). Status berubah otomatis: belum bayar → sebagian → lunas.
- **Diskon**: ubah diskon per tagihan (alasan wajib bila > 0). Diskon tidak mengubah nominal Jumlah. Tagihan yang sudah lunas penuh karena diskon berstatus lunas.
- **Download Billing**: unduh XLSX dengan rentang tanggal jatuh tempo dan filter status.

### 4.9 Fee & Payout Pengajar (`#/bimbel/fee-payout-pengajar`)

- **Generate Payout** untuk periode tertentu: tutor flat dibayar nominal tetapannya; tutor per sesi dibayar dari sesi terlaksana × tarif.
- **Rekonsiliasi** menunjukkan sesi yang dihitung dan yang dikecualikan (mis. batal) per payout.
- Catat pembayaran fee dan ubah status payout sesuai proses internal.

---

## 5. Setting

### 5.1 Pengaturan Umum (`#/mapels`)

Berisi lima kartu:

1. **Metode Tagihan Bimbel** — pilih *Paket* (tenor/upfront) atau *Bulanan per mapel* untuk seluruh sistem. Perubahan meminta konfirmasi dan hanya memengaruhi pendaftaran baru.
2. **Rekening Pembayaran Tryout** — nama bank, nama pemilik, dan nomor rekening yang tampil di halaman pendaftaran tryout **berbayar**.
3. **Kelola Mapel** — tambah/ubah mapel. Kode tepat 4 karakter (huruf kapital/angka) dan unik; dipakai di filter soal, impor, tryout, dan kode lembar soal.
4. **Jenjang Pendidikan** — tambah/ubah jenjang (kode dan nama) serta status aktifnya.
5. **Branding** — nama dan logo **CMS** (sidebar/login/judul) dan **Tryout** (aplikasi peserta), terpisah. Logo PNG/JPG/WebP maks 2 MB, disajikan 300×300; kosongkan untuk kembali ke default.

### 5.2 Query Research Agent (`#/research-query-config`)

- **Aktifkan/nonaktifkan** research agent tanpa mengubah jadwal n8n.
- **Daftar query**: satu query per baris (maksimal 10). Agent otomatis memakai mapel yang disebut di tiap query (nama/kode/alias seperti MTK/IPA/IPS); pratinjau *Mapel per query* menunjukkan hasil deteksinya. Bila query tidak menyebut mapel, dipakai mapel default.
- **Mapel/Jenjang default**, maksimal soal per siklus, batas pencarian Tavily, hasil per pencarian, token output LLM, dan kuota siklus per bulan.
- Panel atas menampilkan pemakaian bulan berjalan dan sisa kuota.
- Draft hasil riset masuk ke **Need Review** untuk disetujui/ditolak sebelum terbit.

### 5.3 Kelola Role & Buat User

- **Kelola Role**: buat role baru, lalu centang permission per resource/operasi (read/create/update/delete, plus permission khusus seperti review dan ekspor kunci). Role `admin` adalah satu-satunya pemegang semua permission operasional dan tidak dapat dicabut paksa.
- Permission `reports.read` (Laporan Sistem) secara default hanya melekat pada admin dan terproteksi dari pencabutan pada role admin.
- **Buat User**: username, nama tampil, password, dan penugasan role. Password pengguna lain dapat diubah dari daftar user (sesi lama pengguna dicabut).
- Permission `tryout_questions.key_export` tidak diberikan ke role mana pun secara default — termasuk admin — dan harus sengaja di-assign lewat halaman ini bila pengunduhan soal berkunci diperlukan.

### 5.4 Laporan Sistem (`#/reports/system`)

- Presentasi inventarisasi sistem (server, database, agen, domain, CMS) tertanam di halaman.
- Gunakan tombol **Sebelumnya/Berikutnya** atau tombol panah keyboard; tombol **Buka di tab baru** membuka versi satu halaman penuh.

---

## 6. Alur Kerja Ujung ke Ujung

### 6.1 Tryout

1. Buat soal (manual/import) → setujui di Need Review bila dari draft.
2. Rakit **lembar soal** per mapel dari bank soal.
3. Buat **tryout** dengan sesi-sesi dari lembar soal; tentukan gratis/berbayar dan jadwal.
4. Bagikan tautan pendaftaran publik. Pendaftar publik tercatat sebagai *pending* sampai admin **mengonfirmasi** (atau ditolak) pada halaman peserta tryout. Pendaftar yang pengenalnya cocok tertaut ke akun siswa bimbel yang sudah ada.
5. Peserta mengerjakan sesi pada aplikasi tryout; jawaban masuk menjadi submission/attempt.
6. Pantau hasil di **Laporan Tryout** dan perkembangan tiap siswa di **Progres Siswa**; unduh Excel bila perlu dibagikan.

### 6.2 Bimbel

1. (Mode Bulanan) Atur tarif di **Biaya Mapel**; (Mode Paket) siapkan biaya pada program.
2. Buat **Program Belajar** (sesi + jadwal + mapel paket bila mode Bulanan).
3. Siapkan **Tutor** dan **Ruang Kelas**, lalu daftarkan siswa di **Kelola Siswa** (harga & komposisi mapel terkunci sebagai snapshot; diskon default dapat diisi di sini).
4. Jadwalkan dan laksanakan sesi di **Sesi & Jadwal**, isi absensi, tandai terlaksana.
5. Tagihan bulanannya terbit otomatis (H-7) di **Keuangan**; catat pembayaran dan diskon bila perlu (alasan wajib).
6. **Generate payout** tutor per periode, periksa rekonsiliasi, lalu catat pembayarannya.

---

## Lampiran A. Permission per Halaman (ringkas)

| Halaman | Permission lihat (menu) | Catatan operasi tulis |
|---|---|---|
| Daftar & Buat Soal | `questions.read` | buat `questions.create`, ubah `questions.update`, hapus `questions.delete` (payung lama `questions.write` tetap diterima) |
| Need Review | `questions.review` | setujui/tolak draft `questions.review` |
| Lembar Soal | `question_sheets.read` | `question_sheets.create/update/delete` |
| Buat/Daftar Tryout, Peserta Umum | `tryouts.read` | `tryouts.create/update/delete`; ekspor berkunci `tryout_questions.key_export` |
| Laporan Tryout, Progres Siswa | `tryout_reports.read` | — (baca dan unduh) |
| Kelola Siswa | `participants.read` | `participants.create/update/delete`; password `users.password.write` |
| Kelola Program Belajar | `program_belajar.read` | `program_belajar.create/update/delete` |
| Biaya Mapel, Pengaturan Umum | `mapels.read` | `mapels.create/update/delete`; rekening/branding `settings.update` |
| Tutor / Ruang / Sesi / Keuangan / Payout | `bimbel_tutor.read` / `bimbel_room.read` / `bimbel_schedule.read` / `bimbel_billing.read` / `bimbel_payout.read` | kode `<area>.<create\|update\|delete>` sepadan |
| Query Research Agent | `research_queries.read` | ubah konfigurasi `research_queries.update` |
| Kelola Role | `roles.read` | `roles.create/update/delete`, penugasan user `users.update` |
| Buat User | `users.create` | — |
| Laporan Sistem | `reports.read` | — (presentasi statis) |

Setiap guard granular juga menerima payung lamanya (`<resource>.manage`), sehingga role custom lama tetap berfungsi. Matriks lengkap tersedia pada `x-rbac-matrix` di `openapi.yaml` dan ADR-028.

## Lampiran B. Catatan penting

- **Penghapusan bersifat permanen** untuk tryout, soal, program, dan sesi — periksa kembali sebelum menekan tombol hapus.
- **Mode tagihan bersifat global**: mengganti mode hanya memengaruhi pendaftaran baru; enrollment lama memakai snapshot-nya masing-masing.
- **Diskon tidak mengubah nominal**: `Total = Jumlah − Diskon`, dan alasan diskon selalu wajib bila nominal diskon > 0.
- **Kredensial peserta**: peserta didik memakai username + password; peserta umum memakai username + PIN (digit WA). Kredensial pendaftar mandiri muncul setelah konfirmasi admin.
- **Tryout berbayar**: bukti pembayaran wajib diunggah pendaftar; informasi rekening hanya tampil pada tryout berbayar.
