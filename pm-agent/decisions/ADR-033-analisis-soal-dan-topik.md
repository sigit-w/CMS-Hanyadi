# Decision Log — ADR-033

| Field | Isi |
|---|---|
| ID | ADR-033 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan task pending; portal orang tua dahulu pada sesi sebelumnya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-05; `pm-agent/tasks/phase6aj-backlog.md` |

## Konteks

Bank soal tidak memiliki metadata topik/materi dan tidak ada analitik
per-butir: pengelola hanya tahu soal sudah/belum dipakai pada lembar.
Akibatnya kualitas soal tidak terukur empiris (soal terlalu mudah,
pengecoh tidak berfungsi, soal menahun tidak terdeteksi) dan remedial
per topik (AUD-15) tidak punya dasar.

## Keputusan

1. **Metadata topik** — kolom tunggal opsional `questions.topic`
   VARCHAR(128) (migrasi `054`), diisi bebas teks (bab/materi) lewat
   form manual, edit soal, dan kolom opsional `topik` pada impor
   CSV/XLSX. Bukan tabel normalisasi topik: bimbel satu lokasi dengan
   volume soal kecil; normalisasi dapat dilakukan belakangan tanpa
   mengubah API bila daftar topik tumbuh liar.
2. **Definisi analitik** — percobaan dan akurasi hanya dari submission
   yang sudah dinilai (`grading_status <> 'pending'`, versi `v1`),
   konsisten dengan laporan Fase 6ah. Pemakaian = jumlah lembar aktif
   non-arsip yang memuat soal (`question_sheet_questions`, definisi
   yang sama dengan pemilih lembar soal).
3. **Daya beda sederhana** — selisih rata-rata skor total sesi
   (persen) antara peserta yang menjawab benar vs salah pada butir
   itu, dihitung dari seluruh submission dinilai peserta tersebut
   pada sesi yang sama. Bukan point-biserial penuh; cukup untuk
   menandai butir yang tidak membedakan kemampuan. `null` bila salah
   satu kelompok kosong.
4. **Endpoint analitik** — `GET /reports/question-analysis`
   (daftar + ringkasan + daftar topik) dan
   `GET /reports/question-analysis/:id` (detail: distribusi pilihan
   jawaban untuk soal pilihan, akurasi per pernyataan untuk
   Benar/Salah multi, sesi terakhir). Guard
   `questions.read`/`tryout_reports.read`/`questions.write`.
5. **Halaman Analisis Soal** di grup Manajemen Soal BO. Tidak ada
   ekspor Excel pada v1 (backlog bila dibutuhkan).

## Konsekuensi

- Soal lama tetap `topic = NULL` dan tampil tanpa badge topik;
  filter topik hanya menyaring yang terisi.
- Impor lama tanpa kolom `topik` tetap diterima (header opsional,
  template baru menambahkan kolom di akhir agar file lama tidak rusak).
- Jawaban esai yang masih `pending` terlihat sebagai penanda
  “menunggu penilaian” pada daftar analitik, terhubung ke antrean
  Penilaian Esai Fase 6ah.

## Alternatif yang Dipertimbangkan

- Tabel topik ternormalisasi + relasi M:N: ditolak untuk v1 —
  overhead kurasi untuk tim kecil; kolom teks dengan filter ILIKE
  cukup dan dapat dimigrasikan belakangan.
- Point-biserial penuh per sesi: ditunda — butuh salinan definisi
  total skor yang disepakati; daya beda sederhana cukup sebagai sinyal.
- Menampilkan analitik di Laporan Tryout yang ada: ditolak — analitik
  butir bersifat lintas-sesi/bank soal, rumahnya Manajemen Soal.
