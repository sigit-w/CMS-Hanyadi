# Flow Bisnis Proses — Sistem Bimbel & Tryout Bank Soal

Dokumen ini menjelaskan proses bisnis yang berjalan di sistem, langkah demi langkah, beserta menu yang harus digunakan di Dashboard (BO) dan aplikasi peserta. Dokumen ini melengkapi Panduan Penggunaan Dashboard: panduan menjelaskan cara memakai setiap halaman, sedangkan dokumen ini menjelaskan urutan proses antarhalaman dari awal sampai selesai.

| Aplikasi | Alamat | Dipakai oleh |
| --- | --- | --- |
| Dashboard / Back Office (BO) | `bo.hanyadi.web.id` | Admin dan tim operasional |
| Portal Orang Tua | `portal.hanyadi.web.id` | Orang tua / wali siswa |
| Portal Tutor | `tutor.hanyadi.web.id` | Pengajar / tutor |
| Aplikasi Tryout | `tryout.hanyadi.web.id` | Peserta tryout dan siswa |

![Gambar 1 — Beranda Dashboard (BO) setelah login](flow-images/01-dashboard.jpg)

## Aktor dan Peran

- **Admin BO** mengelola semua data master, siswa, soal, tryout, jadwal, tagihan, dan payout. Hanya admin yang dapat menginput kehadiran sesi bimbel dan mencatat pembayaran.
- **Siswa terdaftar** adalah siswa bimbel yang dibuatkan akun oleh admin. Akun yang sama dipakai untuk login ke Portal Orang Tua (oleh orang tua) dan ke Aplikasi Tryout.
- **Peserta Umum** adalah peserta tryout yang bukan siswa bimbel. Akunnya dibuatkan admin atau melalui pendaftaran publik, lalu diverifikasi admin.
- **Orang tua / wali** mengakses data anak melalui Portal Orang Tua dengan kredensial siswa. Bila orang tua memiliki lebih dari satu anak dengan nomor WA orang tua yang sama, semua anak tampil dalam satu login.
- **Tutor / pengajar** mengakses Portal Tutor secara baca-saja untuk melihat jadwal mengajar dan fee/payout.
- **Sistem** membuat tagihan bulanan terjadwal, menjaga konflik jadwal, menilai jawaban objektif, dan mencatat log aktivitas.

## Istilah Penting

- **Jenjang**: tingkat pendidikan (SD, SMP, SMA). Jenjang wajib diisi pada soal, lembar soal, tryout, dan program belajar.
- **Mapel**: mata pelajaran. Satu sesi tryout tepat satu mapel.
- **Program Belajar (Paket)**: paket bimbel berisi sesi-sesi dan jadwal mingguan per mapel, lengkap dengan biaya dan mode tagihan.
- **Enrollment**: pendaftaran siswa ke satu program belajar.
- **Sesi**: satu pertemuan belajar pada satu tanggal dengan satu tutor dan satu ruang.
- **Tagihan (Invoice)**: kewajiban pembayaran siswa, jenisnya `monthly` (bulanan) atau `upfront_installment` (upfront/cicilan).
- **Event dan Sesi Tryout**: event adalah induk tryout; sesi adalah pelaksanaan per mapel dengan jadwal, soal, dan peserta sendiri-sendiri.
- **Lembar Soal**: kumpulan soal terpilih yang dapat dipakai ulang di banyak sesi. Kode lembar berformat `LS-<mapel>-<jenjang>-<mmyy>`.

## Prasyarat Mode Tagihan

Sistem memiliki **satu metode tagihan global** yang diatur di BO menu Setting, Pengaturan Umum: **Bulanan** atau **Paket**. Pilihan ini menentukan proses keuangan di seluruh sistem:

- Mode **Bulanan**: enrollment selalu berjenis bulanan. Program harus berjenis `monthly`, dan tarif per mapel per jenjang harus terisi di menu Biaya Mapel. Tagihan dibuat per periode bulan.
- Mode **Paket**: enrollment berjenis `upfront` (satu kali lunas di awal) atau `tenor` (dicicil beberapa kali). Tagihan dibuat dari total biaya paket.

Mengganti mode tagihan hanya memengaruhi enrollment dan tagihan baru; tagihan lama tidak berubah.

---

## 1. Flow Pendaftaran Siswa Bimbel

Tujuan: siswa baru menjadi siswa aktif, memperoleh kredensial login, terikat enrollment pada satu program, dan langsung memiliki tagihan sesuai mode yang berlaku.

**Aktor**: Admin BO. **Hasil akhir**: siswa dapat login, orang tua dapat melihat data di Portal Orang Tua, dan tagihan pertama tersedia di menu Keuangan.

### 1.1 Prasyarat (sekali siapkan)

