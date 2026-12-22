# Decision Log — ADR-031

| Field | Isi |
|---|---|
| ID | ADR-031 |
| Tanggal | 2026-12-22 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan Fase 2; payment gateway diskip) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-02/AUD-03/AUD-09/AUD-10; `pm-agent/tasks/phase6ah-backlog.md` |

## Konteks

Audit Fase 6ag menemukan: (1) peserta tidak bisa melihat hasil sama sekali
— pesan konfirmasi Tryout menyatakan hasil hanya untuk administrator,
sehingga loop belajar putus setelah submit; (2) soal esai selalu dinilai
salah otomatis (`gradeAnswer` hanya membandingkan teks dan kunci esai
umumnya kosong), jawaban singkat hanya exact-match, dan tidak ada UI
koreksi manual. Pemilik meminta Fase 2 dikerjakan dahulu dengan payment
gateway diskip karena belum ada rencana integrasi.

## Keputusan

1. **Visibilitas hasil per sesi** — kolom baru `tryout_sessions.result_visibility`
   (`admin` | `score` | `score_explanation`, default `admin`) dan
   `result_release_at` (opsional). Default `admin` mempertahankan perilaku
   lama untuk semua sesi existing. Dapat diatur saat buat tryout
   (level sesi, fallback level tryout) dan sesudahnya lewat
   `PATCH /tryouts/:id/result-visibility` yang berlaku untuk semua sesi
   tryout tersebut (mengikuti pola `PATCH /tryouts/:id/cbt`).
2. **Endpoint hasil peserta** — `GET /api/v1/presentation/result`
   (presentation service, auth peserta terikat slug). Menghormati level:
   `admin`/belum rilis waktu/belum selesai tidak membocorkan skor, kunci,
   maupun pembahasan. Level `score` hanya ringkasan; `score_explanation`
   menambah per-soal: jawaban peserta, status benar/salah, kunci teks,
   pembahasan tersimpan saat submit, dan catatan penilai. Denominator
   skor adalah jawaban yang sudah dinilai; yang masih pending dilaporkan
   terpisah. Endpoint ini sengaja **tidak** memanggil `assertEventOpen`
   agar hasil bisa dibuka setelah tryout berakhir; seluruh aksi ujian
   tetap tertutup oleh gerbang waktu yang ada.
3. **Login peserta pasca-akhir** — refresh sesi peserta yang semula mati
   tepat di `ends_at` kini boleh berlanjut bila sesi mengizinkan rilis
   hasil (`result_visibility <> 'admin'`). Login baru memang tidak pernah
   digerbang `ends_at`. Aksi mengerjakan soal tetap tertolak setelah
   akhir oleh `assertEventOpen` di presentation service.
4. **Penilaian manual** — kolom baru `tryout_submissions.grading_status`
   (`auto` | `pending` | `manual`), `graded_by`, `graded_at`, `grade_note`.
   Esai masuk `pending` saat submit (nilai placeholder `is_correct=false`
   tidak ikut skor); jawaban singkat tetap auto exact-match tetapi dapat
   di-override manual. Permission baru tunggal `tryout_grading.manage`
   (seed migrasi, hanya dianugerahkan ke `admin` awalnya; pemilik dapat
   menganugerahkan ke role guru lewat UI Kelola Role). Submit ulang
   me-reset penilaian manual. Laporan tryout & progres tidak menghitung
   submission `pending` sebagai salah: denominator memakai yang sudah
   dinilai dan jumlah pending dilaporkan terpisah.
5. **Template WA kredensial** — teks salin di komponen `CredentialCopy`
   menjadi template siap tempel WA bila tautan sesi diberikan
   (sapaan nama + link + username + PIN/password + pengingat keamanan).
   Tanpa WA API/broadcast pada fase ini (AUD-10 otomatisasi tetap backlog).
6. **Payment gateway (AUD-07) dibatalkan dari roadmap saat ini** atas
   instruksi pemilik 2026-12-22 — bukan ditunda ke fase berikutnya.
   Alur bukti bayar manual tetap seperti sebelumnya.

## Konsekuensi

- Migrasi `052` aditif dan idempotent; sesi/submission existing tidak
  mengubah perilaku (default `admin`/`auto`, kecuali backfill submission
  esai menjadi `pending`).
- Kebijakan lama di tes QA “peserta tidak menerima skor” (`tryout.mjs`
  T-02) harus diperbarui: skor sekarang sah hanya melalui endpoint hasil
  yang tergerbang level; kunci mentah (`correct_key`) tetap tidak pernah
  dikirim ke klien.
- Pembahasan yang dilihat peserta adalah snapshot `explanation` saat
  submit; mengedit soal setelahnya tidak mengubah hasil yang sudah
  terkirim (konsisten dengan perilaku laporan yang ada).

## Alternatif yang Dipertimbangkan

- Rilis hasil global (bukan per sesi): ditolak — kebutuhan antar-tryout
  berbeda (tryout sekolah vs latihan internal).
- Skor parsial otomatis untuk esai/jawaban singkat: ditolak — tidak ada
  rubrik terstruktur; penilaian manual + catatan adalah jalan yang jujur.
- Portal orang tua penuh pada fase ini: ditunda ke batch Fase 2 berikutnya
  (butuh keputusan model akun orang tua terhadap `siswa`).
