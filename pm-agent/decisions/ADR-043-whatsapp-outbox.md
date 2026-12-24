# Decision Log — ADR-043

| Field | Isi |
|---|---|
| ID | ADR-043 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-10 (lanjutan); `pm-agent/tasks/phase6at-backlog.md` |

## Konteks

Tidak ada pengiriman pesan otomatis saat ini: kredensial tryout
disalin manual admin ke WA, tagihan bimbel tidak diingatkan. Belum ada
akun provider WhatsApp API milik pemilik, sehingga pengiriman nyata
tidak dapat diaktifkan dari kode saja.

## Keputusan

1. **Pola outbox** — pesan dibuat sebagai baris `notification_outbox`
   (migrasi `059`) pada aksi pemicu (konfirmasi registrasi tryout
   untuk akun baru, generate tagihan bulanan), bukan dikirim inline
   di dalam transaksi aksi.
2. **Sender generik** — `processWhatsAppOutbox` mengirim POST JSON
   `{to, body}` ke `WA_API_BASE_URL/messages` dengan Bearer
   `WA_API_TOKEN`. Bila env belum diisi, baris ditandai `dry_run`
   (tercatat, tidak terkirim) — perilaku dapat diaudit sebelum
   provider aktif.
3. **Kendali manual** — daftar antrean dan tombol proses di BO
   (guard `reports.read`); tidak ada scheduler internal pada v1
   (penjadwalan dapat memakai klik admin atau cron n8n ke endpoint
   proses yang sama).
4. **Tanpa kredensial di pesan ulang** — pesan konfirmasi registrasi
   memuat username dan PIN/password awal akun baru sebagaimana
   alur salin kredensial existing, karena peserta membutuhkannya
   untuk login pertama; setelah wajib ganti (ADR-034) pesan semacam
   itu tidak lagi dikirim untuk reset.

## Konsekuensi

- Aktivasi produksi cukup mengisi dua env dan menekan Proses;
  antrean dry-run lama tidak terkirim ulang otomatis (status sudah
  terminal) dan dapat dihapus kurasi manual bila tidak relevan.
- Kegagalan provider menandai baris `failed` dengan respon singkat
  untuk tindakan admin, tanpa menggagalkan aksi pemicu.

## Alternatif yang Dipertimbangkan

- Kirim inline saat konfirmasi/tagihan: ditolak — kegagalan provider
  akan menggagalkan transaksi bisnis dan pesan mudah hilang.
- Menunggu provider pasti sebelum membangun apa pun: ditolak —
  outbox + dry-run memberi nilai audit/antrean segera dan aktivasi
  menjadi perubahan env semata.
