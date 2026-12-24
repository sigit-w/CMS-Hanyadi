# Decision Log — ADR-042

| Field | Isi |
|---|---|
| ID | ADR-042 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-20 (lite); `pm-agent/tasks/phase6as-backlog.md` |

## Konteks

AUD-20 meminta integrasi kalender dan kelas online. Kredensial
Google OAuth pemilik belum tersedia, sehingga sinkronisasi dua arah
tidak dapat dikerjakan sekarang. Yang dapat diberikan tanpa kredensial
eksternal adalah tautan meeting per sesi dan feed kalender yang
dapat dilanggan aplikasi kalender keluarga (Google Calendar
mendukung langganan URL iCal tanpa OAuth).

## Keputusan

1. **Kolom `meeting_url`** pada `bimbel_sessions` (migrasi `058`),
   dapat diisi admin pada form sesi manual; sesi hasil generate dari
   template bernilai kosong sampai admin menambahkannya. Duplikasi
   sesi menyalin tautan yang sama.
2. **Feed iCal portal** — `GET /parent/calendar-link` (sesi portal)
   mengembalikan URL feed bertanda token HMAC (`participant_id` +
   secret JWT) untuk anak efektif; `GET /parent/calendar.ics`
   memverifikasi token dan menyajikan VCALENDAR (90 hari ke depan,
   7 hari ke belakang) berisi program, pengajar, ruangan, dan
   tautan meeting. Berlaku untuk patron Google Calendar/Apple/
   Outlook tanpa login tambahan.
3. **Tautan meeting juga tampil di portal** pada baris jadwal
   mendatang bila terisi.

## Konsekuensi

- Orang tua dapat berlangganan jadwal dari aplikasi kalender favorit;
  pencabutan token dilakukan dengan mengganti secret JWT (efek samping
  global) — token per peserta didik tetap dapat diterbitkan ulang.
- Sesi online yang dibuat via generate massal memerlukan pengisian
  tautan per sesi oleh admin pada v1.

## Alternatif yang Dipertimbangkan

- Google Calendar API dua arah: ditunda sampai pemilik menyediakan
  kredensial OAuth; feed iCal tidak menghalangi migrasi nanti.
- Tautan meeting di level program (bukan sesi): ditolak — tautan
  kelas online umumnya per sesi/pengajar dan dapat berganti.
