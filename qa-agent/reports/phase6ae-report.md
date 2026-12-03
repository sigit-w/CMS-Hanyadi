# Fase 6ae — Laporan QA

## Ruang Lingkup

- Migrasi `039`/`040`: `fee_amount`, `tryout_registrations`, status pembayaran, token status, relasi peserta, dan `app_settings` rekening.
- Pengaturan Umum: simpan/baca rekening bank dan tampilkan di halaman pendaftaran publik tryout berbayar.
- Buat/ubah tryout: biaya pendaftaran, URL pendaftaran otomatis, dan validasi biaya.
- Pendaftaran publik: form unified tanpa pilihan Umum/Peserta Didik, bukti bayar wajib bila biaya > 0, validasi file, status `pending`, cek status via token.
- Konfirmasi admin: akun baru dibuat saat konfirmasi, peserta dilampirkan ke seluruh sesi event, kredensial dapat disalin, konfirmasi idempotent.
- Tolak: status `rejected`, alasan tersimpan, tidak membuat akun, dan tidak dapat dibalik.
- Keamanan: endpoint admin wajib autentikasi/izin; endpoint publik tidak membocorkan data peserta lain; file bukti tidak diekspos dengan nama asli.
- Regresi penuh, cleanup fixture, dan rekomendasi gate `REL-37`.

## Eksekusi

- Perintah: dari `/opt/virtual-office-bank-soal/backend-agent`:
  `set -a; . ./.env; set +a; QA_ADMIN_PASSWORD="$BOOTSTRAP_ADMIN_PASSWORD" NODE_OPTIONS=--max-old-space-size=128 npm test -- --test-concurrency=1`
- Skenario baru: `Q6AE-01`…`Q6AE-10` di `qa-agent/tests/phase6ae.mjs`.
- `QA_ADMIN_PASSWORD` hanya diambil dari `BOOTSTRAP_ADMIN_PASSWORD` di `.env`; secret tidak dicetak.
- API direstart setelah perbaikan backend (`systemctl restart bank-soal-api.service`).
- Fixture uji events/peserta/registrasi `QA6AE-*` dihapus di `after()`; data rekening direset ke nilai semula; file bukti uji dihapus.

## Hasil

- `Q6AE-01`…`Q6AE-10`: **10/10 lolos**, 0 gagal.
- Regresi penuh final: **241/257 lolos**, **16 gagal**, 0 cancelled, 0 skipped, 0 todo.
- 16 kegagalan sama dengan deviasi lama yang sudah diterima pemilik: `S-31`, `S-02`, `L-01`, `Q6V-01`, `Q6V-04`, `Q6X-01`…`Q6X-04`, `Q6Y-01`…`Q6Y-05`, `Q6Z-02`, `Q6Z-03`.
- Tidak ada kegagalan P0/P1 baru.
- Health API `200`, presentation `200`; service API aktif.
- Fixture `QA6AE-*`: events `0`, peserta `0`, registrasi `0` setelah cleanup.

## Perbaikan Saat QA

| Temuan | Severity | Penyebab | Perbaikan |
|---|---|---|---|
| Konfirmasi pendaftaran `siswa` gagal `500` | P1 | Registrasi siswa tidak punya `password_hash`/`password_plain`; constraint `tryout_participants_jenis_check` menolak insert dan kredensial tidak bisa dipakai login | `tryoutRoutes` membuat password default saat konfirmasi, menyimpan hash/plain ke registrasi, lalu memakai kredensial itu untuk akun siswa; helper dipusatkan di `identity.js` |
| `GET /tryouts/:id/participants` gagal `500` saat ada registrasi | P1 | Query memakai `SELECT DISTINCT` dengan `ORDER BY COALESCE(...)` yang tidak ada di select list | Tambah alias `sort_at` ke select list dan pakai alias itu di `ORDER BY` |
| `PS-01` gagal membandingkan peserta | P2 | Endpoint peserta tryout kini mengembalikan `id` numerik, sedangkan fixture lama membandingkan string | Assertion `phase6r.mjs` memakai perbandingan numerik |
| Marker regresi lama tidak sesuai UI 6ae | P2 | Test lama masih mencari label/kolom/versi aset sebelum 6ae | Marker `N-04`, `P5-14`, `Q6AA-05/06`, `Q6AC-09`, `J-08`, `U-06`, `U-09`, `QS-06`, `Q6W-01`, dan `T-02` disinkronkan ke kontrak baru |

## Catatan

- Migrasi `039`/`040` sudah terpasang di staging; QA tidak menjalankan migrasi baru.
- Perubahan QA 6ae dipisahkan dari pekerjaan Research Agent yang belum di-commit.
- Gate rilis tercatat di `phase6ae-release-gate.md`.
