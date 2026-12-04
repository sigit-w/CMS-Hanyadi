# Handoff — QA-48

| Field | Isi |
|---|---|
| Task ID | QA-48 |
| Nama task | Fase 6af QA: verifikasi Bimbel billing/payroll + Branding + regresi |
| Agent pengirim | PM (`pm-agent`) |
| Agent penerima | QA (`qa-agent`) |
| Tanggal | 2026-12-04 |
| Status | backlog |

## Artifact yang Diserahkan

- Path file: `pm-agent/tasks/phase6af-backlog.md`
- Dependencies: BE-51, FE-48, TRY-26.
- Bukti: kondisi existing dicatat di backlog 2026-12-04.

## Acceptance Criteria Terpenuhi

- [ ] Skenario major: reuse siswa/paket; satu paket aktif; paket multi-mapel; tutor; ruang + kapasitas; enrollment; jadwal; satu pengajar; konflik; ruang cocok + tidak overbooking; kehadiran; paket `monthly` `monthly_amount`+due day; paket `upfront` total `program_belajar.biaya` full/cicilan di awal + tenor; pembayaran; tanpa denda; tanpa pro-rata; fee `flat_monthly|per_session` default `flat_monthly` + rekonsiliasi sesi terlaksana; payout; laporan; RBAC negative.
- [ ] Skenario minor: section Branding; upload+nama CMS; upload+nama Tryout; preview/simpan; fallback; CMS + Tryout applied; logo 300x300; CMS name title/login/sidebar; rekening non-regresi.
- [ ] Build backend/frontend/tryout; API negative; regresi; fixture cleanup; bukti hasil test; gate rekomendasi GO/NO-GO.

## Catatan Kendala / Risiko

- Baseline regresi existing harus dipertahankan; deviasi lama tidak dianggap P0/P1 baru tanpa bukti.
- Keputusan PM pertanyaan terbuka wajib tercermin di test.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
