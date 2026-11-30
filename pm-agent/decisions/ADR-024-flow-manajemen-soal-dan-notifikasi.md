# Decision Log — ADR-024

| Field | Isi |
|---|---|
| ID | ADR-024 |
| Tanggal | 2026-11-30 |
| Pemilik | PM |
| Status | accepted — 8 masukan pemilik diterima; siap dieksekusi BE/FE/TRY/N8N/QA/DOC/REL |
| Terkait task | PM-33, BE-48, FE-45, TRY-24, N8N-02, QA-45, DOC-16, REL-35 |
| Melanjutkan | Fase 6ab / `REL-34` masih open; gate `REL-01…REL-33` tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Pemilik meminta perubahan flow manajemen soal sebagai berikut:

1. Tipe soal Benar/Salah saat ini berupa multi pernyataan. Tambahkan **satu tipe baru** yang hanya menerima satu jawaban Benar/Salah seperti implementasi lama. Tipe `true_false` yang sekarang **tidak diganti** dan tetap multi jawaban.
2. Halaman Daftar & Buat Soal dibagi menjadi tab **Buat Soal** dan **Daftar Soal**.
3. Tab Daftar Soal dibagi lagi menjadi dua tab: soal yang **belum pernah dipakai** di lembar soal dan soal yang **pernah dipakai** di lembar soal.
4. Saat membuat soal, draft masuk ke **need review** dahulu; setelah dinyatakan lolos baru dipindahkan ke Daftar Soal.
5. Halaman Lembar Soal dibagi menjadi tab **Buat Lembar Soal** dan **Daftar Lembar Soal**.
6. Tab Daftar Lembar Soal diberi filter berdasarkan **nama**, **jenjang**, dan **mapel**.
7. Semua halaman yang menampilkan daftar/list dengan pagination memberi pengguna pilihan jumlah data per halaman.
8. Semua notifikasi di CMS dan di frontend tryout dibuat sebagai pop-up, bukan `alert`/inline banner.

Pemeriksaan awal 2026-11-30:

- `backend-agent/src/validate.js:6` memakai `true_false` sebagai tipe multi pernyataan; `ADR-012` sebelumnya secara eksplisit mengganti tipe lama dan menolak penambahan tipe baru, sehingga keputusan ini mengganti D7 ADR-012 untuk poin tersebut.
- Blueprint tipe lama masih ada di commit `d3a7918`: `true_false` saat itu masuk `CHOICE_TYPES`, memakai `question_options` dan tepat satu `answer_key`.
- `frontend-agent/src/App.jsx:173-179` merender `QuestionInput` dan `Dashboard` bertumpuk; `QuestionSheets.jsx:328-526` juga menggabungkan form dan daftar dalam satu halaman.
- Sinyal pemakaian soal sudah ada lewat `attachQuestionSheets()` di `backend-agent/src/questionSheetRoutes.js:188-213`, tetapi `GET /questions` belum punya filter `usage`.
- `POST /questions` masih memanggil `insertQuestion()` yang menulis status `approved` langsung (`backend-agent/src/questions.js:21-25`); alur `need_review` sudah tersedia di `research_submissions` dari migrasi `035`.
- `GET /question-sheets` sudah menerima `mapel` dan `jenjang` (`questionSheetRoutes.js:257-288`), tetapi belum `name`.
- `PAGE_SIZE=20` di-hardcode di `Dashboard.jsx:24`, `NeedReview.jsx:25`, dan `QuestionSheets.jsx:27`; belum ada komponen pagination bersama.
- Tidak ada `alert()` native di source; yang ada adalah 10 `window.confirm` di CMS, 42 pemakaian `<Alert>` inline, dan 2 `askConfirmation()` di `tryout-agent/app.js:82-90`. Tryout sudah punya toast di `app.js:74-80`.

## Keputusan

