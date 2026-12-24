# Decision Log — ADR-044

| Field | Isi |
|---|---|
| ID | ADR-044 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-16 (lanjutan); `pm-agent/tasks/phase6au-backlog.md` |

## Konteks

Tutor/pengajar selama ini hanya data induk di BO: jadwal dan payout
dibagikan admin secara manual. Belum ada akun login tutor sama sekali
(tabel `tutors` tidak memiliki kredensial).

## Keputusan

1. **Akun tutor opsional** — kolom `username` (unik, case-insensitive),
   `password_hash`, `must_change_password`, dan penghitung gagal login
   pada `tutors` (migrasi `060`). Tutor lama tanpa username tetap valid
   dan tidak dapat login portal sampai admin mengisinya. Password yang
   diset admin memicu wajib ganti saat login pertama (pola ADR-034).
2. **Sesi tutor terpisah** — tabel `tutor_sessions` tersendiri dan JWT
   `account_type='tutor'` dengan klaim `tutor.portal`; tidak memakai
   `auth_sessions` (constraint pemiliknya hanya user/participant).
3. **Portal tutor read-only** di `tutor.hanyadi.web.id` (folder
   `tutor-agent/`, pola statis Tryout/Portal): jadwal sendiri
   (mendatang + terakhir dengan status kehadiran tutor), rekap payout
   sendiri, profil fee, ganti password, logout. DNS subdomain
   ditambahkan pemilik di Cloudflare; vhost disiapkan di origin.
4. **Kredensial dikelola dari form Tutor BO** — buat tutor dapat
   mengisi username+password; ubah tutor dapat mereset password
   (kosongkan = tidak berubah) dan tombol aktif/nonaktif yang ada
   tetap tidak menyentuh kredensial.

## Konsekuensi

- Tutor tanpa akun tetap dikelola seperti sebelumnya; aktivasi portal
  per tutor bersifat opt-in lewat form BO.
- Payout yang dilihat tutor adalah catatan admin (status dan
  pembayaran tercatat) — portal tidak mengubah alur payout.
- Sesi tutor terpisah membuat pencabutan akses tutor cukup
  menonaktifkan tutor (middleware memeriksa `is_active`).

## Alternatif yang Dipertimbangkan

- Memakai akun CMS (contributors) untuk tutor: ditolak — tutor bukan
  operator BO dan tidak boleh memperoleh permission CMS apa pun;
  kredensial khusus portal lebih sempit permukaannya.
- Memakai ulang sesi peserta: ditolak — tutor bukan peserta tryout
  dan constraint sesi peserta terikat tryout/portal peserta.
