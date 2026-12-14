# Decision Log — ADR-028

| Field | Isi |
|---|---|
| ID | ADR-028 |
| Tanggal | 2026-12-14 |
| Pemilik | PM / Pemilik produk |
| Status | **accepted & implemented** |
| Terkait | Migrasi `048_rbac_crud_granular.sql`; semua router backend; `App.jsx`/`Dashboard.jsx`; OpenAPI `x-rbac-matrix`; Laporan Sistem |
| Keputusan | Semua CRUD dashboard diguard granular per operasi dengan fallback payung lama |

## Konteks

Inventarisasi 2026-12-14 menemukan 140 route backend. Semuanya sudah berpermission
(kecuali endpoint auth dan publik yang memang publik secara desain), tetapi hanya
22 kode permission yang benar-benar dipakai guard. Database sejak awal menanam
kode CRUD granular (`mapels.create/read/update/delete`, `participants.*`,
`program_belajar.*`, `question_sheets.*`, `questions.update/delete`, `roles.*`,
`users.*`, `tryouts.*`) yang tidak pernah ditegakkan — route memakai payung
`*.manage`/`questions.write`. Area Bimbel bahkan belum punya kode per operasi.

## Keputusan

1. **Granular per operasi** untuk seluruh resource dashboard:
   `GET → <resource>.read`, `POST → <resource>.create`,
   `PUT/PATCH → <resource>.update`, `DELETE → <resource>.delete`.
2. **Fallback kompatibilitas**: guard berbentuk
   `authorizeAny('<resource>.<op>', '<resource>.manage')` — khusus soal juga
   menerima `questions.write` — sehingga role custom lama pemegang payung tetap
   berfungsi tanpa perubahan data.
3. **Kode baru** (migrasi `048`, total kini 80 permission): CRUD lengkap untuk
   `bimbel_tutor`, `bimbel_room`, `bimbel_schedule`, `bimbel_billing`,
   `bimbel_payout`; plus `bimbel_billing_model.read`, `settings.read`,
   `settings.update`, `research_queries.update`. Seluruhnya dianugerahkan ke
   role `admin` (kini 79/80).
4. **Pengecualian yang disengaja**: `tryout_questions.key_export` tetap tidak
   diberikan ke role mana pun termasuk `admin`; endpoint auth (`/auth/*`) dan
   publik (pendaftaran tryout, branding publik) tetap tanpa permission
   dashboard; laporan tryout/progres siswa tetap `tryout_reports.read`;
   aksi review soal tetap `questions.review`; ubah password tetap
   `users.password.write`.
5. **Frontend**: menu digerbang kode `.read` (dan `users.create` untuk Buat
   User); helper `can()` mengenali payung lama sehingga role lama tetap melihat
   menu/tombol yang sesuai; tombol soal memakai `questions.create/update/delete`.
6. **Dokumentasi**: matriks RBAC di `info.x-rbac-matrix` OpenAPI dan README
   backend (§ Hak Akses), slide baru di Laporan Sistem, catatan di PM board.

## Dampak

- Role custom kini bisa diberi akses sebagian (mis. hanya baca, hanya buat)
  per resource tanpa mengubah kode.
- Kode `*.manage` lama tidak dihapus: tetap menjadi payung sah dan tercatat di
  matriks; penghapusan hanya bila peran payung benar-benar tidak dipakai lagi.
- `bimbel_billing.delete` dan `bimbel_payout.delete` seed-nya ada meski belum
  ada route DELETE — konsisten untuk kelengkapan matriks.
