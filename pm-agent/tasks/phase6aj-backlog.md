# Backlog — Fase 6aj: Metadata Topik & Analisis Soal

| Field | Isi |
|---|---|
| Fase | Fase 6aj (Fase 2 audit 6ag — AUD-05) |
| Gate | `REL-41` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-033` |
| Status | done — deployed 2026-12-23; gate REL-41 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ai ter-commit `505b7e5`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Task pending audit Fase 6ag yang dikerjakan pada batch ini adalah
AUD-05: metadata topik soal + analitik kualitas butir (percobaan,
akurasi, pemakaian lembar, terakhir dipakai, distribusi pengecoh,
daya beda sederhana). Payment gateway tetap diskip per pemilik.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Migrasi `054`: `questions.topic VARCHAR(128)` + index; backup DB pra-migrasi; `db/schema.sql` sinkron | BE-56 | done | REL-41 | ADR-033 D1 |
| R2 | Validasi create/update menerima `topic`/`topik` (trim, maks 128, kosong→null; update dengan field ada mengosongkan bila dikirim kosong) | BE-56 | done | REL-41 | ADR-033 D1 |
| R3 | Insert + `QUESTION_SELECT` + UPDATE soal memuat `topic`; impor membaca kolom opsional `topik`/`topic`; template CSV/XLSX berkolom `topik` di akhir | BE-56 | done | REL-41 | ADR-033 D1 |
| R4 | `GET /reports/question-analysis`: filter search/mapel/jenjang/topik/status/min_attempts/sort; agregat per soal (percobaan dinilai, akurasi, pending, lembar aktif, terakhir dipakai), daya beda sederhana, ringkasan + daftar topik | BE-57 | done | REL-41 | ADR-033 D2/D3/D4 |
| R5 | `GET /reports/question-analysis/:id`: detail soal + statistik, distribusi pilihan (PG) / akurasi pernyataan (TF), sesi terakhir | BE-57 | done | REL-41 | ADR-033 D4 |
| R6 | BO: input Topik pada form soal manual & edit soal; badge topik di daftar/detail soal | FE-52 | done | REL-41 | ADR-033 D1 |
| R7 | BO: halaman Analisis Soal (filter, ringkasan, tabel akurasi/pemakaian/daya beda, dialog detail pengecoh) + menu Manajemen Soal | FE-53 | done | REL-41 | ADR-033 D4/D5 |
| R8 | Skenario `Q6AJ-*`: topik tembus create/edit/impor, analitik benar terhadap fixture, detail pengecoh | QA-52 | done | REL-41 | — |
| R9 | OpenAPI jalur analitik + schema `topic`, README backend/db, status board & README PM | DOC-22 | done | REL-41 | — |

## Acceptance Criteria

- **AC1:** Soal yang dibuat/diimpor/di-edit dengan topik menyimpannya; tanpa topik tetap diterima (`NULL`); impor file lama tanpa kolom topik tetap berhasil.
- **AC2:** Daftar analitik hanya menghitung submission dinilai (pending esai terpisah sebagai penanda), akurasi = benar/dinilai, pemakaian mengikuti definisi lembar aktif; filter topik/mapel/jenjang/search dan urutan bekerja.
- **AC3:** Daya beda terisi hanya bila ada peserta benar dan salah pada butir itu; detail butir menampilkan distribusi pilihan peserta untuk PG dan akurasi per pernyataan untuk TF.
- **AC4 (Gate):** Migrasi `054` idempotent setelah backup; health 200 pasca-restart; build FE sukses; tes `phase6aj.mjs` lulus termasuk integrasi dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-40 | PM | ADR-033, backlog ini, status board & README | — | REL-41 | done |
| BE-56 | Backend | Migrasi `054`, validate/questions/routes/impor/template topik | AC1, AC4 | REL-41 | done |
| BE-57 | Backend | Endpoint analitik daftar + detail di `tryoutReportRoutes.js` | AC2, AC3 | REL-41 | done |
| FE-52 | Frontend | Field topik pada QuestionInput & edit soal Dashboard | AC1 | REL-41 | done |
| FE-53 | Frontend | Halaman Analisis Soal + nav | AC2, AC3 | REL-41 | done |
| QA-52 | QA | `phase6aj.mjs` statis + integrasi, cleanup fixture | AC4 | REL-41 | done |
| DOC-22 | Dokumentasi | OpenAPI, schema, README, status board | AC4 | REL-41 | done |
| REL-41 | Release | Backup, migrasi, restart backend, build FE, smoke; rollback = revert commit (kolom `topic` aditif dibiarkan) | AC4 | REL-41 | done |

## Risiko & Catatan

- Importer mewajibkan header lama; `topik` sengaja opsional dan
  ditambahkan di akhir template agar file pengguna existing tidak rusak.
- Perhitungan daya beda membaca submission peserta terkait; dibatasi
  daftar soal hasil filter (maks 200 soal, guard 100k baris submission
  → daya beda `null` bila terlampaui, bukan gagal total).
- Topik teks bebas dapat tumbuh tidak konsisten (ejaan ganda); filter
  memakai ILIKE dan daftar topik distinct membantu kurasi manual.
  Normalisasi tabel topik tetap opsi lanjutan.
