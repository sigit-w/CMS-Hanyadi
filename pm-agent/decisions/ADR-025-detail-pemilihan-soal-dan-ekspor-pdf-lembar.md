# Decision Log — ADR-025

| Field | Isi |
|---|---|
| ID | ADR-025 |
| Tanggal | 2026-11-30 |
| Pemilik | PM |
| Status | accepted — 3 masukan pemilik diterima; siap dieksekusi BE/FE/QA/DOC/REL |
| Terkait task | PM-34, BE-49, FE-46, QA-46, DOC-17, REL-36 |
| Melanjutkan | Fase 6ac / `REL-35` GO; `REL-34` masih open; gate `REL-01…REL-35` tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Pemilik meminta tiga perubahan lanjutan:

1. Saat **Buat Lembar Soal**, pilihan soal harus menampilkan ringkasan detail seperti di Daftar Soal, misalnya `Esai · medium · kunci: ada · sumber: manual · pemakaian: 0 lembar aktif`.
2. Setiap baris pada **Daftar Lembar Soal** diberi tombol download; hasil unduhan berupa file PDF.
3. Semua file hasil download (`soal` dan `soal + kunci`) dirapikan karena padding/margin di dalam PDF masih tidak rapi.

Pemeriksaan awal 2026-11-30 setelah commit `88c67d2`:

- Halaman lembar soal ada di `frontend-agent/src/pages/QuestionSheets.jsx`; pemilih soal inline memakai `GET /question-sheets/question-picker` dan hanya menampilkan `Soal`, `Tipe`, `Jenjang`, `Mapel`, `Aksi` (`QuestionSheets.jsx:442-468`, `api.js:164-167`).
- Ringkasan Daftar Soal ada di `Dashboard.jsx:445` dengan label tipe, `difficulty`, `has_answer_key`, `source_type ?? 'manual'`, dan `usage_count ?? 0`.
- `QUESTION_SELECT` sudah mengembalikan `question_type`, `difficulty`, `source_type`, `source_label`, dan `has_answer_key` (`backend-agent/src/questions.js:102-119`).
- Picker endpoint belum memanggil `attachQuestionSheets()`, sehingga `usage_count` dan `sheets` belum tersedia di picker (`backend-agent/src/questionSheetRoutes.js:240-253`). Fungsi `attachQuestionSheets()` sudah menghitung pemakaian lembar aktif non-arsip (`questionSheetRoutes.js:188-213`).
- Ekspor tryout saat ini menghasilkan ZIP berisi PDF memakai writer kustom di `backend-agent/src/tryoutExport.js`; tidak ada dependency PDF/ZIP baru (`ADR-020`, `package.json:10-16`). Konstanta tata letak ada di `tryoutExport.js:1-8`, dan layout dibangun di `buildPdf()` `:76-136`.
- Endpoint ekspor existing: `GET /tryouts/:id/questions.zip` dan `GET /tryouts/:id/questions-with-keys.zip` (`tryoutRoutes.js:473-483`). Tombol unduh saat ini hanya ada di baris tryout (`TryoutManagement.jsx:642-664`, `:1187-1196`), bukan di baris lembar soal.
- Sumber soal hasil persetujuan draft n8n saat ini jatuh ke fallback `manual` karena `insertQuestion()` tidak meneruskan `source_system` (`researchSubmissionRoutes.js:218-232`, `questions.js:13-25`, `Dashboard.jsx:445`).

## Keputusan

