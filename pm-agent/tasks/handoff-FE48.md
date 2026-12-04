# Handoff — FE-48

| Field | Isi |
|---|---|
| Task ID | FE-48 |
| Nama task | Fase 6af Frontend: UI Bimbel baru + Branding section + CMS branding |
| Agent pengirim | PM (`pm-agent`) |
| Agent penerima | Frontend (`frontend-agent`) |
| Tanggal | 2026-12-04 |
| Status | backlog |

## Artifact yang Diserahkan

- Path file: `pm-agent/tasks/phase6af-backlog.md`
- Existing references: `frontend-agent/src/App.jsx`, `PesertaManagement.jsx`, `ProgramBelajarManagement.jsx`, `MapelManagement.jsx`, `frontend-agent/src/api.js`
- Endpoint / UI: kontrak backend dari BE-51; existing `#/bimbel/siswa`, `#/bimbel/program-belajar`, `#/mapels`.
- Bukti: kondisi existing dicatat di backlog 2026-12-04.

## Acceptance Criteria Terpenuhi

- [ ] Reuse Kelola Siswa + Kelola Program Belajar; tidak buat master baru.
- [ ] UI tutor/pengajar, ruang kelas + kapasitas, enrollment, jadwal/sesi, satu pengajar, konflik, ruang cocok + tidak overbooking, kehadiran; satu paket multi-mapel.
- [ ] UI paket `monthly` `monthly_amount`+due day+start **atau** `upfront` total full/cicilan di awal + tenor + status + pembayaran; tanpa denda; tanpa pro-rata.
- [ ] UI fee/gaji pengajar bulanan + `flat_monthly|per_session` default `flat_monthly` + payout + riwayat + rekonsiliasi sesi terlaksana + laporan admin.
- [ ] Satu section **Branding** di Pengaturan Umum; upload logo + nama CMS + upload logo + nama Tryout; preview/simpan; fallback; permission; logo 300x300.
- [ ] CMS name/logo terpakai di sidebar/login/title sesuai kontrak; rekening tidak rusak; build frontend.

## Catatan Kendala / Risiko

- Menunggu kontrak API BE-51 dan keputusan PM pertanyaan terbuka.
- Jangan hardcode nama/logo baru; baca branding + fallback.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
