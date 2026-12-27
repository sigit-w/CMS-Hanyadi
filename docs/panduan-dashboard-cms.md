# Panduan Penggunaan Dashboard

**Bank Soal — Hanyadi Virtual Office**

Panduan ini menjelaskan cara menggunakan dashboard CMS untuk mengelola bank soal, lembar soal, tryout (termasuk CBT dan pendaftar mandiri berbayar), laporan hasil tryout, serta modul Bimbel (siswa, program belajar, tutor, ruangan, jadwal, tagihan, dan fee pengajar). Bagian akhir memuat matriks hak akses dan alur kerja ujung ke ujung. Panduan ini juga mencakup penilaian esai, analisis soal, paket remedial, portal orang tua dan portal tutor, serta antrean notifikasi WhatsApp.

---

## 1. Memulai

### 1.1 Masuk dan navigasi

- Buka alamat CMS lalu masuk dengan akun pengguna yang diberikan administrator.
- Menu di sidebar dikelompokkan menjadi **Manajemen Soal**, **Manajemen Tryout**, **Manajemen Bimbel**, dan **Setting**. Menu yang tidak Anda miliki izinnya tidak akan tampil — hak akses (RBAC) diatur per operasi CRUD (lihat Lampiran A).
- Gunakan menu **Buat User** / **Kelola Role** (hanya admin) untuk mengelola akun pengguna CMS dan role.
- Untuk keluar, gunakan tombol **Log Out** di sidebar. Sesi login berakhir otomatis bila ditutup administrator atau password diubah.
- Satu browser dapat dipakai bersamaan untuk login di BO, portal orang tua, portal tutor, dan aplikasi tryout — sesi tiap aplikasi terpisah dan tidak saling menimpa (Fase 6ay).
- Setiap input password memiliki tombol mata untuk menampilkan/menyembunyikan isi ketikan.

### 1.2 Istilah penting

- **Jenjang**: tingkatan pendidikan (SD, SMP, SMA) yang dipakai di hampir semua data.
- **Mapel**: mata pelajaran (mis. Matematika/MTKA, Bahasa Indonesia/BIND, IPAS). Kode mapel selalu 4 karakter.
- **Lembar soal**: kumpulan soal terpilih untuk satu mapel dan jenjang, dengan kode (mis. `LS-MTKA-SD-1226`).
- **Tryout**: satu event/package ujian yang berisi beberapa **sesi** (satu sesi = satu mapel di satu jadwal).
- **CBT**: mode ujian online di aplikasi tryout peserta (dengan pengacakan soal/opsi, mode layar penuh, dan pencatatan pelanggaran bila diatur).
- **Snapshot**: harga/komposisi yang dikunci saat siswa mendaftar Bimbel; perubahan tarif kemudian tidak memengaruhi siswa lama.
- **Topik**: label materi pada soal (mis. *Pecahan*); dipakai untuk analisis penguasaan per topik dan paket remedial.
- **Stimulus**: teks pengantar yang tampil sebelum stem pada soal-soal yang berbagi konteks yang sama.

### 1.3 Beranda Dashboard (`#/`)

- Setelah login, Anda mendarat di **Beranda** (bukan lagi Daftar Soal). Menu **Beranda** di bagian atas sidebar selalu terlihat untuk semua pengguna yang sudah login.
- Beranda menampilkan kartu ringkasan sesuai permission akun Anda: **Sesi Bimbel Hari Ini**, **Pendaftaran Menunggu Konfirmasi**, **Antrean Need Review**, **Penilaian Esai Menunggu**, **Tagihan Jatuh Tempo (≤ 7 hari)**, dan **Payout Tutor Belum Dibayar**. Kartu yang areanya tidak Anda miliki izinnya tidak ditampilkan maupun dihitung.
- Setiap kartu tertaut ke halaman sumbernya; angka yang sama juga tampil sebagai **badge** pada menu sidebar terkait (Need Review, Penilaian Esai, Keuangan, Fee & Payout), sehingga pekerjaan yang menunggu terlihat tanpa membuka halaman.

---

## 2. Manajemen Soal

### 2.1 Daftar & Buat Soal (`#/questions`)

Halaman ini memiliki dua tab: **Buat Soal** dan **Daftar Soal**.

