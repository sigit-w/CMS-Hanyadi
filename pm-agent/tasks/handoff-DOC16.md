# Handoff — DOC-16

| Field | Isi |
|---|---|
| Task ID | DOC-16 |
| Nama task | Sinkronisasi dokumentasi, template, OpenAPI, dan laporan sistem Fase 6ac |
| Agent pengirim | PM |
| Agent penerima | Dokumentasi |
| Tanggal | 2026-11-30 |
| Status | review |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`, `pm-agent/tasks/phase6ac-backlog.md`
- Endpoint / UI: dokumentasi tipe `true_false_single`, draft manual `need_review`, filter `usage`/`name`, pagination per halaman, notifikasi pop-up
- Bukti: `backend-agent/openapi/openapi.yaml`, `backend-agent/README.md`, `db/README.md`, `frontend-agent/public/templates/template-soal.csv`, `template-soal.xlsx`, `frontend-agent/public/laporan-sistem/index.html`

## Acceptance Criteria Terpenuhi

- [ ] AC1: OpenAPI mendefinisikan `true_false_single`, opsi Benar/Salah, tepat satu `answer_key`, dan enums di semua skema yang relevan
- [ ] AC4: README backend menjelaskan endpoint draft manual, `source_system='manual'`, dan batas bahwa import belum masuk review
- [ ] AC3: template CSV dan XLSX memuat contoh `true_false_single` yang langsung lolos import; header kedua file identik
- [ ] AC6: README DB menjelaskan CHECK baru, definisi “dipakai” dari lembar aktif non-arsip, dan filter `name`
- [ ] AC7: dokumentasi pengguna menjelaskan pemilih jumlah data per halaman 10/20/50/100 dan sifat preferensi per halaman
- [ ] AC8: dokumentasi UI menyebut notifikasi pop-up/toast/modal, bukan `alert`
- [ ] AC9: ADR-024, backlog Fase 6ac, status board, README PM, dan laporan sistem saling konsisten; `git diff --check` dan YAML OK

## Catatan Kendala / Risiko

- ADR-012 tetap menjadi riwayat; nyatakan bahwa ADR-024 hanya mengganti keputusan penolakan tipe baru.
- Jangan menulis kredensial, API key, atau isi `/etc/n8n.env` ke dokumentasi.
- Template XLSX harus diverifikasi sebagai fixture biner, bukan sekadar rename CSV.
- Laporan sistem perlu menambah ringkasan Fase 6ac tanpa menimpa narasi Fase 6aa/6ab.

## Tindakan Penerima

- [ ] Diterima
- [ ] Ditolak, alasan:
