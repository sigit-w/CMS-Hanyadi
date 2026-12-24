# Backlog — Fase 6at: Outbox WhatsApp (AUD-10 lanjutan)

| Field | Isi |
|---|---|
| Fase | Fase 6at (AUD-10 lanjutan, infra siap provider) |
| Gate | `REL-51` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-043` |
| Status | done — deployed 2026-12-23; gate REL-51 GO (pengiriman nyata menunggu env provider pemilik) |
| Pemilik | PM |
| Melanjutkan | Fase 6as ter-commit `45a1c55`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Belum ada kredensial WhatsApp API milik pemilik. Fase ini membangun
outbox + sender generik yang berjalan dry-run sampai env provider
diisi, dengan pemicu konfirmasi registrasi dan generate tagihan.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Migrasi `059` tabel `notification_outbox`; config env `WA_API_BASE_URL`/`WA_API_TOKEN` | BE-68 | done | REL-51 | ADR-043 D1/D2 |
| R2 | `waNotify.js`: normalisasi nomor (62), `enqueueWhatsApp`, `processWhatsAppOutbox` (dry-run bila env kosong; POST `{to,body}` Bearer bila terisi; status sent/failed) | BE-68 | done | REL-51 | ADR-043 D2 |
| R3 | Hook konfirmasi registrasi (akun baru saja): pesan kredensial tryout; hook generate tagihan bulanan: pengingat per tagihan baru | BE-68 | done | REL-51 | ADR-043 D1 |
| R4 | `GET /notifications/outbox` + `POST /notifications/process` (guard `reports.read`) | BE-69 | done | REL-51 | ADR-043 D3 |
| R5 | Halaman Antrean WhatsApp di BO (grup Setting): daftar + tombol Proses Antrean + hasil proses | FE-66 | done | REL-51 | ADR-043 D3 |
| R6 | Skenario `Q6AT-*`: enqueue→dry-run menandai baris tanpa env; nomor tak valid ditolak enqueue; endpoint tergerbang | QA-62 | done | REL-51 | — |
| R7 | OpenAPI notifications, README backend/db (env WA), status board & README PM, ADR-043 ditautkan | DOC-32 | done | REL-51 | — |

## Acceptance Criteria

- **AC1:** Konfirmasi registrasi akun baru dan generate tagihan membuat baris outbox queued dengan nomor ternormalisasi `62…` dan teks pesan yang benar.
- **AC2:** Proses antrean tanpa env provider menandai baris `dry_run` (bukan hilang); dengan env, baris menjadi `sent`/`failed` sesuai respon provider.
- **AC3:** Daftar/proses hanya untuk `reports.read`; kegagalan enqueue tidak menggagalkan aksi pemicu.
- **AC4 (Gate):** Migrasi `059` idempotent setelah backup; health 200 pasca-restart; build FE sukses; tes `phase6at.mjs` lulus termasuk integrasi dry-run dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-50 | PM | ADR-043, backlog ini, status board & README | — | REL-51 | done |
| BE-68 | Backend | Migrasi `059`, config WA, `waNotify.js`, hook registrasi & tagihan | AC1, AC2 | REL-51 | done |
| BE-69 | Backend | Endpoint outbox list/process | AC2, AC3 | REL-51 | done |
| FE-66 | Frontend | Halaman Antrean WhatsApp BO | AC2 | REL-51 | done |
| QA-62 | QA | `phase6at.mjs` statis + integrasi dry-run, cleanup fixture | AC4 | REL-51 | done |
| DOC-32 | Dokumentasi | OpenAPI, README, status board | AC4 | REL-51 | done |
| REL-51 | Release | Backup, migrasi, restart backend, build FE, smoke; rollback = revert commit (tabel aditif dibiarkan) | AC4 | REL-51 | done |

## Risiko & Catatan

- Aktivasi nyata menunggu pemilik mengisi `WA_API_BASE_URL` dan
  `WA_API_TOKEN` di env service backend; sampai itu, semua proses
  pengiriman berstatus `dry_run` dan tidak ada pesan terkirim.
- Format payload sender (`POST {base}/messages` JSON `{to, body}`
  Bearer) adalah kontrak generik minimal; penyesuaian ke provider
  spesifik (mis. template message resmi) dilakukan saat provider dipilih.
- Pesan kredensial hanya dibuat untuk akun baru hasil konfirmasi —
  reset password admin tidak memicu pesan WA (menghindari sebaran
  kredensial baru lewat antrean).
