# Backlog — Fase 6am: Audit Log Aksi Sensitif (AUD-12)

| Field | Isi |
|---|---|
| Fase | Fase 6am (AUD-12 audit 6ag) |
| Gate | `REL-44` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-036` |
| Status | done — deployed 2026-12-23; gate REL-44 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6al ter-commit `fee8824`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Audit Fase 6ag (AUD-12) meminta jejak untuk aksi sensitif: diskon,
pembayaran, payout, approve soal, reset password, perubahan hak akses.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Migrasi `056` tabel `audit_logs` append-only + index; backup DB pra-migrasi | BE-62 | done | REL-44 | ADR-036 D1 |
| R2 | Helper `logAudit` + pencatatan pada diskon invoice, pembayaran invoice, status/bayar payout | BE-62 | done | REL-44 | ADR-036 D2 |
| R3 | Pencatatan pada konfirmasi/tolak registrasi, approve/reject draft riset, reset password peserta, update permission role, ganti password peserta | BE-62 | done | REL-44 | ADR-036 D2 |
| R4 | `GET /api/v1/audit-logs` guard `reports.read` (filter aksi/aktor/tanggal, limit/offset) | BE-63 | done | REL-44 | ADR-036 D3 |
| R5 | Halaman Log Aktivitas BO (grup Setting) + API helper | FE-58 | done | REL-44 | ADR-036 D3 |
| R6 | Skenario `Q6AM-*`: baris audit muncul untuk reset password & update permission dengan aktor benar; endpoint menolak tanpa permission | QA-55 | done | REL-44 | — |
| R7 | OpenAPI audit-logs, README backend/db, status board & README PM | DOC-25 | done | REL-44 | — |

## Acceptance Criteria

- **AC1:** Setiap aksi sensitif di R2/R3 menghasilkan satu baris `audit_logs` dengan aktor, aksi, entitas, detail aman (tanpa kredensial), dan waktu.
- **AC2:** Log hanya dapat dibaca role berpermission `reports.read`; tidak ada endpoint ubah/hapus log.
- **AC3 (Gate):** Migrasi `056` idempotent setelah backup; health 200 pasca-restart; build FE sukses; tes `phase6am.mjs` lulus termasuk integrasi dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-43 | PM | ADR-036, backlog ini, status board & README | — | REL-44 | done |
| BE-62 | Backend | Migrasi `056`, `audit.js`, hook di semua aksi sensitif | AC1 | REL-44 | done |
| BE-63 | Backend | Endpoint daftar audit-logs + mount router | AC2 | REL-44 | done |
| FE-58 | Frontend | Halaman Log Aktivitas + nav Setting | AC2 | REL-44 | done |
| QA-55 | QA | `phase6am.mjs` statis + integrasi, cleanup fixture | AC3 | REL-44 | done |
| DOC-25 | Dokumentasi | OpenAPI, README, status board | AC3 | REL-44 | done |
| REL-44 | Release | Backup, migrasi, restart backend, build FE, smoke; rollback = revert commit | AC3 | REL-44 | done |

## Risiko & Catatan

- Log ditulis setelah aksi utama berhasil; kegagalan tulis log hanya
  ke console (tidak menggagalkan respons) agar aksi operasional tidak
  gagal karena tabel jejak.
- Detail menyimpan nilai bisnis (nominal/status/alasan) yang memang
  sudah tercatat di tabel operasional; kredensial tidak pernah dicatat.
- Retensi/arsip log dan ekspor ditunda sampai volume nyata teramati.