1. Pastikan jenjang dan mapel terisi: BO menu **Setting, Pengaturan Umum**, bagian Jenjang dan Mata Pelajaran.
2. Pastikan mode tagihan yang diinginkan aktif (Bulanan atau Paket) pada halaman yang sama.
3. Buat Program Belajar pada menu **Manajemen Bimbel, Kelola Program Belajar**: isi nama paket, jenjang, kelas, biaya, mode program (`monthly` untuk bulanan atau `upfront` untuk paket), jumlah cicilan bawaan bila paket, lalu susun sesi dan jadwal mingguan per mapel.
4. Bila mode Bulanan, isi tarif tiap mapel pada menu **Manajemen Bimbel, Biaya Mapel** untuk jenjang paket. Tanpa tarif ini, pendaftaran siswa bulanan akan ditolak sistem.

### 1.2 Mendaftarkan siswa baru

Menu: **Manajemen Bimbel, Kelola Siswa**, tab **Create**.

1. Isi data siswa: nama, email, kelas, sekolah, jenjang, dan nomor WA orang tua (format angka, maksimal 20 karakter). Nomor WA orang tua dipakai untuk mengelompokkan saudara kandung di Portal Orang Tua.
2. Pilih program belajar dan sesi program. Pilihan ini menentukan paket dan jadwal mingguan yang diikuti siswa.
3. Memilih metode pembayaran:
   - Pada mode **Paket**: Full upfront, atau Tenor dengan jumlah cicilan. Nominal billing terisi otomatis dari paket dan boleh diubah admin (misalnya uang muka berbeda).
   - Pada mode **Bulanan**: metode otomatis Bulanan; nominal mengikuti tarif mapel paket.
4. Isi diskon bila ada. Diskon di atas Rp0 wajib disertai alasan, dan akan disalin ke tagihan-tagihan baru siswa.
5. Isi tanggal mulai / jatuh tempo bila perlu.
6. Password awal boleh dikosongkan (sistem membuat password acak) atau diisi admin. Dalam kedua kasus siswa wajib mengganti password saat login pertama.
7. Klik **Tambah Siswa**. Sistem membuat data siswa, username otomatis, enrollment aktif, dan tagihan awal sesuai metode terpilih.

![Gambar 2 — Form Tambah Siswa pada Kelola Siswa](flow-images/02-tambah-siswa.jpg)

### 1.3 Membagikan kredensial kepada siswa/orang tua

1. Di tab **Data**, klik **Detail** pada siswa yang bersangkutan.
2. Pada baris Username / Password, klik tombol salin untuk menyalin username dan password awal, lalu bagikan melalui kanal yang disepakati (misalnya WA oleh admin).
3. Siswa/orang tua login pertama kali:
   - Portal Orang Tua: masukkan username dan password awal, lalu ganti password pada layar yang muncul (minimal 8 karakter).
   - Aplikasi Tryout: masukkan username dan password awal, lalu ganti password pada layar wajib ganti.
4. Selesai. Tombol salin kredensial hanya menampilkan password awal selama siswa belum menggantinya pada login pertama.

![Gambar 3 — Dialog Detail Siswa; bagian Enrollment Program untuk mengubah status dan diskon enrollment](flow-images/03-detail-siswa-enrollment.jpg)

### 1.4 Alternatif: dari Prospektus / Peserta Umum

1. Menu **Manajemen Tryout, Peserta Umum**: peserta yang datang dari pendaftaran tryout atau pendataan manual tampil sebagai prospektus.
2. Klik **Daftarkan sebagai Siswa**, lengkapi email, kelas, program, dan WA orang tua, lalu simpan.
3. Sistem mengubah prospektus menjadi siswa aktif dan membuat enrollment. Selanjutnya berlaku langkah 1.3.

### 1.5 Mengubah data enrollment setelah terdaftar

Menu: **Manajemen Bimbel, Kelola Siswa**, tab **Data**, klik **Detail**. Bagian **Enrollment Program** menampilkan semua enrollment siswa:

1. Ganti status enrollment (active, paused, cancelled, completed) lewat dropdown status. Enrollment `cancelled`/`completed` otomatis mencatat tanggal selesai.
2. Ubah diskon enrollment: isi nominal dan alasan, lalu **Simpan Diskon**. Diskon ini menjadi acuan tagihan berikutnya.
3. Tagihan yang sudah terbuat tidak ikut berubah; diskon berlaku untuk tagihan baru, kecuali diskon per tagihan di menu Keuangan.

### Kesalahan Umum pada Flow Ini

- **"Paket belum punya mapel" / "Tarif mapel belum diisi"**: lengkapi mapel pada Program Belajar dan tarifnya di Biaya Mapel.
- **"Siswa sudah punya enrollment aktif"**: satu siswa hanya memiliki satu enrollment aktif per program yang sesuai jenjang; nonaktifkan enrollment lama (status cancelled/completed) atau gunakan kewenangan admin-override bila tersedia.
- **Username bentrok**: username dibuat otomatis dari jenjang dan WA orang tua; bila muncul konflik, hubungi administrator sistem.

---

## 2. Flow Pembuatan Soal (Bank Soal)

