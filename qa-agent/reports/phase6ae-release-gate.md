# REL-37 — Release Gate Fase 6ae

| Item | Status |
|---|---|
| Migrasi `039` (`fee_amount`, `tryout_registrations`, token/status) dan `040` (`app_settings` rekening) | Lulus — terpasang di staging |
| Pengaturan Umum rekening bank | Lulus — tersimpan dan tampil di halaman pendaftaran publik |
| Biaya tryout dan URL pendaftaran otomatis | Lulus — create/patch menyimpan `fee_amount`, URL `/daftar/{slug}` dapat disalin |
| Form pendaftaran publik unified | Lulus — tanpa pilihan Umum/Peserta Didik, email/kelas opsional |
| Bukti pembayaran | Lulus — wajib bila biaya > 0, gambar/PDF, validasi tipe dan ukuran |
| Submit publik | Lulus — registrasi `pending`, peserta belum punya akun dan belum bisa login |
| Konfirmasi admin | Lulus — akun dibuat, seluruh sesi event terpasang, kredensial dapat disalin dan dipakai login |
| Konfirmasi idempotent | Lulus — tidak menggandakan peserta/keanggotaan/kredensial |
| Tolak pendaftaran | Lulus — status `rejected`, alasan tersimpan, tidak membuat akun |
| Akun siswa dari pendaftaran | Lulus — password default dibuat saat konfirmasi dan dapat dipakai login |
| Keamanan endpoint | Lulus — admin tanpa sesi `401`; token status invalid `404`; data publik tidak bocor |
| Skenario `Q6AE-01`…`Q6AE-10` | Lulus — 10/10 |
| Regresi penuh | Lulus — 241/257, 16 deviasi lama, 0 P0/P1 baru |
| Build CMS dan aset tryout | Lulus — `index-CRy-WOMf.js`, `app.js?v=28`, `styles.css?v=19` |
| Health layanan | Lulus — API `200`, presentation `200`, service aktif |
| Cleanup fixture | Lulus — events/peserta/registrasi uji `0`; rekening direset |
| Dokumentasi QA | Tersedia — laporan ini dan `phase6ae-report.md` |

Keputusan: **REL-37 GO**

Catatan: rollback rilis kembali ke `REL-36`; `REL-01…REL-36` tidak dibuka ulang dan Fase 7 tetap dibatalkan. Detail eksekusi dan perbaikan ada di `phase6ae-report.md`.
