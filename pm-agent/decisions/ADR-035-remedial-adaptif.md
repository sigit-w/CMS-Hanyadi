# Decision Log — ADR-035

| Field | Isi |
|---|---|
| ID | ADR-035 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-15; `pm-agent/tasks/phase6al-backlog.md` |

## Konteks

Fase 6aj menambahkan metadata topik dan analitik butir. Remedial
(AUD-15) yang direncanakan adalah generator paket latihan adaptif:
dari hasil tryout, sistem menyusun soal dari bank soal (yang belum
pernah dikerjakan peserta) pada topik lemah, lalu peserta
mengerjakannya sebagai sesi tryout biasa.

## Keputusan

1. **Topik lemah** dari submission dinilai (`grading_status <> 'pending'`)
   yang questions-nya bertopik: akurasi < 60% dengan minimal 2 percobaan,
   terurut naik, maksimal 3 topik. Bila tidak ada yang memenuhi, diambil
   satu topik akurasi terendah yang punya percobaan.
2. **Soal rekomendasi** — `approved`, topik sama persis, belum pernah
   dikerjakan peserta pada versi mana pun, urut kesulitan non-easy dulu
   lalu pemakaian lembar terendah, maks. 10 per topik (maks. 30 total).
3. **Pembuatan paket** adalah tryout event baru non-CBT berumur 7 hari
   dengan satu sesi per mapel (`result_visibility='score_explanation'`,
   peserta terikat otomatis). Soal dimasukkan langsung sebagai
   `tryout_session_questions` sesi remedial — tanpa lembar soal — karena
   paket dibangkitkan per peserta; halaman peserta/presentation service
   tidak membedakan asal-usul soal sesi.
4. **Dua pintu pembuatan** dengan logika service yang sama
   (`remedial.js`): admin dari halaman Progres Siswa, dan peserta
   sendiri dari portal/tryout (endpoint sesi peserta). Tidak ada
   penjadwalan otomatis pada v1.

## Konsekuensi

- Peserta tanpa data topik (semua soal lama belum bertopik) mendapat
  jawaban kosong yang jelas, bukan paket acak.
- Setiap pembuatan membuat event/sesi baru; riwayat remedial terlihat
  di daftar tryout seperti tryout biasa dan dapat dihapus admin lewat
  jalur hapus tryout existing.
- Soal yang sudah dipakai di paket remedial tetap dapat direkomendasikan
  lagi untuk peserta lain; pengecualian hanya per peserta.

## Alternatif yang Dipertimbangkan

- Remedial sebagai lembar soal + tryout lewat form Buat Tryout:
  ditolak — setiap paket perorangan akan memenuhi daftar lembar soal,
  dan alur form tidak cocok untuk pembuatan satu klik.
- Penjadwalan otomatis mingguan: ditunda — butuh keputusan cadence dan
  notifikasi (AUD-10 lanjutan) lebih dahulu.
