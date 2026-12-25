# Backlog — Fase 6bd: AUD-09 Lanjutan (sendBeacon + Draft Server Non-CBT)

| Field | Isi |
|---|---|
| Fase | Fase 6bd (AUD-09 lanjutan dari backlog Fase 6ag; instruksi pemilik 2026-12-25) |
| Gate | `REL-60` (target) |
| Tanggal | 2026-12-25 |
| ADR | ADR-046 (draft jawaban server untuk sesi non-CBT) |
| Status | done — deployed 2026-12-25; gate REL-60 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6bc ter-commit `cb07e1d`; catatan audit backlog `a8a3048`; gate lain tidak dibuka ulang |

## Konteks

AUD-09 sebagian selesai pada Fase 6ag: indikator simpan CBT, draft lokal
non-CBT di `localStorage`, dan flush `pendingSaves` saat submit/finalize.
Yang belum: (1) jawaban yang **belum sempat terkirim saat tab ditutup**
bisa hilang — tidak ada flush `sendBeacon` pada `pagehide`; (2) draft
non-CBT hanya hidup di perangkat yang sama — tidak ada autosave ke
server sehingga jawaban tidak dapat dilanjutkan dari perangkat lain.

## Requirement

| ID | Requirement | Owner | Status | Gate |
|---|---|---|---|---|
| R1 | Tabel `tryout_answer_drafts` (migrasi 061) + endpoint presentation `POST/GET /presentation/drafts` (validasi soal terassign & payload sama seperti autosave CBT; upsert per peserta+sesi+soal) | BE-76 | done | REL-60 |
| R2 | Submit-all sukses menghapus draft server sesi tersebut; draft tidak pernah masuk skor/laporan sebelum submit resmi | BE-76 | done | REL-60 |
| R3 | Klien tryout: autosave server non-CBT (debounce) untuk jawaban yang berubah; gabung draft server saat memuat soal (server yang lebih baru menang); draft lokal tetap dipertahankan | TRY-31 | done | REL-60 |
| R4 | Klien tryout: pada `pagehide`, jawaban belum terkirim dikirim via `navigator.sendBeacon` — CBT ke endpoint autosave per soal, non-CBT ke endpoint drafts massal | TRY-31 | done | REL-60 |

## Acceptance Criteria

- **AC1:** Peserta non-CBT yang menjawab lalu menutup tab: jawaban ada di draft server dan pulih saat sesi dibuka lagi (termasuk dari perangkat/browser lain).
- **AC2:** Jawaban CBT yang masih dalam proses simpan saat tab ditutup terkirim lewat beacon ke autosave attempt.
- **AC3:** Draft (lokal maupun server) tidak pernah terhitung pada skor/laporan; setelah submit-all berhasil draft server terhapus.
- **AC4 (Gate):** Tes `phase6bd.mjs` lulus termasuk integrasi drafts POST→GET→submit-all→kosong; build tryout sukses; presentation restart sehat.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-61 | PM | Backlog ini, ADR-046, status board & README | — | REL-60 | done |
| BE-76 | Backend (presentation) | Migrasi 061 + endpoint drafts + cleanup saat submit-all | AC1–AC3 | REL-60 | done |
| TRY-31 | Tryout | Autosave server non-CBT + restore gabungan + beacon `pagehide` | AC1, AC2 | REL-60 | done |
| QA-70 | QA | `phase6bd.mjs` statis + integrasi drafts | AC4 | REL-60 | done |
| REL-60 | Release | Backup + migrasi 061, restart presentation, build tryout, smoke; rollback = revert commit (tabel aditif dibiarkan) | AC4 | REL-60 | done |
