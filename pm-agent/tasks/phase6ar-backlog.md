# Backlog — Fase 6ar: Portal Wali Multi-Anak (AUD-16 lanjutan)

| Field | Isi |
|---|---|
| Fase | Fase 6ar (AUD-16 lanjutan) |
| Gate | `REL-49` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-041` |
| Status | done — deployed 2026-12-23; gate REL-49 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6aq ter-commit `f55b709`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Portal orang tua Fase 6ai terikat satu anak per login. Fase ini
menambahkan pemilih anak sekeluarga (WA orang tua sama) di portal.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | `requireParent` menyelesaikan anak efektif: header `x-child-id` divalidasi ke keluarga WA sama (normalisasi digit +62→0); tanpa header memakai pemilik sesi; di luar keluarga → 403 | BE-66 | done | REL-49 | ADR-041 D2 |
| R2 | Semua endpoint data portal (`me` profile, invoices, schedules, results) memakai anak efektif; `/me` menyertakan daftar `children` sekeluarga | BE-66 | done | REL-49 | ADR-041 D2/D3 |
| R3 | Portal: pemilih anak (tersimpan di perangkat), header `x-child-id` pada semua request data, muat ulang data saat berpindah anak; bump aset + build ber-hash | FE-63 | done | REL-49 | ADR-041 D3 |
| R4 | Skenario `Q6AR-*`: berpindah anak sekeluarga berhasil, anak di luar keluarga 403, tanpa header = pemilik sesi | QA-60 | done | REL-49 | — |
| R5 | README backend, status board & README PM, ADR-041 ditautkan | DOC-30 | done | REL-49 | — |

## Acceptance Criteria

- **AC1:** Login dengan kredensial anak pertama; memilih anak kedua (WA sama) menampilkan profil/tagihan/jadwal/hasil anak kedua.
- **AC2:** `x-child-id` di luar keluarga (termasuk ID tak dikenal) ditolak 403 dan tidak membocorkan data; tanpa header perilaku seperti Fase 6ai.
- **AC3 (Gate):** Tanpa migrasi; restart backend sehat; build aset portal sukses; tes `phase6ar.mjs` lulus termasuk integrasi dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-48 | PM | ADR-041, backlog ini, status board & README | — | REL-49 | done |
| BE-66 | Backend | Resolusi anak efektif di `requireParent` + `children` pada `/me` | AC1, AC2 | REL-49 | done |
| FE-63 | Frontend | Pemilih anak + header `x-child-id` di portal | AC1 | REL-49 | done |
| QA-60 | QA | `phase6ar.mjs` statis + integrasi, cleanup fixture | AC3 | REL-49 | done |
| DOC-30 | Dokumentasi | README, status board | AC3 | REL-49 | done |
| REL-49 | Release | Restart backend, build aset portal, smoke; rollback = revert commit | AC3 | REL-49 | done |

## Risiko & Catatan

- Keluarga ditentukan oleh kesamaan nomor WA orang tua ternormalisasi;
  nomor yang ditulis berbeda format (spasi/strip) tetap terdeteksi,
  nomor yang benar-benar berbeda tidak.
- Gerbang wajib ganti password tetap menilai akun pemilik sesi
  (ADR-034), bukan anak efektif yang dipilih.
- Akun wali terpisah (satu kredensial keluarga) tetap backlog lanjutan.