Tujuan: soal yang benar, terkurasi, dan siap dipakai pada lembar soal maupun sesi tryout.

**Aktor**: Admin/pengelola soal. **Hasil akhir**: soal berstatus approved tersedia di Daftar Soal dan dapat dipilih ke lembar soal atau sesi tryout.

### 2.1 Jalur Manual (diketik admin)

Menu: **Manajemen Soal, Daftar & Buat Soal**.

1. Klik buat soal baru, isi teks soal, jenis soal (pilihan ganda, benar/salah pernyataan, isian singkat, esai, pilihan ganda kompleks), opsi dan kunci jawaban, pembahasan bila ada, serta **jenjang** dan **mapel** (wajib).
2. Isi topik soal (teks bebas) dan sumber soal bila diketahui.
3. Simpan sebagai draft. Soal manual masuk ke antrean **Need Review** untuk ditinjau.
4. Buka menu **Manajemen Soal, Need Review**: periksa soal, perbaiki bila perlu, lalu **Approve** atau **Reject**.
5. Soal yang di-approve berstatus approved dan siap dipakai.

Catatan: pengunggahan gambar tersedia pada **edit soal** dan **Need Review**, bukan pada form buat soal baru. Untuk soal bergambar yang diketik manual, buat dulu soalnya, simpan, lalu tambahkan gambar lewat Edit.

![Gambar 4 — Daftar dan Buat Soal pada bank soal](flow-images/04-bank-soal.jpg)

### 2.2 Jalur Impor CSV/XLSX

Menu: **Manajemen Soal, Daftar & Buat Soal**, tombol impor.

1. Unduh template impor, isi sesuai format template (pertanyaan, opsi, kunci, jenjang, mapel, topik).
2. Unggah berkas CSV/XLSX. Sistem memeriksa setiap baris dan melaporkan baris yang gagal.
3. Perhatian: soal hasil impor **langsung berstatus approved** dan tidak melewati Need Review. Periksa hasil impor di Daftar Soal sebelum dipakai; soal yang keliru dapat diarsipkan.

### 2.3 Jalur Research Agent (n8n)

1. Menu **Setting, Query Research Agent**: atur kueri riset, mapel, jenjang, dan batas jumlah soal/pencarian. Agen riset hanya berjalan bila konfigurasi diaktifkan.
2. Hasil agen masuk sebagai draft di **Need Review** dengan penanda sumbernya (`n8n` untuk workflow riset, `fabricated` untuk soal hasil generate, `import` untuk soal dari berkas referensi, `manual` untuk ketikan admin).
3. Tinjau hasil generate: periksa kebenaran soal dan kunci, perbaiki gambar bila perlu (gambar jalur generate disimpan sebagai berkas di server), lalu Approve atau Reject. Soal yang diapprove tersimpan sebagai soal bank soal berekunci.
4. Menu **Setting, Query Research Agent** juga menampilkan pemakaian kuota agen per bulan.

![Gambar 5 — Antrean Need Review; draft soal menunggu kurasi sebelum approved](flow-images/05-need-review.jpg)

### 2.4 Menyusun Lembar Soal

Menu: **Manajemen Soal, Lembar Soal**.

1. Buat lembar soal: tentukan mapel dan jenjang; kode lembar dibuat sistem berformat `LS-<kode mapel>-<jenjang>-<mmyy>`.
2. Pilih soal approved ke dalam lembar melalui pemilih soal (question picker menampilkan ringkasan pemakaian soal).
3. Urutan dan komposisi dapat diubah selama lembar belum final digunakan. Kode lembar yang sudah terpakai pada tryout tidak diubah.
4. Unduh PDF lembar soal (tanpa kunci) untuk dibagikan atau dicetak.

### 2.5 Analisis Soal

Menu: **Manajemen Soal, Analisis Soal**. Lihat tingkat kesukaran dan daya diskriminasi soal berdasarkan jawaban peserta, lalu **Unduh Excel** untuk membawa data analisis (percobaan, benar/salah, akurasi, diskriminasi, bendera soal) sesuai filter yang sedang dipakai. Gunakan hasil ini untuk menaikkan kualitas bank soal: soal terlalu mudah/sulit atau diskriminasi negatif sebaiknya direvisi atau diarsipkan.

---

## 3. Flow Pembuatan dan Pembagian Tryout

Tujuan: tryout siap dibagikan ke peserta dengan jadwal, soal, aturan ujian, dan visibilitas hasil yang jelas.

**Aktor**: Admin BO, kemudian peserta. **Hasil akhir**: peserta membuka link tryout, login, mengerjakan soal (termasuk mode CBT), dan melihat hasil sesuai pengaturan.

### 3.1 Membuat Event dan Sesi Tryout

Menu: **Manajemen Tryout, Buat/Daftar Tryout**.

