# Handoff — TRY-24

| Field | Isi |
|---|---|
| Task ID | TRY-24 |
| Nama task | Modal konfirmasi tryout, verifikasi tipe soal baru, dan bump versi aset |
| Agent pengirim | PM |
| Agent penerima | Tryout |
| Tanggal | 2026-11-30 |
| Status | review |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`, `pm-agent/tasks/phase6ac-backlog.md`
- Endpoint / UI: halaman tryout peserta, submit/confirm dialog, render soal `true_false_single`
- Bukti: `tryout-agent/app.js:74-90` (toast existing + `askConfirmation()`), pemanggilan di `app.js:743,795`, `tryout-agent/index.html:7,83-84`, `app.js:511-520,625-642` untuk percabangan tipe soal

## Acceptance Criteria Terpenuhi

- [ ] AC8: `askConfirmation()`/native confirm diganti modal in-app; tombol konfirmasi dan batal tetap berfungsi
- [ ] AC8: toast existing tidak dihapus; hanya konfirmasi native yang berubah menjadi pop-up
- [ ] AC8: versi `styles.css` dan `app.js` di `index.html` dibump agar tidak cache lama
- [ ] AC9: soal `true_false_single` tampil sebagai opsi Benar/Salah dengan satu jawaban dan dinilai benar lewat jalur `question_options`/`answer_keys`
- [ ] AC9: soal `true_false` multi pernyataan tetap tampil dan dinilai seperti sekarang

## Catatan Kendala / Risiko

- Jangan mengubah login, URL sesi, format laporan, atau mekanisme submit global.
- Pastikan modal tidak memblokir toast violation yang sudah ada di Fase 6t.
- Perubahan tipe soal bergantung pada kontrak BE-48; verifikasi setelah deploy backend atau fixture lokal yang sesuai.
- Asset version wajib naik; QA akan mengecek `app.js?v=` dan `styles.css?v=`.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