1. **D1 — Fase dan gate.** Pekerjaan dicatat sebagai Fase 6ad dengan gate target `REL-36`. `REL-35` tetap GO, `REL-34` tetap open sampai deviasi lama ditutup, gate `REL-01…REL-35` tidak dibuka ulang, dan Fase 7 tetap dibatalkan.
2. **D2 — Ringkasan di pemilih soal.** Pemilih soal pada Buat Lembar Soal menampilkan ringkasan satu baris yang **sama persis dengan Daftar Soal**: `label tipe · difficulty · kunci: ada/belum · sumber: <source_type atau manual> · pemakaian: <usage_count> lembar aktif`. Tidak membuat format baru dan tidak mengubah makna field existing.
3. **D3 — Sumber dan kunci.** Nilai `sumber` mengikuti fallback Daftar Soal yang sudah ada (`source_type ?? 'manual'`). Nilai `kunci` memakai `has_answer_key` seperti Daftar Soal. Lineage `n8n` yang lebih akurat dan penghitungan kunci dari `question_statements` **tidak** masuk Fase 6ad; keduanya dicatat sebagai risiko terpisah.
4. **D4 — Pemakaian di picker.** Backend memperluas `GET /question-sheets/question-picker` dengan memanggil `attachQuestionSheets()` sehingga setiap baris membawa `usage_count` dan `sheets` dari lembar aktif non-arsip. Tidak ada migrasi DB; count dan pagination tetap konsisten dari query yang sama.
5. **D5 — Unduh per lembar soal.** Setiap baris Daftar Lembar Soal mendapat satu tombol **Unduh PDF**. Endpoint baru menghasilkan `application/pdf` langsung, satu file per lembar, berisi soal tanpa kunci, dengan nama file berbasis slug lembar. Permission memakai `question_sheets.manage`. Tidak menambah tombol kunci baru di halaman ini; ekspor `soal + kunci` tetap berada di tryout dan dilindungi `tryout_questions.key_export`.
6. **D6 — Perapian PDF.** Semua PDF hasil download—tryout `soal`, tryout `soal + kunci`, dan PDF lembar soal baru—memakai satu normalisator tata letak bersama: margin/padding konsisten, leading dan page break seragam, word-wrap tanpa karakter terpotong, indentasi opsi/pernyataan konsisten, serta blok header/kunci/pembahasan tidak saling menempel. Tidak menambah library PDF baru; keputusan ADR-020 dipertahankan.
7. **D7 — Frontend dan QA.** Frontend hanya memakai helper `blobRequest()` yang sudah ada untuk unduhan; tidak ada library PDF di frontend. QA wajib menambah skenario `Q6AD-01…Q6AD-08`, menjalankan regresi penuh, dan memastikan 16 deviasi lama tidak bertambah menjadi P0/P1 baru sebelum `REL-36` diputuskan.

## Konsekuensi

- OpenAPI picker perlu mendokumentasikan `difficulty`, `has_answer_key`, `source_type`, `source_label`, `usage_count`, dan `sheets`.
- Endpoint PDF lembar soal perlu didokumentasikan dengan header `Content-Disposition: attachment` dan `Content-Type` `application/pdf`.
- Generator `tryoutExport.js` perlu mengekspos primitive renderer yang dipakai ulang agar tidak ada dua implementasi layout.
- Perubahan layout PDF berpotensi menggeser jumlah halaman pada fixture lama; QA harus memperbarui ekspektasi struktural, bukan menambah deviasi baru.
- Tidak ada perubahan ke tryout, n8n, migrasi DB, RBAC, atau alur `need_review`.

## Alternatif yang Dipertimbangkan

- **Menambah kolom baru di tabel soal untuk ringkasan.** Ditolak karena field sudah tersedia; cukup memperluas respons picker.
- **Menghitung `usage_count` di frontend dari `GET /questions`.** Ditolak karena pemilih soal memakai endpoint berbeda dan pagination/count harus berasal dari backend.
- **Menyimpan PDF di browser dengan library baru.** Ditolak karena ADR-020 menetapkan pembangkitan PDF di backend dan QA melarang dependency PDF baru.
- **Menaruh kunci jawaban di PDF lembar soal baru.** Ditolak karena pemilik meminta file PDF biasa dan pemisahan kunci tetap mengikuti `tryout_questions.key_export`.
- **Membuka `REL-34` atau gate lama.** Ditolak; pekerjaan Fase 6ad berdiri sendiri di bawah `REL-36`.