Soal bergambar kini dapat dibuat langsung dari form ini: klik **Unggah gambar** (PNG/JPG/WebP/GIF, maks. 5MB) sebelum mengirim; gambar ikut tersimpan pada draft dan tampil di Need Review.

**Membuat soal manual**

1. Pada tab *Buat Soal*, isi **jenjang**, **mapel**, **tingkat kesulitan** (Mudah/Sedang/Sulit), dan **tipe soal**:
   - Pilihan Ganda (1 Jawaban)
   - Pilihan Ganda (Beberapa Jawaban)
   - Benar/Salah (Multi Pernyataan)
   - Benar/Salah (1 Jawaban)
   - Jawaban Singkat
   - Esai/Uraian
2. Tulis **stem** (pertanyaan), opsi/pernyataan beserta tanda mana yang benar, **kunci**, dan **pembahasan**. Gambar soal dapat diunggah (PNG/JPG/WebP).
3. Isi **topik** soal (teks bebas, mis. *Pecahan*, *Bangun Datar*) — topik dipakai pada analisis hasil dan rekomendasi remedial. Soal dapat diberi **stimulus** (teks konteks bersama yang tampil sebelum stem di aplikasi peserta, hasil, dan PDF). Rumus matematika dapat ditulis dengan notasi LaTeX `$...$` (sebaris) atau `$$...$$` (tampilan) dan dirender otomatis di dashboard maupun aplikasi tryout; pada PDF rumus masih tercetak sebagai teks LaTeX.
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

### 2.4 Analisis Soal (`#/reports/question-analysis`)

- Metrik kualitas tiap butir soal dari jawaban yang **sudah dinilai** saja (jawaban esai yang masih menunggu tidak dihitung): jumlah penggunaan pada lembar aktif, jumlah pengerjaan, % benar, dan indeks daya beda sederhana (perbandingan kelompok atas–bawah).
- Saring dengan pencarian, mapel, jenjang, topik bebas, dan tingkat kesulitan untuk menandai soal yang terlalu mudah/sulit atau mulai usang.
- **Unduh Excel** mengunduh hasil analisis sesuai filter yang sedang dipakai (soal, mapel, jenjang, topik, percobaan, benar/salah, % akurasi, diskriminasi, dan bendera soal).

---

## 3. Manajemen Tryout

### 3.1 Buat/Daftar Tryout (`#/tryouts`)

**Membuat tryout baru**

1. Isi nama tryout, **jenjang**, jadwal mulai–selesai, dan **biaya pendaftaran** (0 = gratis).
2. Tambahkan satu sesi per mapel: nama sesi, mapel, dan lembar soal yang dipakai. Satu sesi tepat satu mapel.
3. Atur sesi bila perlu: pengacakan soal/opsi, wajib layar penuh, durasi CBT, dan batas pelanggaran.
4. Atur **visibilitas hasil** sesi: apa yang boleh dilihat peserta setelah selesai — hanya administrator (bawaan), skor saja, atau skor + pembahasan/kunci — dan **waktu rilis hasil** (hasil ditahan sampai waktu itu tiba). Jawaban esai/jawaban singkat yang belum dinilai tidak masuk skor sampai dinilai di halaman Penilaian Esai.
**5. Pilih peserta awal bila sudah ada (dapat ditambah kemudian).
6. Simpan. Tautan pendaftaran publik (`/daftar/{slug}`) dibangkitkan otomatis — gunakan tombol salin untuk membagikannya.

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
- Tab **Detail Siswa**: pada kotak **Pilih siswa**, daftar siswa yang sudah mengikuti tryout dapat langsung digulir, atau ketik nama/sekolah siswa untuk mencari langsung ke server (hasil dibatasi 25) sehingga tetap nyaman untuk ribuan siswa. Pilih hasilnya untuk melihat KPI (total sesi, total soal, % benar, rata-rata, skor terakhir, pelanggaran), **benchmark kohort** sejenjang-sekelas, **catatan otomatis** (untuk setiap mapel, **seluruh topik lemah**nya — beberapa topik per mapel — lengkap dengan persentase dan jumlah soal; pola soal sulit, tren, pelanggaran berulang), **grafik tren skor per mapel** (garis berwarna per mapel; arahkan kursor ke titik untuk detail), penguasaan per mapel (termasuk daftar topik perlu ditingkatkan per mapel) dan per tingkat kesulitan, kartu **Remedial Adaptif** untuk membuat paket latihan dari topik lemah siswa, serta tabel riwayat per sesi lengkap dengan peringkat di sesi.
- Tab **Daftar Kohort**: tabel semua siswa sesuai filter (sesi, soal, % benar, rata-rata, skor terakhir, tren, pelanggaran), dapat diurutkan; klik nama untuk membuka detailnya.
- **Unduh Excel** mengunduh riwayat satu siswa terpilih beserta seksi topik perlu ditingkatkan per mapel.

