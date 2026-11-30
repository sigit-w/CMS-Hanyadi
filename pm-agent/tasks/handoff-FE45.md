# Handoff — FE-45

| Field | Isi |
|---|---|
| Task ID | FE-45 |
| Nama task | Tab soal/lembar, sub-tab pemakaian, filter lembar, pagination selector, dan notifikasi pop-up CMS |
| Agent pengirim | PM |
| Agent penerima | Frontend |
| Tanggal | 2026-11-30 |
| Status | review |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`, `pm-agent/tasks/phase6ac-backlog.md`
- Endpoint / UI: `#/questions`, `#/questions/new`, `#/question-sheets`, `#/question-sheets/new`, `#/questions/need-review`, semua halaman berpagination CMS
- Bukti: `frontend-agent/src/App.jsx:173-183`, `QuestionInput.jsx`, `Dashboard.jsx:24,402-408`, `QuestionSheets.jsx:27,328-526`, `NeedReview.jsx:25`, `components/ui/dialog.jsx`, pola tab di `TryoutManagement.jsx:960-975`

## Acceptance Criteria Terpenuhi

- [ ] AC2: `#/questions` menampilkan tab Buat Soal / Daftar Soal; `#/questions/new` langsung membuka tab Buat; `#/questions` membuka tab Daftar
- [ ] AC3: tab Daftar Soal memiliki sub-tab Belum Dipakai / Sudah Dipakai dan meneruskan `usage=unused|used` ke backend
- [ ] AC4: form Buat Soal mengirim draft ke endpoint manual `need_review`, bukan langsung `POST /questions`; halaman Need Review menampilkan penanda sumber manual
- [ ] AC5: `#/question-sheets` menampilkan tab Buat Lembar Soal / Daftar Lembar Soal; `#/question-sheets/new` langsung membuka tab Buat; edit tetap dapat diakses dari tab Daftar
- [ ] AC6: filter nama, jenjang, dan mapel tersedia di Daftar Lembar Soal dan diteruskan ke `GET /question-sheets`
- [ ] AC7: pemilih `10/20/50/100` tersedia di Dashboard, Need Review, dan QuestionSheets; preferensi tersimpan per halaman di `localStorage`; default 20
- [ ] AC8: `window.confirm` dan `<Alert>` hasil aksi di CMS diganti modal/toast; tidak ada notifikasi sukses/gagal yang hanya berupa banner inline
- [ ] AC9: build frontend sukses dan marker UI QA dapat menemukan tab/filter/pagination/toast

## Catatan Kendala / Risiko

- Tunggu kontrak BE-48 untuk `true_false_single`, `usage`, `name`, dan endpoint draft manual sebelum mengikat UI.
- Jangan membuat rute baru yang memutus bookmark lama; tab boleh dikontrol state/rute hash tambahan.
- Komponen pagination dan toast sebaiknya dibuat bersama agar tidak duplikat di tiga halaman.
- Toast harus tetap accessible; jangan menghilangkan peran/status pesan saat mengganti `<Alert>`.
- Tidak ada perubahan pada tryout agent di handoff ini; itu ada di TRY-24.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