1. Buat event tryout: nama, tanggal mulai dan selesai induk. Slug (alamat publik) dibuat otomatis oleh sistem.
2. Di dalam event, buat **sesi per mapel**. Satu sesi tepat satu mapel.
3. Atur sesi: tanggal dan jam, durasi, dan batas akhir pengerjaan (deadline CBT adalah yang paling awal antara mulai sesi + durasi dan selesai event).
4. Isi soal sesi dengan salah satu cara:
   - pilih **lembar soal** yang sudah disusun, atau
   - pilih soal approved langsung ke sesi.
5. Atur mode ujian sesi: **CBT** (Computer Based Test) atau non-CBT. Untuk CBT atur aturan pelanggaran (tab tersembunyi, blur layar, keluar fullscreen, paste) dan batas pelanggaran sebelum ujian difinalisasi otomatis.
6. Atur **visibilitas hasil**: hasil disembunyikan (admin), tampil skor saja, atau skor + pembahasan; bila perlu tentukan waktu rilis hasil (`result_release_at`).
7. Aktifkan sesi. Sesi yang belum aktif tidak dapat dikerjakan peserta.
8. Unduh soal bila perlu dibagikan dalam bentuk lain: ekspor ZIP per sesi **tanpa kunci**, atau **dengan kunci** (khusus permission `tryout_questions.key_export`).

![Gambar 6 — Daftar tryout; dari sini event, sesi, dan peserta dikelola](flow-images/06-daftar-tryout.jpg)

### 3.2 Menyiapkan Peserta

Menu: **Manajemen Tryout, Kelola Peserta** pada tryout yang dipilih (dari daftar Buat/Daftar Tryout).

1. Tambahkan peserta dari data siswa terdaftar dan/atau peserta umum yang sudah ada.
2. Untuk peserta yang belum memiliki akun, buat akun peserta dari menu ini. Sistem membuat username dan kredensial awal (password/PIN peserta umum). Wajib ganti pada login pertama berlaku untuk password siswa.
3. Salin kredensial dari detail peserta dan bagikan ke peserta masing-masing. Jangan membagikan satu kredensial untuk banyak orang.
4. Alternatif: peserta mendaftar sendiri (Flow 3.3), lalu admin mengonfirmasi pendaftarannya dari menu yang sama.

### 3.3 Pendaftaran Publik (Peserta Mendaftar Sendiri)

1. Bagikan link pendaftaran: `https://tryout.hanyadi.web.id/daftar/<slug-event>`.
2. Peserta mengisi nama, kontak, dan data pendaftaran lain yang diminta event tersebut. Bila event berbayar, peserta mengunggah bukti bayar pada formulir pendaftaran.
3. Admin memeriksa pendaftar di **Manajemen Tryout, Kelola Peserta**: konfirmasi pendaftaran yang sah atau tolak dengan alasan bila tidak sah.
4. Saat pendaftaran dikonfirmasi, sistem membuat akun peserta beserta username dan PIN/password awal. Peserta melihat kredensialnya melalui halaman status dengan token yang ia simpan dari formulir pendaftaran.
5. Bagikan juga link ujian (Flow 3.4) beserta jadwal sesi.

![Gambar 7 — Formulir pendaftaran publik tryout (link /daftar/<slug-event> dibagikan ke peserta)](flow-images/07-pendaftaran-publik.jpg)

### 3.4 Peserta Mengikuti Tryout

Aplikasi: `tryout.hanyadi.web.id`.

1. Buka link sesi `https://tryout.hanyadi.web.id/<slug-sesi>`, atau login dari halaman utama (hub) lalu pilih sesi yang tersedia.
2. Login dengan username/kredensial yang dibagikan admin. Login pertama wajib mengganti password (untuk akun password).
3. Kerjakan soal:
   - Timer berjalan sesuai durasi sesi dan deadline event.
   - Navigasi soal menunjukkan status terjawab dan soal ditandai (flag).
   - Mode CBT: jawaban tersimpan otomatis (autosave) termasuk saat koneksi putus; pelanggaran aturan dicatat dan ujian dapat difinalisasi otomatis bila batas pelanggaran tercapai.
   - Mode non-CBT: jawaban dikumpulkan manual atau sekaligus di akhir.
4. Selesai: tampilkan hasil sesuai visibilitas yang diatur admin (tersembunyi, skor, atau skor + pembahasan). Jawaban esai/isian singkat berstatus menunggu penilaian dan tampil setelah dinilai.

![Gambar 8 — Tampilan peserta mengerjakan soal pada Aplikasi Tryout](flow-images/08-ujian-peserta.jpg)

### 3.5 Penilaian Esai, Laporan, dan Remedial