### 3.6 Penilaian Esai (`#/tryout-gradings`)

- Antrean jawaban esai dan jawaban singkat yang belum dinilai, per sesi. Jawaban yang masuk antrean berstatus *pending* dan **tidak dihitung sebagai salah** — denominator skor laporan hanya berasal dari jawaban yang sudah dinilai.
- Beri nilai **Benar/Belum tepat** beserta catatan penilaian; penilai dan waktunya tercatat. Peserta mengerjakan ulang (mode non-CBT) membuat penilaian manual terdahulu kembali ke status otomatis/pending.
- Halaman ini hanya tampil dengan permission `tryout_grading.manage` (bawaan hanya admin).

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
- Password awal siswa dibuat **acak oleh sistem** (bukan dari nomor WA) dan **wajib diganti saat login pertama** di aplikasi tryout maupun portal; sampai diganti, soal dan data portal belum dapat dibuka. Password/PIN awal tetap tampil di dashboard sampai login pertama terjadi.
- **Daftar Siswa**: saring nama/jenjang; ubah data, reset password, dan buat billing susulan lewat popup **Create Billing** untuk siswa yang sudah terdaftar (nominal terisi otomatis dari tagihan terakhir/paket).
- **Detail Siswa → Enrollment Program**: dialog detail menampilkan enrollment siswa; ubah status enrollment (active/paused/cancelled/completed) dan simpan diskon enrollment beserta alasannya. Perubahan berlaku untuk tagihan baru.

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
- Tutor dapat diberi **username + password portal** (opsional): tutor login di portal tutor (`tutor.hanyadi.web.id`) dan wajib mengganti password pada login pertama. Portal tutor hanya menampilkan jadwal mengajar dan payout miliknya sendiri.
- **Edit** pada daftar tutor membuka dialog perubahan data tutor, mode/rate fee, status aktif, serta username/password portal (kosongkan password bila tidak diubah; password terisi berarti reset dan tutor wajib mengganti saat login portal berikutnya).

### 4.6 Ruang Kelas (`#/bimbel/ruang-kelas`)

- Buat ruang dengan kapasitas. Kapasitas dipakai untuk memeriksa kecukupan ruangan saat sesi dibuat.
- **Edit** pada daftar ruang mengubah nama, kapasitas, catatan, dan status aktif. Kolom Catatan tampil di daftar.
- **Ketersediaan** membuka dialog pemakaian ruang pada rentang tanggal: sesi-sesi terjadwal di ruang itu beserta jam, status, dan jumlah siswa, sehingga bentrok ruang terlihat sebelum sesi dibuat.

### 4.7 Sesi & Jadwal (`#/bimbel/sesi-dan-jadwal`)

Ada dua hal berbeda yang sama-sama disebut "sesi": **template jadwal mingguan** yang didefinisikan di Program Belajar (mis. "Senin 08:00–10:00, Ruang A") dan **sesi aktual** (pertemuan nyata pada tanggal tertentu) yang dikelola di halaman ini.

