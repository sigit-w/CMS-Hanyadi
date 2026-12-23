# Decision Log — ADR-039

| Field | Isi |
|---|---|
| ID | ADR-039 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-17; `pm-agent/tasks/phase6ap-backlog.md` |

## Konteks

Soal-soal berkelompok (stimulus bacaan/diagram bersama untuk beberapa
pertanyaan, khas TKA/literasi) selama ini harus menyalin teks stimulus
ke stem setiap soal atau mengandalkan gambar, sehingga stimulus
duplikat dan tidak dapat ditelusuri sebagai satu kesatuan.

## Keputusan

1. **Kolom stimulus per soal** — `questions.stimulus TEXT` opsional
   (migrasi `057`), diisi bebas teks pada form manual, edit soal,
   dan kolom opsional `stimulus` pada impor. Penulis menempelkan
   stimulus yang sama pada soal-soal satu kelompok; tidak ada tabel
   stimulus terpisah pada v1.
2. **Tampil di semua permukaan pengerjaan** — stimulus dirender
   sebagai blok terpisah di atas stem pada halaman Tryout (CBT dan
   non-CBT), ikut payload presentation, dan muncul pada detail hasil
   level `score_explanation`. Di PDF hasil unduhan, stimulus dicetak
   sebelum stem soal.
3. **Tidak ada relasi kelompok** — tidak ada entitas kelompok soal;
   pengelompokan dinyatakan oleh kesamaan teks stimulus dan urutan
   soal pada lembar/sesi. Normalisasi tabel stimulus ditunda sampai
   pembuatan soal bergambar bersama benar-benar dibutuhkan.

## Konsekuensi

- Stimulus yang panjang terbayar ruang layar di perangkat peserta;
  penulis soal dapat memilih menaruhnya sebagai gambar bila lebih ringkas.
- Mengedit stimulus harus dilakukan pada setiap soal kelompok
  (keterbatasan v1 yang disadari dan didokumentasikan).
- Soal lama tetap valid tanpa stimulus (`NULL`).

## Alternatif yang Dipertimbangkan

- Tabel `question_stimuli` dengan FK: ditolak untuk v1 — UI pembuatan
  kelompok (pilih/baru stimulus di tiap form) jauh lebih besar dari
  nilai tambahnya pada volume soal saat ini.
- Stimulus selalu berupa gambar: ditolak — teks bacaan harus dapat
  dicari, disalin admin, dan dibaca pembaca layar.
