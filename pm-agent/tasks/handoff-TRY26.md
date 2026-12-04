# Handoff — TRY-26

| Field | Isi |
|---|---|
| Task ID | TRY-26 |
| Nama task | Fase 6af Tryout: logo + nama halaman Tryout dari Branding |
| Agent pengirim | PM (`pm-agent`) |
| Agent penerima | Tryout (`tryout-agent`) |
| Tanggal | 2026-12-04 |
| Status | backlog |

## Artifact yang Diserahkan

- Path file: `pm-agent/tasks/phase6af-backlog.md`
- Existing references: `tryout-agent/index.html`, `tryout-agent/app.js`, `tryout-agent/styles.css`
- Endpoint / UI: kontrak branding publik dari BE-51; halaman Tryout existing.
- Bukti: kondisi existing dicatat di backlog 2026-12-04; nama/logo Tryout saat ini hardcoded `Tryout Bank Soal`.

## Acceptance Criteria Terpenuhi

- [ ] Tryout membaca **logo Tryout** + **nama Tryout** dari branding backend.
- [ ] Title/heading/logo Tryout berubah sesuai admin; fallback default `Tryout Bank Soal`.
- [ ] Tidak mengubah login/submit/laporan/tryout flow; regresi aset terverifikasi.

## Catatan Kendala / Risiko

- Menunggu kontrak endpoint publik branding dari BE-51.
- Tidak ada perubahan master siswa/paket di agent Tryout.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