- **Buat sesi manual**: pilih program, tutor, ruang, tanggal, dan jam. Bila program memiliki template, pilih **Template Jadwal** — jam dan ruang terisi otomatis dari template. Daftar siswa otomatis terisi dari enrollment aktif program tersebut (tetap dapat diubah), dan tutor terakhir pada program yang sama ditawarkan sebagai isian awal. Sistem memeriksa konflik jadwal (tutor/ruang/siswa) dan kapasitas ruang; bila template dipilih, hari/jam/ruang harus sama dengan template.
- **Generate Jadwal dari Template**: pilih program, template, tutor, ruang (opsional, mengikuti template), dan rentang tanggal. Sistem membuat semua sesi aktual yang harinya cocok dengan template dalam rentang itu — siswa otomatis dari enrollment aktif. Tanggal yang sudah ada dilewati (aman dijalankan ulang), dan konflik pada tanggal tertentu dilaporkan per tanggal tanpa membatalkan sisanya.
- **Daftar Sesi**: klik **Edit** untuk mengubah paket, template, tutor, ruang, tanggal, jam, status, catatan, tautan meeting, dan daftar siswa pada sesi yang sudah terbuat (konflik dan kapasitas tetap divalidasi; bila mengubah tanggal/jam sesi bertemplate, kosongkan Template Jadwal). Ubah status sesi (mis. terlaksana/batal), isi **absensi** tutor dan siswa, hapus sesi, atau **Salin +7 hari** untuk menduplikasi sesi ke minggu berikutnya.
- **Kalender Mingguan**: tab kalender menampilkan sesi satu minggu penuh (navigasi minggu lalu/berikutnya/hari ini) berisi jam, program, tutor, ruang, status, dan jumlah siswa. Klik sesi untuk melompat ke detail dan kehadirannya di daftar.
- Payout tutor hanya menghitung sesi yang berstatus terlaksana; kehadiran tutor terekam per sesi.
- **Tautan meeting**: sesi dapat dilengkapi `meeting_url` (mis. Google Meet) lewat form sesi manual, dialog Edit sesi, atau duplikasi ("Salin +7 hari"); sesi hasil generate belum memiliki tautan meeting sampai diisi lewat Edit. Tautan tampil pada jadwal di portal orang tua untuk sesi terkait dan dapat dilanggan lewat feed kalender `.ics` per anak (lihat 7.1).

### 4.8 Keuangan / Tagihan Paket (`#/bimbel/tagihan-paket`)

- Daftar billing dengan filter status dan nama. Kolom: **Jumlah** (nominal kotor), **Diskon**, **Total** (= Jumlah − Diskon), **Dibayar**, **Sisa**, Status.
- **Generate Bulanan**: buat tagihan bulanan untuk semua enrollment aktif berpola bulanan pada tahun/bulan terpilih. Idempotent — periode yang sudah ada dilewati, tidak terduplikasi.
- **Generate Upfront**: buat tagihan upfront/cicilan dari total biaya paket untuk satu enrollment terpilih (jumlah cicilan opsional, kosong berarti mengikuti tenor paket). Enrollment yang sudah memiliki tagihan upfront dilewati sistem.
- **Bayar**: catat pembayaran (nominal tidak boleh melebihi sisa). Status berubah otomatis: belum bayar → sebagian → lunas.
- **Riwayat**: lihat semua pembayaran tercatat pada satu tagihan (tanggal, nominal, metode, referensi).
- **Diskon**: ubah diskon per tagihan (alasan wajib bila > 0). Diskon tidak mengubah nominal Jumlah. Tagihan yang sudah lunas penuh karena diskon berstatus lunas.
- **Download Billing**: unduh XLSX dengan rentang tanggal jatuh tempo dan filter status.

### 4.9 Fee & Payout Pengajar (`#/bimbel/fee-payout-pengajar`)

- **Generate Payout** untuk periode tertentu: tutor flat dibayar nominal tetapannya; tutor per sesi dibayar dari sesi terlaksana × tarif.
- **Rekonsiliasi** menunjukkan sesi yang dihitung dan yang dikecualikan (mis. batal) per payout.
- Catat pembayaran fee (dapat dicicil sampai lunas) dan ubah status payout sesuai proses internal.
- **Riwayat**: lihat semua pembayaran fee tercatat pada satu payout. Tutor mengunduh bukti slip fee PDF dari Portal Tutor.

---

## 5. Setting

### 5.1 Pengaturan Umum (`#/mapels`)

Berisi enam kartu:

1. **Metode Tagihan Bimbel** — pilih *Paket* (tenor/upfront) atau *Bulanan per mapel* untuk seluruh sistem. Perubahan meminta konfirmasi dan hanya memengaruhi pendaftaran baru.
2. **Rekening Pembayaran Tryout** — nama bank, nama pemilik, dan nomor rekening yang tampil di halaman pendaftaran tryout **berbayar**.
3. **Kelola Mapel** — tambah/ubah mapel. Kode tepat 4 karakter (huruf kapital/angka) dan unik; dipakai di filter soal, impor, tryout, dan kode lembar soal.
4. **Jenjang Pendidikan** — tambah/ubah jenjang (kode dan nama) serta status aktifnya.
5. **Branding** — nama dan logo **CMS** (sidebar/login/judul) dan **Tryout** (aplikasi peserta), terpisah. Logo PNG/JPG/WebP maks 2 MB, disajikan 300×300; kosongkan untuk kembali ke default.
6. **Dokumentasi** — tombol **Download Dok API** dan **Download Panduan Dashboard** (hanya tampil dengan permission `docs.read`, bawaan hanya admin). Kedua dokumen dilindungi login dan permission yang sama.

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

