# ADR-046 — Draft Jawaban Server untuk Sesi Non-CBT

| Field | Isi |
|---|---|
| Status | accepted — diterapkan Fase 6bd (2026-12-25) |
| Terkait task | Fase 6bd (AUD-09 lanjutan); `pm-agent/tasks/phase6bd-backlog.md` |

## Konteks

Sesi CBT menyimpan draft per soal ke server (`tryout_cbt_drafts` melalui
attempt), sedangkan sesi non-CBT hanya menyimpan draft di
`localStorage` perangkat. Akibatnya jawaban non-CBT hilang bila
perangkat/browser berganti, dan jawaban yang belum terkirim saat tab
ditutup dapat hilang pada kedua mode.

## Keputusan

1. **Tabel terpisah** `tryout_answer_drafts` (migrasi `061`):
   `(owner_id, session_id, question_id)` unik, kolom `answer` JSONB
   (payload ternormalisasi server) dan `saved_value` JSONB (nilai
   tampilan klien untuk pemulihan). Owner adalah id peserta/pengguna
   sesuai `assignmentOwnerId` presentation.
2. **Endpoint presentation** `POST /presentation/drafts` (massal,
   maks 100 entri) dan `GET /presentation/drafts` dengan guard yang
   sama seperti submit-all (`requireTryoutSession`,
   `assertPasswordChanged`, sesi terbuka, soal terassign,
   `validateDraft`). Draft **tidak** pernah dibaca laporan/skor.
3. **Submit-all sukses menghapus** draft server sesi tersebut dalam
   transaksi yang sama.
4. **Klien**: jawaban non-CBT di-autosave ke server dengan debounce;
   saat memuat soal, draft server yang lebih baru dari draft lokal
   digabungkan. Pada `pagehide`, jawaban yang belum terkirim dikirim
   via `navigator.sendBeacon` — CBT ke autosave per soal, non-CBT ke
   endpoint drafts massal.
5. Draft lokal `localStorage` tetap dipertahankan sebagai lapisan
   pertama (bekerja tanpa jaringan); server adalah salinan yang
   dapat dipulihkan lintas perangkat.

## Konsekuensi

- Jawaban non-CBT yang belum disubmit tersimpan di server (data
  pribadi peserta dalam batas sesi yang sama dengan submission).
- Tabel bersifat aditif: rollback cukup revert kode, tabel boleh
  ditinggalkan kosong/nonaktif.