1. **Penilaian Esai**: menu **Manajemen Tryout, Penilaian Esai**. Beri nilai untuk jawaban esai/isian singkat yang menunggu (Benar/Belum tepat + catatan).
2. **Laporan Tryout**: menu **Manajemen Tryout, Laporan Tryout**. Lihat nilai peserta per sesi dan unduh XLSX.
3. **Progres Siswa**: menu **Manajemen Tryout, Progres Siswa**. Pada kotak **Pilih siswa**, ketik nama atau sekolah siswa — pencarian berjalan langsung ke server (hasil dibatasi 25) sehingga tetap nyaman untuk ribuan siswa tanpa menggulir daftar panjang. Lihat perkembangan siswa lintas tryout, topik lemah (akurasi di bawah 60%), dan bandingkan antarkohort (benchmark). Unduh XLSX bila perlu.

![Gambar 20 — Pemilih siswa pada Progres Siswa: ketik nama untuk mencari langsung ke server](flow-images/20-picker-progres.jpg)
4. **Remedial**: dari Progres Siswa, buat remedial untuk siswa. Sistem menyusun paket soal remedial dari topik lemah yang belum pernah dikerjakan siswa dan membuatkan sesi tryout remedial baru (berlaku 7 hari). Siswa dapat mengerjakannya dari Aplikasi Tryout/Portal Orang Tua, atau admin dapat membuat remedial dari akun peserta.

### Checklist Singkat Sebelum Tryout Dibagikan

- Event dan setiap sesi sudah dibuat dengan mapel, jadwal, durasi, dan soal yang benar.
- Mode CBT/non-CBT dan visibilitas hasil sudah diatur sesuai maksud.
- Sesi sudah **aktif**.
- Semua peserta sudah terdaftar dan kredensialnya sudah dibagikan (atau link pendaftaran publik sudah dibagikan).
- Batas waktu dan tanggal event sudah diperiksa (peserta hanya dapat login/mengerjakan dalam jendela waktu sesi dan event).

---

## 4. Flow Operasional Sesi Bimbel (Jadwal dan Kehadiran)

Tujuan: sesi belajar terjadwal dengan tutor, ruang, dan siswa yang benar, tanpa konflik, dan kehadiran tercatat.

**Aktor**: Admin BO (membuat sesi dan mengisi kehadiran), tutor dan orang tua hanya melihat jadwal di portal masing-masing.

![Gambar 17 — Dialog Edit Tutor/Pengajar di BO, termasuk reset password portal](flow-images/17-edit-tutor.jpg)

### 4.1 Prasyarat

1. Program Belajar memiliki sesi dan jadwal mingguan (template): menu **Manajemen Bimbel, Kelola Program Belajar**.
2. Tutor terdaftar: menu **Manajemen Bimbel, Tutor / Pengajar**.
3. Ruang tersedia: menu **Manajemen Bimbel, Ruang Kelas** (nama dan kapasitas).

### 4.2 Membuat Sesi Secara Manual

Menu: **Manajemen Bimbel, Sesi & Jadwal**, kartu Buat Sesi.

1. Pilih paket. Sistem otomatis mencentang siswa yang enrollment-nya aktif pada paket tersebut; sesuaikan bila perlu.
2. Pilih template jadwal (opsional). Bila template dipilih, hari, jam, dan ruang (bila template memiliki ruang) wajib sama.
3. Pilih tutor (tepat satu tutor per sesi) dan ruang. Kapasitas ruang dibandingkan dengan jumlah siswa terpilih; sistem menolak kelebihan kapasitas.

![Gambar 18 — Dialog Edit Ruang Kelas](flow-images/18-edit-ruang.jpg)

![Gambar 19 — Dialog Ketersediaan Ruang: sesi-sesi terjadwal pada rentang tanggal](flow-images/19-ketersediaan-ruang.jpg)
4. Isi tanggal, jam mulai/selesai, status awal, catatan, dan tautan meeting bila kelas online.
5. Checklist siswa minimal satu orang. Klik **Buat Sesi**. Sistem menolak sesi yang bentrok (tutor, ruang, atau siswa yang sama pada waktu tumpang tindih).

![Gambar 9 — Daftar sesi dan kehadiran pada Sesi & Jadwal](flow-images/09-sesi-jadwal.jpg)

### 4.3 Generate Jadwal dari Template

Pada kartu **Generate Jadwal dari Template**: pilih paket, template, tutor, dan ruang (opsional, mengikuti template), lalu tentukan rentang mulai sampai selesai. Sistem membuat sesi aktual untuk setiap tanggal yang cocok; tanggal yang sudah memiliki sesi dilewati, dan konflik dilaporkan per tanggal pada hasil generate.

Catatan: sesi hasil generate belum memiliki tautan meeting. Isi tautan meeting per sesi melalui **Edit** (Flow 4.4) bila kelasnya online.

### 4.4 Mengubah Sesi yang Sudah Terbuat

Pada **Daftar Sesi**, klik **Edit** pada sesi yang dimaksud:

1. Ubah paket, template, tutor, ruang, tanggal, jam, status, catatan, tautan meeting, dan daftar siswa.
2. Bila mengubah tanggal atau jam pada sesi bertemplate, kosongkan Template Jadwal agar aturan template tidak menolak perubahan.
3. Konflik dan kapasitas tetap divalidasi backend saat penyimpanan.
4. Aksi lain pada baris sesi: **Salin +7 hari** untuk membuat salinan minggu berikutnya, ganti status cepat lewat dropdown, dan **Hapus** untuk membatalkan sesi.