### 5.6 Log Aktivitas (`#/audit-logs`)

- Catatan append-only aksi sensitif (perubahan diskon, pembayaran, payout, persetujuan soal, reset password, unduh kunci, dan sejenisnya): siapa, kapan, dan nilai lama → baru. Log tidak dapat diubah dari dashboard.
- Memerlukan permission `reports.read`.

### 5.5 Antrean WhatsApp (`#/notifications/outbox`)

- Daftar pesan WhatsApp yang masuk antrean (konfirmasi registrasi dan pengingat tagihan) beserta statusnya: *queued*, *terkirim*, *gagal*, atau *dry-run*.
- **Proses Antrean** mengirim pesan yang masih *queued* melalui provider WA yang dikonfigurasi administrator server (`WA_API_BASE_URL`, `WA_API_TOKEN`, dan `WA_API_PATH` — bawaan `/messages`, payload `{to, body}` dengan header Bearer). Selama provider belum dikonfigurasi, pesan ditandai **dry-run** dan tidak ada pesan yang benar-benar terkirim.

---

## 6. Alur Kerja Ujung ke Ujung

Ringkasan cepat di bawah ini dilengkapi dokumen terpisah **Flow Bisnis Proses — Sistem Bimbel & Tryout** (`FLOW-BISNIS-PROSES-BIMBEL.pdf` di folder `reff` server) yang memuat langkah per menu untuk pendaftaran siswa, pembuatan soal, pembuatan dan pembagian tryout, operasional sesi, keuangan, payout, serta pemakaian ketiga portal peserta.

### 6.1 Tryout

1. Buat soal (manual/import) → setujui di Need Review bila dari draft.
2. Rakit **lembar soal** per mapel dari bank soal.
3. Buat **tryout** dengan sesi-sesi dari lembar soal; tentukan gratis/berbayar dan jadwal.
4. Bagikan tautan pendaftaran publik. Pendaftar publik tercatat sebagai *pending* sampai admin **mengonfirmasi** (atau ditolak) pada halaman peserta tryout. Pendaftar yang pengenalnya cocok tertaut ke akun siswa bimbel yang sudah ada.
5. Peserta mengerjakan sesi pada aplikasi tryout; jawaban masuk menjadi submission/attempt.
6. Nilai jawaban esai/jawaban singkat di **Penilaian Esai**, lalu pantau hasil di **Laporan Tryout** dan perkembangan tiap siswa di **Progres Siswa** (termasuk topik lemah per mapel dan pembuatan paket remedial); unduh Excel bila perlu dibagikan. Peserta melihat hasil sesuai visibilitas sesi dan waktu rilisnya.

### 6.2 Bimbel

1. (Mode Bulanan) Atur tarif di **Biaya Mapel**; (Mode Paket) siapkan biaya pada program.
2. Buat **Program Belajar** (sesi + jadwal + mapel paket bila mode Bulanan).
3. Siapkan **Tutor** dan **Ruang Kelas**, lalu daftarkan siswa di **Kelola Siswa** (harga & komposisi mapel terkunci sebagai snapshot; diskon default dapat diisi di sini).
4. Jadwalkan dan laksanakan sesi di **Sesi & Jadwal**, isi absensi, tandai terlaksana.
5. Tagihan bulanannya terbit otomatis (H-7) di **Keuangan** — atau dibuat manual lewat **Generate Bulanan**; tagihan upfront/cicilan dibuat lewat **Generate Upfront**. Catat pembayaran lewat **Bayar**, diskon bila perlu (alasan wajib), dan periksa **Riwayat** pembayaran per tagihan.
6. **Generate payout** tutor per periode, periksa rekonsiliasi, lalu catat pembayarannya.

---

## 7. Portal & Aplikasi Peserta

### 7.1 Portal Orang Tua (`portal.hanyadi.web.id`)

