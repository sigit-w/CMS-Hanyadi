# Decision Log — ADR-034

| Field | Isi |
|---|---|
| ID | ADR-034 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjut AUD-11) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-11; `pm-agent/tasks/phase6ak-backlog.md` |

## Konteks

Password/PIN awal peserta selama ini diturunkan dari nomor WA orang tua
(`defaultParticipantPassword` dan `credentialFromWa` di backend; PIN
registrasi publik juga hash dari digit WA), sehingga siapa pun yang
tahu nomor WA dapat menebak kredensial. Password juga tetap sama
selamanya kecuali di-reset admin. Lockout gagal login (5× → 15 menit)
sudah ada; yang belum ada adalah rahasia awal yang acak, kewajiban
mengganti pada login pertama, dan anti-bot pada pendaftaran publik.

## Keputusan

1. **Rahasia awal acak** — pembuatan akun peserta (siswa, peserta umum,
   konversi prospektus, konfirmasi registrasi mandiri) bila admin/
   sistem tidak memasok kredensial, memakai generator acak kriptografis:
   password 12 karakter untuk siswa, PIN 9 digit untuk umum. Username
   tetap format existing (jenjang+digit WA) karena username bukan
   rahasia dan sudah terlanjur dibagikan.
2. **Wajib ganti pada login pertama** — kolom
   `must_change_password` di `siswa` dan `prospektus` (migrasi `055`),
   diset `true` untuk semua akun existing yang punya kredensial dan
   setiap akun/reset baru. Login tryout maupun portal mengembalikan
   flag ini; klien wajib menampilkan form ganti password sebelum
   konten apa pun. Presentation service menolak memulai/mengirim
   jawaban (403 `PASSWORD_CHANGE_REQUIRED`) dan endpoint data portal
   menolak selain alur ganti password selama flag aktif.
3. **Endpoint ganti password peserta** — router baru
   `/api/v1/participant-account/change-password` menerima JWT peserta
   terikat sesi maupun sesi portal, memverifikasi password/PIN aktif,
   menulis hash baru (min. 8 karakter), **menghapus salinan plain**
   (`password_plain`/`pin_plain = NULL`) dan mematikan flag.
   Kandidat akun disambiguasi dengan memverifikasi kredensial aktif
   terhadap baris siswa/prospektus yang cocok.
4. **Anti-bot pendaftaran publik** — field honeypot + pemeriksaan
   waktu isi form minimum pada `POST /tryout-registration/:slug`, dan
   verifikasi Cloudflare Turnstile bila `TURNSTILE_SECRET_KEY` di-set
   di env backend (site key diekspos lewat info registrasi/branding
   untuk widget klien). Tanpa kunci, Turnstile tidak aktif dan tidak
   memblokir siapa pun. Login peserta/portal memakai verifikasi
   Turnstile yang sama bila secret terisi.
5. **Reset oleh admin tetap memicu wajib ganti** — password hasil
   reset admin hanya berlaku sampai login pertama pemilik akun.

## Konsekuensi

- Alur admin: salin kredensial hasil pembuatan (tetap tampil di BO
  sampai login pertama) → bagikan ke orang tua → peserta wajib
  mengganti saat login pertama di tryout atau portal.
- Setelah peserta mengganti sendiri, BO tidak lagi menampilkan
  password peserta tersebut (hanya `—`); reset admin adalah jalan
  pemulihan bila lupa.
- Akun existing yang masih memakai password lama akan diminta ganti
  sekali pada login berikutnya (backfill migrasi).

## Alternatif yang Dipertimbangkan

- OTP WA pada login pertama: ditolak untuk v1 — belum ada integrasi
  WA API (AUD-10 lanjutan); rahasia acak + wajib ganti menutup risiko
  tebakan tanpa dependensi eksternal baru.
- Turnstile wajib tanpa jalur opsional: ditolak — kunci Cloudflare
  adalah milik pemilik; kode disiapkan dan aktif begitu env diisi.
- Menghapus penyimpanan `password_plain` sekaligus: ditunda — BO
  masih membutuhkannya untuk menyalin kredensial awal sebelum login
  pertama; salinan dihapus otomatis saat peserta mengganti sendiri.
