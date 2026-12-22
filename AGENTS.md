# Preferensi Pemilik Proyek

## Hapus data dummy (purge)

Jika pemilik meminta "hapus data dummy", lakukan seperti purge
`bank_soal_db` pada 2026-12-15 (untuk `bo.hanyadi.web.id`):

- Hapus semua data operasional/dummy sampai 0 record — misalnya soal
  dan turunannya (`questions`, opsi, kunci, sumber, lembar soal),
  `siswa`, `prospektus`, data bimbel (program, enrollment, invoice,
  payment, sesi, attendance, tutor, payout, ruang, tarif), data
  tryout (event, sesi, peserta, attempt, submission, CBT), data
  research submission/usage, dan `auth_sessions`.
- Termasuk menghapus file upload soal dummy di
  `backend-agent/uploads/`.
- **Tidak perlu membuat backup record** kecuali pemilik secara
  eksplisit memintanya.
- Restart identity/sequence untuk tabel yang dikosongkan.

### Data yang selalu dipertahankan

Hanya sisakan data user dan data acuan/sistem berikut, jangan ikut
dihapus:

- User & akses: `contributors`, `user_roles`, `roles`,
  `permissions`, `role_permissions`
  (username/password user tidak boleh berubah/reset)
- Master acuan: `source_types`, `jenjang`, `mapels`,
  `presentation_versions`
- `app_settings` dan `research_query_config` dipertahankan seperti
  langkah sebelumnya (rekening bank dummy di `app_settings`
  dikosongkan; `research_query_config` tetap nonaktif agar n8n
  research agent tidak jalan otomatis)

Setelah purge, selalu verifikasi: jumlah record tabel yang
dikosongkan = 0, hash password user tidak berubah, login admin via
API tetap berhasil, lalu bersihkan kembali `auth_sessions` hasil
tes login.

## Soal hasil generate

- Soal hasil generate/agent tersimpan di antrean `need_review`
  dengan `source_system = fabricated` — **bukan** `manual`.
  `manual` hanya untuk draft yang diketik user lewat form CMS;
  `n8n` hanya untuk workflow riset n8n.
- Soal yang diambil dari file referensi (mis. PDF di `reff/`)
  tersimpan dengan `source_system = import`, lengkap dengan
  `metadata` berisi nama file sumber, halaman, dan nomor soal
  aslinya. Kunci jawaban dicari/dihitung dan soal yang kuncinya
  meragukan ditandai `review_flag` di metadata.
- Setelah sebuah file referensi selesai diimport ke Need Review,
  agent **berhak men-rename file-nya** dengan menambahkan
  penanda `- SUDAH DIIMPORT` sebelum ekstensi (mis.
  `NAMA FILE - SUDAH DIIMPORT.pdf`) agar tidak terimport dua
  kali. Jangan rename sebelum import terverifikasi berhasil oleh
  agent sendiri (jumlah draft terbuat, payload valid, gambar
  terlayani), dan sebutkan nama baru file itu di laporan.
- Level soal dibuat lebih susah (penalaran/HOTS sesuai jenjang,
  `difficulty: hard` bila sesuai) dan sesering mungkin menyertakan
  soal bergambar (diagram/gambar berlabel jelas).
- Soal bergambar jalur fabricated membawa `image_url` berupa path
  `/api/v1/uploads/<file>`; file gambar disimpan di
  `backend-agent/uploads/` dan sumber/lisensi gambar dicatat di
  `metadata` draft. Saat draft di-approve, gambar ikut tersimpan
  ke `questions.image_url`.
- Untuk gambar sederhana (diagram geometri/bangun datar), gambar
  **dibuat ulang sebagai skema bersih** dari ukuran dan tanda
  pada soal aslinya — bukan crop dari file sumber — agar tidak
  ada label terpotong dan tidak terbawa teks soal. File hasil
  buat ulang memakai nama baru yang belum pernah dipakai
  (menghindari cache browser atas nama file lama).
