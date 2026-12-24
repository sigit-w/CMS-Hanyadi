# Backlog — Fase 6av: Regresi Penuh & Penutupan REL-34

| Field | Isi |
|---|---|
| Fase | Fase 6av (penutupan gate `REL-34`) |
| Gate | `REL-34` (ditutup GO pada fase ini) |
| Tanggal | 2026-12-24 |
| ADR | — (tidak ada keputusan produk baru; satu perbaikan determinisme `eventIdFor`) |
| Status | done — regresi penuh hijau 2026-12-24 |
| Pemilik | PM/QA |
| Melanjutkan | Seluruh fase 6ag–6au; `REL-38` dinyatakan selesai di catatan 6au; gate selain `REL-34` tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

`REL-34` terbuka sejak Fase 6ab karena 17 deviasi regresi lama.
Pemilik menyatakan data saat ini adalah data testing UAT yang boleh
ditimpa/diganti tanpa backup, sehingga regresi penuh dapat dijalankan
langsung di database ini (bukan staging ADR-030). Run pertama:
**281 pass / 65 fail di 32 suite**. Kegagalan dipilah menjadi:
marker versi/header usang, fixture peserta terkena gerbang wajib
ganti password (ADR-034), bacaan bundle satu file yang kini ter-split,
ekspektasi kredensial WA lama, fixture TKA yang hilang, dan satu bug
produk asli (lihat perbaikan).

## Hasil akhir

Regresi penuh terakhir: **346 pass / 0 fail / 1 skipped** di 50 suite
(skip lama di `auth-rbac`). Rincian dan klasifikasi perbaikan ada di
`qa-agent/reports/phase6av-report.md`.

## Perbaikan produk pada fase ini

- `eventIdFor` di `tryoutRoutes.js` deterministik: prioritas ke
  `tryout_events`, lalu sesi. Cara lama (UNION tanpa ORDER BY)
  mengembalikan baris arbitrer saat ID event dan ID sesi bertabrakan,
  sehingga konfirmasi registrasi dapat salah event (404
  “Registrasi tidak ditemukan” pada event yang valid).
- `normalizeSessionDefinitions` menolak `mapel_code`/`mapel`
  top-level (sebelumnya diam-diam diabaikan) agar tidak ada sesi
  yang terbuat dengan mapel berbeda dari maksud pemanggil.

## Catatan data

Beberapa suite memakai `activeTryoutContext` yang menggeser jendela
waktu sesi fixture terpilih; jadwal sesi 3 (satu-satunya data UAT
pemilik) dipulihkan ke pola awalnya setelah run. Data fixture lain
dari suite umumnya dibersihkan oleh `after()` masing-masing suite.
