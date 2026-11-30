# Handoff — QA-46

| Field | Isi |
|---|---|
| Task ID | QA-46 |
| Nama task | Skenario Fase 6ad, verifikasi PDF, dan regresi gate `REL-36` |
| Agent pengirim | PM |
| Agent penerima | QA |
| Tanggal | 2026-11-30 |
| Status | done |

## Artifact yang Diserahkan

- Path file: `pm-agent/decisions/ADR-025-detail-pemilihan-soal-dan-ekspor-pdf-lembar.md`, `pm-agent/tasks/phase6ad-backlog.md`
- Target implementasi:
  - `qa-agent/tests/phase6ad.mjs` (baru)
  - `qa-agent/tests/phase6x.mjs:237-394` — pola ZIP/PDF dan permission
  - `backend-agent/package.json:8` — daftar test
  - `frontend-agent/dist` — marker bundle untuk tombol unduh dan ringkasan picker
- Endpoint/UI: picker lembar soal, Daftar Lembar Soal, PDF lembar soal, ekspor tryout existing

## Acceptance Criteria Terpenuhi

- [x] Q6AD-01: respons picker memuat `difficulty`, `has_answer_key`, `source_type`, `source_label`, `usage_count`, `sheets`; `usage_count` hanya lembar aktif non-arsip.
- [x] Q6AD-02: UI Buat Lembar Soal memuat marker ringkasan `kunci:`, `sumber:`, `pemakaian:`, dan `lembar aktif`.
- [x] Q6AD-03: `GET /question-sheets/:id/questions.pdf` menghasilkan 401/403 tanpa permission, 200 dengan `question_sheets.manage`, `%PDF` magic, dan `Content-Disposition: attachment`.
- [x] Q6AD-04: PDF lembar soal tidak memuat `Kunci jawaban:`/`Pembahasan:`; ekspor tryout `soal + kunci` tetap memerlukan `tryout_questions.key_export`.
- [x] Q6AD-05: fixture soal panjang/opsi panjang/pernyataan panjang membuktikan wrap, indentasi, margin, dan page break konsisten pada ketiga varian PDF.
- [x] Q6AD-06: ekspor tryout `soal` dan `soal + kunci` existing masih lolos `Q6X-01…Q6X-04`; tidak ada dependency PDF/ZIP baru.
- [x] Q6AD-07: regresi penuh minimal 222/238 dengan 16 deviasi lama dan 0 P0/P1 baru; cleanup fixture eksplisit memakai prefix uji.
- [x] Q6AD-08: build frontend, YAML/OpenAPI parse, dan `git diff --check` sukses.

## Catatan Kendala / Risiko

- Gunakan kredensial admin dari secret store tanpa mencetak nilai.
- Jangan memakai cleanup berbasis `created_at`; prefix fixture unik dan hapus eksplisit.
- Jika perubahan layout menggeser jumlah halaman fixture lama, perbarui ekspektasi struktural dan catatkan sebagai perubahan, bukan deviasi baru.
- QA tidak boleh menyetujui gate bila kunci muncul di PDF lembar soal biasa.

## Tindakan Penerima

- [x] Diterima
- [ ] Ditolak, alasan:
