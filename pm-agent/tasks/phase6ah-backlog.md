# Backlog — Fase 6ah: Rilis Hasil Peserta, Penilaian Esai & Template WA

| Field | Isi |
|---|---|
| Fase | Fase 6ah (Fase 2 audit 6ag — batch inti) |
| Gate | `REL-39` (target; GO setelah QA-50) |
| Tanggal | 2026-12-22 |
| ADR | `ADR-031` |
| Status | done — deployed 2026-12-22; gate REL-39 GO terbatas (regresi parsial, lihat status board) |
| Pemilik | PM |
| Melanjutkan | Fase 6ag (AUD-01/AUD-09 sebagian/AUD-13 done); `REL-34` tetap open; `REL-38` menunggu smoke runtime QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks / Keputusan Pemilik

Pemilik meminta Fase 2 audit dilanjutkan dahulu, dengan payment gateway
(AUD-07) **diskip — belum ada rencana integrasi** (dicatat batal pada
Fase 6ag). Batch ini mengerjakan inti loop belajar: AUD-02 (rilis hasil),
AUD-03 (penilaian esai/jawaban singkat), AUD-10 bagian template WA.
Yang **tidak** masuk batch ini (tetap backlog Fase 2 berikutnya):
portal siswa/orang tua & tutor (AUD-16), analitik butir soal + metadata
topik (AUD-05), editor matematika/rich text (AUD-04), automasi WA API
(AUD-10 lanjutan), hub sesi peserta penuh (AUD-14), kehadiran siswa
(AUD-06). Alasan urutan: rilis hasil adalah prasyarat nilai dari
penilaian manual; ketiganya satu alur data yang sama.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Kolom `result_visibility` (`admin` default) + `result_release_at` per sesi; diatur saat create (level tryout + override sesi) dan `PATCH /tryouts/:id/result-visibility` untuk semua sesi | BE-52 | done | REL-39 | ADR-031 D1 |
| R2 | `GET /presentation/result`: gerbang level/waktu/selesai; ringkasan (total, dinilai, benar, salah, pending, persen dari yang dinilai) dan detail per soal hanya pada level `score_explanation`; tanpa `assertEventOpen` | PRES-08 | done | REL-39 | ADR-031 D2 |
| R3 | Refresh sesi peserta pasca-`ends_at` boleh lanjut bila sesi mengizinkan rilis hasil; aksi ujian tetap tertutup setelah akhir | BE-53 | done | REL-39 | ADR-031 D3 |
| R4 | `grading_status` (`auto` default) + `graded_by/at` + `grade_note` pada submission; esai → `pending` saat submit (CBT finalize, submit-all, submit per soal); submit ulang me-reset penilaian manual | PRES-09/BE-54 | done | REL-39 | ADR-031 D4 |
| R5 | Permission `tryout_grading.manage` (seed + admin); API daftar penilaian `GET /tryout-gradings` (filter `pending`, `session_id`, `search`) dan `PUT /tryout-gradings/:submissionId` (`is_correct`, `grade_note`) | BE-54 | done | REL-39 | ADR-031 D4 |
| R6 | Laporan tryout, ekspor XLSX, dan progres siswa tidak menghitung `pending` sebagai salah (denominator = dinilai; pending dilaporkan) | BE-54 | done | REL-39 | ADR-031 D4 |
| R7 | BO: field visibilitas hasil pada form sesi + dialog Atur Hasil di daftar tryout; halaman Penilaian Esai (filter sesi, cari peserta, Benar/Belum tepat + catatan) | FE-49 | done | REL-39 | ADR-031 D1/D4 |
| R8 | BO: `CredentialCopy` mendukung prop `url` — teks salin menjadi template WA (sapaan, link, username, PIN) | FE-50 | done | REL-39 | ADR-031 D5 |
| R9 | Tryout peserta: panel hasil setelah selesai & saat login ulang sesi selesai; pesan konfirmasi submit menjadi netral; bump aset `styles.css?v=25`/`app.js?v=34` + marker QA tersinkron | TRY-28 | done | REL-39 | ADR-031 D2 |
| R10 | Skenario `Q6AH-01…` lolos, regresi terkait tidak menambah P0/P1 baru, build FE + `node --check` + `git diff --check` OK | QA-50 | done | REL-39 | — |
| R11 | OpenAPI jalur baru, `db/schema.sql`, README backend/db, status board & README PM sinkron; AUD-07 ditandai batal di 6ag | DOC-20 | done | REL-39 | — |

## Acceptance Criteria

- **AC1 (R1):** Tryout/session existing tetap `admin` (peserta tidak melihat hasil) sampai admin mengubah; PATCH result-visibility mengubah semua sesi tryout terkait dan responsnya memuat nilai baru.
- **AC2 (R2/R9):** Peserta sesi `score` melihat ringkasan tanpa kunci/pembahasan; `score_explanation` melihat detail per soal termasuk kunci & pembahasan & catatan penilai; sebelum `result_release_at` atau sebelum selesai hanya status umum tanpa angka.
- **AC3 (R2/R3):** Hasil bisa dibuka setelah jadwal tryout berakhir (login baru + refresh), tetapi mengerjakan soal baru tetap ditolak; peserta sesi lain tetap 403 pada endpoint hasil.
- **AC4 (R4/R5/R7):** Jawaban esai yang disubmit berstatus `pending` dan muncul di Penilaian Esai; menilai “Benar/Belum tepat” + catatan mengubah status menjadi `manual`, tercatat penilai & waktunya, dan skor laporan berubah mengikuti; pending tidak masuk denominator skor.
- **AC5 (R4):** Peserta yang submit ulang (non-CBT) membuat penilaian manual terdahulu kembali `auto`/`pending` sesuai tipe soal.
- **AC6 (R8):** Teks tersalin dari CredentialCopy dengan konteks tryout berisi sapaan nama, tautan, username, dan PIN/password; tanpa konteks URL format lama tetap.
- **AC7 (Gate):** Migrasi `052` idempotent; backup DB pra-migrasi ada; health API/presentation 200 pasca-restart; build frontend sukses di batas memori server; tidak ada migrasi/perubahan di luar daftar file fase ini selain sinkronisasi marker/dokumen.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-38 | PM | ADR-031, backlog 6ah, penanda AUD-07 batal di 6ag, status board & README | — | REL-39 | done |
| BE-52 | Backend | Migrasi `052` (kolom hasil + grading + permission), create/PATCH result visibility, `SESSION_SELECT` | AC1, AC7 | REL-39 | done |
| BE-53 | Backend | Refresh peserta pasca-akhir khusus sesi rilis hasil | AC3 | REL-39 | done |
| BE-54 | Backend | API `tryout-gradings` list/PUT + penyesuaian denominator laporan/XLSX/progres | AC4, AC5 | REL-39 | done |
| PRES-08 | Presentation | Grading pending untuk esai di semua jalur submit + endpoint `GET /presentation/result` | AC2–AC5 | REL-39 | done |
| FE-49 | Frontend | Form sesi visibilitas hasil, dialog Atur Hasil, halaman Penilaian Esai + nav | AC1, AC4 | REL-39 | done |
| FE-50 | Frontend | Template WA pada `CredentialCopy` (+ wiring URL sesi di halaman peserta tryout) | AC6 | REL-39 | done |
| TRY-28 | Tryout | Panel hasil peserta, netralkan pesan submit, bump aset | AC2, AC3 | REL-39 | done |
| QA-50 | QA | Skenario Q6AH + regresi terkait, cleanup fixture | AC7 | REL-39 | done |
| DOC-20 | Dokumentasi | OpenAPI/schema/README/status sinkron | AC7 | REL-39 | done |
| REL-39 | Release | Backup, migrasi, restart 2 service, build FE, smoke live; rollback = revert commit + migrasi kolom aditif dibiarkan | AC7 | REL-39 | done |

## Risiko & Catatan

- Presentation service dan backend API membaca tabel yang sama; kolom
  baru bersifat aditif dengan default aman sehingga urutan deploy
  (migrasi → restart) tidak memutus peserta yang sedang mengerjakan CBT.
- `is_correct` tetap `NOT NULL` sebagai placeholder `false` untuk
  pending; semua perhitungan skor wajib menyaring `grading_status`.
  QA wajib menguji satu sesi berisi esai pending di laporan, XLSX, dan
  progres agar tidak ada denominator lama yang tertinggal.
- Login peserta pasca-akhir hanya membuka endpoint hasil: seluruh jalur
  ujian di presentation service tetap memanggil `assertEventOpen`.
- `grade_note` tampil ke peserta hanya pada level `score_explanation`
  setelah dinilai manual; teks bebas penilai tidak boleh berisi data
  pribadi peserta lain (dijaga lewat UI, bukan validasi server).
- Kredensial fixture QA dibersihkan oleh QA-50; `auth_sessions` hasil
  smoke manual dibersihkan manual seperti pola purge AGENTS.md.