- Login hanya untuk akun **siswa aktif** (username + password peserta didik yang sama dengan login tryout), bukan akun CMS/admin dan bukan peserta umum. Satu login orang tua dapat berpindah antar-anak bila nomor WA orang tua sama (menu **Pilih anak**).
- Panel: **Profil & Program**, **Tagihan** (lengkap dengan info rekening dan cara konfirmasi), **Jadwal Bimbel** (termasuk tautan meeting dan status kehadiran), **Hasil Tryout** (mengikuti visibilitas dan waktu rilis per sesi), tombol **Latihan remedial**, dan **Progres Belajar**.
- **Progres Belajar** membedakan jenis siswa: *Siswa Terdaftar* (memiliki enrollment bimbel aktif) melihat laporan lengkap — ringkasan tryout, penguasaan per mapel, topik perlu ditingkatkan per mapel, program aktif, rekap kehadiran, dan ringkasan tunggakan tagihan. *Siswa Tryout Saja* (akun siswa tanpa enrollment bimbel aktif) melihat progres tryout-nya saja.
- **Kalender**: tautan langganan `.ics` per anak dapat dipasang ke Google/Apple/Outlook Calendar sehingga jadwal bimbel tampil di kalender pribadi.

### 7.2 Portal Tutor (`tutor.hanyadi.web.id`)

- Login dengan username + password portal tutor (dibuat dari halaman Tutor/Pengajar, wajib diganti pada login pertama).
- Hanya menampilkan **jadwal mengajar** dan **payout** milik tutor yang login.
- **Unduh Kalender (.ics)** pada panel Jadwal Mengajar mengunduh jadwal mengajar terjadwal sebagai berkas kalender yang dapat dilanggan di Google/Apple/Outlook Calendar.

### 7.3 Aplikasi Tryout Peserta (`tryout.hanyadi.web.id`)

- Peserta login dengan username + password/PIN akunnya, lalu memilih sesi yang tersedia dari **hub peserta** (satu login untuk semua sesi yang ditugaskan; tombol lanjut ke sesi berikutnya bila jadwal induk masih aktif).
- Di dalam sesi tersedia **navigator nomor soal**, indikator status simpan jawaban CBT, dan draft lokal otomatis untuk mode non-CBT (jawaban tidak hilang saat halaman dimuat ulang).
- Login pertama peserta **wajib mengganti password/PIN** sebelum soal atau data apa pun tampil.
- Hasil yang dilihat peserta mengikuti pengaturan visibilitas sesi (3.1): administrator / skor / skor + pembahasan, sesudah waktu rilisnya.
- Setelah hasil tampil, tombol **Cetak Hasil** mencetak panel hasil saja (soal, jawaban Anda, kunci, dan pembahasan sesuai visibilitas) tanpa bilah aplikasi.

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
| Analisis Soal | `questions.read` | — (baca) |
| Penilaian Esai | `tryout_grading.manage` | `tryout_grading.manage` (nilai) |
| Log Aktivitas, Antrean WhatsApp | `reports.read` | proses antrean `reports.read` |
| Dokumentasi (kartu di Pengaturan Umum) | `docs.read` | — (unduhan dokumen) |

Setiap guard granular juga menerima payung lamanya (`<resource>.manage`), sehingga role custom lama tetap berfungsi. Matriks lengkap tersedia pada `x-rbac-matrix` di `openapi.yaml` dan ADR-028.

## Lampiran B. Catatan penting

- **Penghapusan bersifat permanen** untuk tryout, soal, program, dan sesi — periksa kembali sebelum menekan tombol hapus.
- **Mode tagihan bersifat global**: mengganti mode hanya memengaruhi pendaftaran baru; enrollment lama memakai snapshot-nya masing-masing.
- **Diskon tidak mengubah nominal**: `Total = Jumlah − Diskon`, dan alasan diskon selalu wajib bila nominal diskon > 0.
- **Kredensial peserta**: peserta didik memakai username + password; peserta umum memakai username + PIN. Password/PIN awal dibuat acak oleh sistem (bukan dari nomor WA) dan wajib diganti pada login pertama. Kredensial pendaftar mandiri muncul setelah konfirmasi admin.
- **Tryout berbayar**: bukti pembayaran wajib diunggah pendaftar; informasi rekening hanya tampil pada tryout berbayar.
- **Staging vs production**: perubahan besar diuji dulu di domain `staging-*.hanyadi.web.id` (branch `staging`) sebelum dirilis ke production (branch `main`).