![Gambar 10 — Dialog Edit Sesi](flow-images/10-edit-sesi.jpg)

### 4.5 Mengisi Kehadiran dan Melihat Rekap

1. Pada baris sesi, pilih kehadiran tutor dan setiap siswa (hadir, alpha, izin, dll), lalu klik **Simpan Kehadiran**.
2. Kehadiran tutor yang absent membuat sesi tersebut tidak dihitung pada fee/payout tutor.
3. Rekap per siswa tersedia pada kartu **Rekap Kehadiran Siswa** di halaman yang sama: pilih siswa, lihat ringkasan kehadiran per program dan sesi terakhir.

---

## 5. Flow Keuangan Siswa (Tagihan dan Pembayaran)

Tujuan: setiap siswa memiliki tagihan yang benar, pembayaran tercatat, dan riwayatnya dapat diaudit.

**Aktor**: Admin BO mencatat pembayaran; orang tua melihat tagihan di Portal Orang Tua.

### 5.1 Tagihan Bulanan

1. Tagihan bulan berjalan dirilis otomatis oleh sistem mendekati tanggal jatuh tempo (pemeriksaan berkala di server), dan dapat juga dibuat manual kapan saja.
2. Untuk membuat manual: menu **Manajemen Bimbel, Keuangan**, klik **Generate Bulanan**, isi tahun dan bulan, lalu Generate. Proses ini idempotent: enrollment yang tagihannya sudah ada pada periode itu dilewati, tidak terduplikasi.

### 5.2 Tagihan Upfront / Cicilan Paket

1. Pembuatan enrollment berjenis upfront/tenor (Flow 1.2) langsung membuat tagihan sesuai jumlah tenor.
2. Untuk enrollment yang belum memiliki tagihan upfront, gunakan menu **Manajemen Bimbel, Keuangan**, klik **Generate Upfront**, pilih enrollment dan jumlah cicilan (opsional; kosong berarti memakai tenor paket), lalu Generate. Total biaya paket dipecah rata; sisa pembulatan dibebankan pada cicilan terakhir. Enrollment yang sudah pernah di-generate upfront akan dilewati sistem.

![Gambar 11 — Daftar tagihan pada menu Keuangan (status unpaid/partial/paid terlihat langsung)](flow-images/11-keuangan.jpg)

### 5.3 Diskon Tagihan

Pada baris tagihan, klik **Diskon**: isi nominal diskon dan alasan (wajib bila nominal lebih besar dari 0), lalu simpan. Diskon mengurangi total tagihan tersebut. Diskon enrollment (Flow 1.5) berlaku untuk tagihan baru; diskon di sini khusus tagihan terpilih.

### 5.4 Mencatat Pembayaran

Pada baris tagihan, klik **Bayar**: isi nominal yang dibayar (maksimal sebesar sisa), lalu simpan. Status tagihan berubah menjadi partial atau paid sesuai sisa. Pembayaran parsial dapat dicatat berkali-kali.

### 5.5 Melihat Riwayat dan Mengunduh Laporan

1. Klik **Riwayat** pada baris tagihan untuk melihat semua pembayaran tercatat pada tagihan itu (tanggal, nominal, metode, referensi).
2. Klik **Download Billing** untuk mengunduh XLSX tagihan berdasarkan rentang tanggal jatuh tempo dan status.

![Gambar 12 — Riwayat pembayaran satu tagihan](flow-images/12-riwayat-pembayaran.jpg)

### 5.6 Dari Sisi Orang Tua

Orang tua melihat daftar tagihan, status, dan informasi rekening di Portal Orang Tua. Portal bersifat baca-saja untuk keuangan: bukti transfer dan konfirmasi pembayaran disampaikan kepada admin untuk dicatat lewat Flow 5.4.

---

## 6. Flow Fee dan Payout Tutor

Tujuan: fee tutor terhitung dari sesi yang benar-benar terlaksana, terbayar tercatat, dan dapat dibuktikan tutor lewat slip.

**Aktor**: Admin BO menghasilkan dan membayar payout; tutor melihatnya di Portal Tutor.

1. Menu **Manajemen Bimbel, Fee & Payout Pengajar**, kartu Generate Payout: isi tahun dan bulan, klik **Generate payout**.
   - Tutor `flat_monthly` menerima fee bulanan tetap.
   - Tutor `per_session` menerima tarif per sesi terlaksana.
   - Hanya sesi berstatus completed dengan tutor tidak absent yang dihitung.
