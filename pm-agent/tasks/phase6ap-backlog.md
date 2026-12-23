# Backlog — Fase 6ap: Stimulus Bersama (AUD-17)

| Field | Isi |
|---|---|
| Fase | Fase 6ap (AUD-17 audit 6ag) |
| Gate | `REL-47` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-039` |
| Status | done — deployed 2026-12-23; gate REL-47 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ao ter-commit `cc447f7`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Soal berkelompok dengan stimulus bersama (bacaan panjang untuk
beberapa pertanyaan) belum terwakili karena hanya ada field stem
per soal.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Migrasi `057`: `questions.stimulus TEXT`; backup DB pra-migrasi | BE-66 | done | REL-47 | ADR-039 D1 |
| R2 | Validasi create/update `stimulus` (trim, maks 10000, kosong→null; update dengan field mengirim kosong menghapus); insert/`QUESTION_SELECT`/UPDATE CASE memuat stimulus; impor membaca kolom opsional `stimulus` | BE-66 | done | REL-47 | ADR-039 D1 |
| R3 | Presentation: payload soal (attempt CBT, daftar, detail) memuat `stimulus`; hasil `score_explanation` memuat `stimulus` | PRES-11 | done | REL-47 | ADR-039 D2 |
| R4 | PDF unduhan: stimulus dicetak sebelum stem pada ekspor soal/soal+kunci dan PDF lembar | BE-66 | done | REL-47 | ADR-039 D2 |
| R5 | BO: textarea Stimulus pada form manual & edit soal; tampil di detail soal | FE-61 | done | REL-47 | ADR-039 D1 |
| R6 | Tryout: blok stimulus di atas stem saat pengerjaan dan pada panel hasil; bump aset + build ber-hash | TRY-31 | done | REL-47 | ADR-039 D2 |
| R7 | Skenario `Q6AP-*`: stimulus tembus create/edit/impor, tampil di payload presentation & hasil, ada di PDF | QA-58 | done | REL-47 | — |
| R8 | OpenAPI field stimulus, README backend/db, status board & README PM, ADR-039 ditautkan | DOC-28 | done | REL-47 | — |

## Acceptance Criteria

- **AC1:** Soal dapat menyimpan stimulus (manual/edit/impor); tanpa stimulus perilakunya identik soal lama.
- **AC2:** Peserta melihat stimulus sebagai blok terpisah di atas stem pada CBT maupun non-CBT, dan pada panel hasil bila level mengizinkan.
- **AC3:** PDF soal dan soal+kunci memuat stimulus sebelum stem soal terkait.
- **AC4 (Gate):** Migrasi `057` idempotent setelah backup; health 200 pasca-restart; build FE+aset Tryout sukses; tes `phase6ap.mjs` lulus termasuk integrasi dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-46 | PM | ADR-039, backlog ini, status board & README | — | REL-47 | done |
| BE-66 | Backend | Migrasi `057`, validasi/insert/update/impor/PDF stimulus | AC1, AC3 | REL-47 | done |
| PRES-11 | Presentation | Payload stimulus + hasil | AC2 | REL-47 | done |
| FE-61 | Frontend | Field stimulus BO (manual/edit/detail) | AC1 | REL-47 | done |
| TRY-31 | Tryout | Blok stimulus di pengerjaan & hasil | AC2 | REL-47 | done |
| QA-58 | QA | `phase6ap.mjs` statis + integrasi, cleanup fixture | AC4 | REL-47 | done |
| DOC-28 | Dokumentasi | OpenAPI, README, status board | AC4 | REL-47 | done |
| REL-47 | Release | Backup, migrasi, restart backend+presentation, build FE+aset, smoke | AC4 | REL-47 | done |

## Risiko & Catatan

- Stimulus per soal dapat berduplikasi antar soal satu kelompok
  (keterbatasan v1 per ADR-039); edit harus dilakukan pada tiap soal.
- Stimulus sangat panjang menghabiskan ruang layar perangkat peserta;
  penulis soal dianjurkan memakai gambar untuk stimulus visual panjang.
- PDF lembar soal dari `question_sheets/:id/questions.pdf` memakai
  loader ekspor yang sama — stimulus ikut tercetak lewat jalur itu.
