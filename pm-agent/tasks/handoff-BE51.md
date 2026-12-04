# Handoff — BE-51

| Field | Isi |
|---|---|
| Task ID | BE-51 |
| Nama task | Fase 6af Backend: audit existing, schema Bimbel, jadwal/konflik, billing, payroll, Branding, RBAC |
| Agent pengirim | PM (`pm-agent`) |
| Agent penerima | Backend (`backend-agent`) |
| Tanggal | 2026-12-04 |
| Status | backlog |

## Artifact yang Diserahkan

- Path file: `pm-agent/tasks/phase6af-backlog.md`
- Existing references: `db/migrations/018_program_belajar.sql`, `db/migrations/024_siswa_prospektus_kredensial.sql`, `db/migrations/034_jenjang_soal_lembar_tryout_program.sql`, `db/migrations/040_app_settings_bank_account.sql`, `backend-agent/src/programBelajarRoutes.js`, `backend-agent/src/participantRoutes.js`, `backend-agent/src/settingsRoutes.js`
- Endpoint / UI: existing `/api/v1/participants`, `/api/v1/program-belajar`, `/api/v1/settings/*`, `#/bimbel/siswa`, `#/bimbel/program-belajar`, `#/mapels`
- Bukti: kondisi existing dicatat di backlog 2026-12-04.

## Acceptance Criteria Terpenuhi

- [ ] Audit `siswa`, `program_belajar`, `program_belajar_schedules`, `app_settings`; **tidak duplikasi master siswa/paket**.
- [ ] Schema tutor/pengajar, ruang kelas (+kapasitas), `program_belajar_mapel`, enrollment, sesi, kehadiran, pembayaran paket, cicilan, fee/payout pengajar.
- [ ] Satu siswa biasanya 1 paket aktif; satu paket multi-mapel; satu pengajar per sesi.
- [ ] `billing_mode=monthly|upfront`; monthly `monthly_amount`+`monthly_due_day`+`billing_start_date`; upfront total `program_belajar.biaya` full/cicilan di awal; tenor konfigurabel; pecah rata + pembulatan tenor terakhir; tanpa denda; tanpa pro-rata.
- [ ] API jadwal + validasi konflik pengajar/siswa/ruang + ruang cocok jadwal + cek kapasitas ruang; recurring schedule existing dipertahankan.
- [ ] API generate tagihan bulanan + status + pembayaran siswa.
- [ ] API hitung fee bulanan pengajar + `fee_mode=flat_monthly|per_session` default `flat_monthly` + payout bulanan + rekonsiliasi sesi terlaksana + status + riwayat.
- [ ] Branding storage + upload CMS logo/nama + Tryout logo/nama; key `app_settings` terpisah; PNG/JPG/WebP + max size; public read; fallback; logo 300x300; CMS name title/login/sidebar/metadata.
- [ ] Permission RBAC eksplisit; dokumentasi OpenAPI; migrasi idempotent + backup; test negative/positive.

## Catatan Kendala / Risiko

- Jangan menganggap `program_belajar.manage` otomatis mencakup billing/payroll tanpa keputusan PM.
- Pertanyaan terbuka nominal/due date/fee rate/RBAC ada di `phase6af-backlog.md`; konfirmasi sebelum implementasi final.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