2. Klik **Rekonsiliasi** pada payout untuk memeriksa perhitungan: jumlah sesi terlaksana, sesi yang dikeluarkan (cancelled/rescheduled/no-show/tutor absent), serta perbandingan nominal terhitung vs tersimpan.
3. Bayar payout: isi nominal pada kolom bayar lalu **Bayar**, atau tandai statusnya. Pembayaran fee dapat dicicil (beberapa kali bayar) sampai lunas.
4. Buka **Riwayat** untuk melihat semua pembayaran fee pada payout tersebut.
5. Tutor membuka Portal Tutor, melihat ringkasan payout, dan mengunduh **slip fee PDF** per payout sebagai bukti.
6. Tutor juga dapat mengunduh **Kalender (.ics)** pada panel Jadwal Mengajar untuk melanggankan jadwal mengajarnya ke kalender pribadi (Google/Apple/Outlook).

---

![Gambar 13 — Halaman Fee & Payout Pengajar (generate, rekonsiliasi, pembayaran fee)](flow-images/13-fee-payout.jpg)

## 7. Flow Portal Orang Tua

Aplikasi: `portal.hanyadi.web.id`. Login memakai kredensial siswa (username siswa, bukan akun orang tua terpisah).

1. Login dengan username dan password siswa. Pada login pertama, ganti password pada layar wajib ganti yang muncul. Bila layar ganti password menolak penyimpanan, hubungi admin untuk me-reset password siswa dari Kelola Siswa (tombol Password), lalu login kembali dengan password dari admin.
2. Bila orang tua memiliki beberapa anak dengan nomor WA orang tua yang sama, gunakan pemilih anak di portal untuk berpindah data.
3. Informasi yang dapat dilihat:
   - Profil dan program belajar anak beserta jadwalnya,
   - tagihan dan informasi rekening (konfirmasi pembayaran ke admin),
   - jadwal bimbel dan kehadiran, tautan meeting, serta tombol unduh kalender ICS,
   - hasil tryout anak,
   - progres belajar dan topik lemah, lengkap dengan unduhan **Rapor PDF bulanan**,
   - latihan remedial yang dapat dibuat langsung dari portal.
4. Portal bersifat baca-saja kecuali pembuatan remedial: perubahan data (jadwal, tagihan, kehadiran) dilakukan admin di BO.

![Gambar 14 — Progres Siswa: memilih siswa menampilkan ringkasan skor tryout-nya (data dummy: tinggi, sedang, rendah)](flow-images/14-progres-siswa.jpg)

## 8. Flow Portal Tutor

Aplikasi: `tutor.hanyadi.web.id`. Akun dibuatkan admin saat tutor dibuat pada menu Tutor / Pengajar (username dan password portal dapat diisi pada form tutor).

1. Login dengan username dan password portal. Login pertama wajib mengganti password (minimal 8 karakter dari layar ganti password portal tutor).
2. Lihat jadwal mengajar mendatang dan terakhir, kehadiran diri yang tercatat, tautan meeting sesi, serta nama ruang.
3. Lihat daftar fee/payout beserta status pembayaran, dan unduh **slip PDF** per payout.
4. Portal tutor baca-saja: perubahan jadwal, kehadiran, dan pembayaran dilakukan admin di BO.

![Gambar 15 — Portal Orang Tua setelah login: tagihan, jadwal, hasil, dan rapor anak](flow-images/15-portal-orangtua.jpg)

## 9. Flow Aplikasi Tryout Peserta

Aplikasi: `tryout.hanyadi.web.id`.

1. **Peserta dengan akun**: buka link sesi (`/<slug-sesi>`) atau halaman utama lalu pilih sesi dari hub. Login memakai username dan password/PIN dari admin.
2. **Peserta baru**: buka link pendaftaran (`/daftar/<slug-event>`), lengkapi formulir dan bukti bayar bila event berbayar, simpan token status yang tampil, lalu tunggu konfirmasi admin. Kredensial diambil dari halaman status setelah dikonfirmasi.
3. Login pertama wajib mengganti password untuk akun password; akun PIN peserta umum mengikuti aturan login yang ditetapkan admin.
4. Kerjakan soal sampai waktu habis atau klik selesai. Mode CBT menyimpan jawaban otomatis; jangan menutup peramban di tengah mode bukan CBT sebelum menekan tombol kumpulkan.
5. Hasil ditampilkan sesuai pengaturan visibilitas admin. Bila hasil belum rilis, kembali lagi setelah waktu rilis yang ditentukan.
6. Bila hasil tampil, tombol **Cetak Hasil** mencetak panel hasil saja (pertanyaan, jawaban peserta, kunci, dan pembahasan sesuai visibilitas) tanpa bilah aplikasi.

![Gambar 16 — Portal Tutor setelah login: jadwal mengajar dan payout beserta slip fee](flow-images/16-portal-tutor.jpg)

## 10. Flow Pengaturan, Pengguna, dan Keamanan

Menu: **Setting** di BO.