1. **D1 — Fase dan gate.** Masuk Fase 6ac dengan gate target `REL-35`. `REL-34` tetap open sampai deviasi regresi lama ditutup; `REL-01…REL-33` tidak dibuka ulang; Fase 7 tetap dibatalkan.
2. **D2 — Tipe Benar/Salah baru.** Tambahkan tipe baru `true_false_single` dengan label UI **Benar/Salah (1 Jawaban)**. Tipe existing `true_false` tetap **Benar/Salah (Multi Pernyataan)**. Tipe baru memakai `question_options` tetap Benar/Salah dan tepat satu `answer_key`, mengikuti blueprint commit `d3a7918`; tidak membuat tabel baru. Tidak ada konversi otomatis data lama.
3. **D3 — Tab soal dan pemakaian.** Halaman `#/questions` menampilkan dua tab: **Buat Soal** dan **Daftar Soal**. Rute lama `#/questions/new` membuka tab Buat, `#/questions` membuka tab Daftar. Di tab Daftar ada sub-tab **Belum Dipakai** dan **Sudah Dipakai**. “Sudah dipakai” berarti `usage_count > 0` dari lembar soal aktif non-arsip, mengikuti definisi Fase 6z. Filter `usage=unused|used` diproses di backend agar pagination dan total konsisten.
4. **D4 — Need review untuk input manual.** `POST /questions` tidak lagi dipakai langsung oleh form Buat Soal. Form mengirim draft ke endpoint baru dengan `source_system='manual'` dan status `need_review`. Halaman Need Review memakai UI yang sama untuk draft n8n dan manual. Tombol lolos memanggil `insertQuestion()` sehingga soal masuk Daftar Soal dengan status `approved`; tombol tolak mengubah status draft. Import CSV/XLSX **belum** dimasukkan ke alur review pada Fase 6ac dan tetap menjadi catatan risiko.
5. **D5 — Tab dan filter lembar soal.** Halaman `#/question-sheets` menampilkan tab **Buat Lembar Soal** dan **Daftar Lembar Soal**. Rute lama `#/question-sheets/new` membuka tab Buat. Filter Daftar Lembar Soal terdiri dari `name` (ILIKE), `jenjang`, dan `mapel`; filter dikirim ke backend dan memengaruhi count/pagination.
6. **D6 — Ukuran halaman.** Setiap halaman berpagination menyediakan pilihan `10 / 20 / 50 / 100` data per halaman. Preferensi disimpan per halaman di `localStorage` dengan kunci unik, bukan global. Default tetap 20 agar perilaku lama tidak berubah. Halaman tanpa pagination tidak wajib mengubah apa pun.
7. **D7 — Notifikasi pop-up.** Semua notifikasi sukses/gagal dan konfirmasi di CMS serta tryout memakai pop-up/toast/modal. `window.confirm` dan `askConfirmation()` diganti modal; `<Alert>` inline untuk hasil aksi diganti toast. Tryout mempertahankan toast yang sudah ada dan hanya mengganti konfirmasi native. Aset `styles.css` dan `app.js` di tryout wajib dibump versinya.
8. **D8 — Keselarasan n8n.** Workflow research agent tetap mengirim draft `need_review`; prompt/daftar tipe soal ditambah `true_false_single` agar draft riset dapat memakai tipe baru. Tidak mengubah endpoint, RBAC, atau ledger usage n8n.
9. **D9 — Isolasi regresi.** Tidak mengubah login peserta, URL sesi, format laporan tryout, kredensial, dan gate lama. QA wajib menjalankan skenario baru `Q6AC-01…Q6AC-10` plus regresi penuh sebelum `REL-35` diputuskan.

## Konsekuensi

- Diperlukan migrasi baru untuk memperluas CHECK `question_type` pada `questions` dan `research_submissions`; tipe `true_false` tidak boleh berubah makna.
- Template CSV/XLSX, validator importer, OpenAPI, label UI, prompt n8n, dan fixture QA harus menyertakan `true_false_single` secara konsisten.
- Endpoint draft manual perlu menangani payload gambar dari form existing; bila upload tidak didukung draft, backend harus menolak dengan pesan yang jelas sebelum draft dibuat.
- Perubahan filter `usage` dan `name` menyentuh query count/list; total halaman harus dihitung dari filter yang sama.
- Tidak ada komponen pagination bersama saat ini; FE perlu membuatnya sebelum mengganti tiga halaman yang hardcoded.
- ADR-012 tetap berlaku untuk riwayat multi pernyataan; hanya keputusan “tidak membuat tipe baru” yang diganti oleh ADR-024.

## Alternatif yang Dipertimbangkan

- **Mengubah `true_false` menjadi satu jawaban.** Ditolak karena pemilik eksplisit meminta penambahan dan tipe multi existing harus dipertahankan.
- **Membagi soal belum/sudah dipakai hanya di frontend.** Ditolak karena total dan pagination akan tetap global; filter harus ada di backend.
- **Menyimpan preferensi ukuran halaman global.** Ditolak karena pemilik meminta pengaturan per halaman.
- **Membuka `REL-34` atau gate lama.** Ditolak; pekerjaan dicatat sebagai Fase 6ac / `REL-35` dan `REL-34` tetap menunggu penutupan deviasi lama.
