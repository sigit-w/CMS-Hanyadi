
## Fase 6bd (2026-12-25) — Draft Server Non-CBT + Beacon (AUD-09 lanjutan, ADR-046)

- Tabel `tryout_answer_drafts` (migrasi `061`): satu draft per (owner, sesi, soal) berisi payload ternormalisasi + `saved_value` tampilan.
- `GET /api/v1/presentation/drafts` memuat draft sesi peserta; `POST /api/v1/presentation/drafts` menyimpan massal (maks 100) dengan validasi yang sama seperti autosave CBT (`validateDraft`, soal terassign, sesi terbuka, bukan sesi CBT). Draft tidak pernah masuk skor/laporan.
- `submit-all` yang sukses menghapus draft server sesi tersebut dalam transaksi yang sama.