1. **Pengaturan Umum**: kelola mapel dan jenjang, rekening bank untuk ditampilkan pada pendaftaran/portal, mode tagihan global, serta branding (nama dan logo) untuk CMS dan aplikasi tryout. Logo harus bergambar 300x300 (PNG/JPG/WebP).
2. **Kelola Role**: buat role dan atur permission per operasi (baca, buat, ubah, hapus). Buat user BO lewat **Buat User** di Beranda, lalu tetapkan role-nya. Reset password user hanya oleh admin dari daftar user.
3. **Log Aktivitas**: melihat catatan perubahan penting (diskon, pembayaran, payout, reset password, persetujuan, perubahan role). Gunakan untuk audit internal.
4. **Antrean WhatsApp**: memantau pesan yang masuk antrean dan memproses pengirimannya. Isi pesan templatenya mengikuti format kode yang dibuat sistem.

## Lampiran A. Peta Menu BO

| Grup Menu | Halaman | Kegunaan Utama |
| --- | --- | --- |
| Beranda | Beranda | Ringkasan operasional dan widget antrian kerja |
| Manajemen Soal | Daftar & Buat Soal | Bank soal, pembuatan dan impor soal |
| Manajemen Soal | Need Review | Kurasi draft soal manual, impor agent, dan n8n |
| Manajemen Soal | Lembar Soal | Paket soal yang dapat dipakai ulang |
| Manajemen Soal | Analisis Soal | Kualitas butir soal dari hasil peserta |
| Manajemen Tryout | Buat/Daftar Tryout | Event, sesi, soal sesi, pengaturan CBT dan hasil |
| Manajemen Tryout | Kelola Peserta | Peserta per tryout dan konfirmasi pendaftaran publik |
| Manajemen Tryout | Peserta Umum | Data peserta umum dan prospektus |
| Manajemen Tryout | Penilaian Esai | Nilai jawaban esai/isian singkat |
| Manajemen Tryout | Laporan Tryout | Nilai per sesi dan ekspor XLSX |
| Manajemen Tryout | Progres Siswa | Progres, topik lemah, benchmark, remedial |
| Manajemen Bimbel | Kelola Siswa | Siswa, kredensial, enrollment, diskon enrollment |
| Manajemen Bimbel | Kelola Program Belajar | Paket, sesi template, jadwal mingguan |
| Manajemen Bimbel | Biaya Mapel | Tarif mapel per jenjang untuk mode bulanan |
| Manajemen Bimbel | Tutor / Pengajar | Data tutor, fee, dan akun portal tutor |
| Manajemen Bimbel | Ruang Kelas | Ruang beserta kapasitas |
| Manajemen Bimbel | Keuangan | Tagihan, generate bulanan/upfront, pembayaran, riwayat |
| Manajemen Bimbel | Sesi & Jadwal | Sesi, generate jadwal, edit sesi, kehadiran, rekap |
| Manajemen Bimbel | Fee & Payout Pengajar | Payout, rekonsiliasi, pembayaran fee, riwayat |
| Setting | Pengaturan Umum | Mapel, jenjang, rekening, mode tagihan, branding |
| Setting | Query Research Agent | Konfigurasi dan kuota agen riset soal |
| Setting | Kelola Role | Role dan permission; Buat User untuk akun BO baru |
| Setting | Laporan Sistem | Paparan ringkas sistem |
| Setting | Log Aktivitas | Jejak audit perubahan |
| Setting | Antrean WhatsApp | Antrean dan proses pengiriman pesan |

## Lampiran B. Troubleshooting Cepat

- **Peserta tidak dapat login ke sesi**: periksa sesi sudah aktif, waktu sekarang berada dalam jendela sesi dan event, username benar, dan password belum pernah diganti orang lain. Reset password peserta dilakukan admin dari Kelola Peserta/Peserta Umum.
- **Sesi bimbel ditolak karena konflik**: tutor, ruang, atau salah satu siswa memiliki sesi tumpang tindih. Geser jam, ganti tutor/ruang, atau kosongkan template bila mengedit sesi lama.
- **Generate jadwal melewati tanggal**: tanggal tersebut sudah memiliki sesi atau bentrok; hasil generate menampilkan alasannya per tanggal.
- **Tagihan bulanan tidak dibuat untuk siswa**: pastikan enrollment aktif, mode global Bulanan, program berjenis monthly, dan tarif mapel jenjang tersebut terisi.
- **Generate upfront menghasilkan 0**: enrollment tersebut sudah pernah memiliki tagihan upfront; lihat riwayat tagihannya di Keuangan.
- **Hasil tryout tidak tampil untuk peserta**: visibilitas hasil diatur admin (tersembunyi/score/score+explanation) dan waktu rilis mungkin belum tiba.
- **Orang tua tidak melihat anak lainnya**: pengelompokan saudara memakai nomor WA orang tua yang sama persis; samakan nomor WA orang tua pada data siswa.
- **Lupa password semua aktor**: tidak ada reset mandiri. Admin me-reset password dari Kelola Siswa (siswa), Kelola Peserta (peserta tryout), daftar user (staf BO), atau data tutor (akun portal tutor dibuat ulang dari form tutor).
