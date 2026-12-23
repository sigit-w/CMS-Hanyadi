# Backlog — Fase 6aq: Editor Matematika KaTeX (AUD-04)

| Field | Isi |
|---|---|
| Fase | Fase 6aq (AUD-04 audit 6ag) |
| Gate | `REL-48` (target) |
| Tanggal | 2026-12-23 |
| ADR | `ADR-040` |
| Status | done — deployed 2026-12-23; gate REL-48 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6ap ter-commit `2720459`; `REL-34` tetap open; `REL-38` menunggu smoke QA-49; gate lama tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

AUD-04 meminta dukungan matematika pada soal (stem, opsi, stimulus,
pembahasan) yang tampil benar di BO, Tryout, dan idealnya PDF.
Keputusan ruang lingkup di ADR-040: penyimpanan teks LaTeX
`$…$`/`$$…$$`, render KaTeX di klien, PDF tetap teks sumber pada v1.

## Requirement

| ID | Requirement | Owner | Status | Gate | ADR |
|---|---|---|---|---|---|
| R1 | Paket `katex` di frontend BO + komponen `MathText` (segmentasi `$`/`$$`, `throwOnError:false`) | FE-62 | done | REL-48 | ADR-040 D2 |
| R2 | Pratinjau render langsung pada form soal manual BO | FE-62 | done | REL-48 | ADR-040 D3 |
| R3 | Tombol sisip cepat rumus pada form manual & edit soal BO (stem) | FE-62 | done | REL-48 | ADR-040 D3 |
| R4 | Detail & daftar soal BO me-render rumus (stem, stimulus, opsi, pembahasan) | FE-62 | done | REL-48 | ADR-040 D3 |
| R5 | Vendor KaTeX lokal Tryout + copy oleh build-assets + referensi di index; renderer text-node di app.js untuk pengerjaan & hasil | TRY-32 | done | REL-48 | ADR-040 D2 |
| R6 | Nginx lokasi `/vendor/` (cache 1 jam) di vhost tryout; CSP tetap self-hosted | INF-09 | done | REL-48 | ADR-040 D2 |
| R7 | Skenario `Q6AQ-*`: payload stem LaTeX tembus API/presentation, marker render di BO/Tryout, vendor ada | QA-59 | done | REL-48 | — |
| R8 | README tryout/parent soal sinkron vendor, status board & README PM, ADR-040 ditautkan | DOC-29 | done | REL-48 | — |

## Acceptance Criteria

- **AC1:** Penulis soal dapat menulis `$2+2=4$` / `$$\frac{1}{2}$$` pada stem/stimulus/opsi/pembahasan dan melihat hasil rendernya pada pratinjau form BO sebelum menyimpan.
- **AC2:** Peserta melihat rumus ter-render pada stem, stimulus, dan opsi saat pengerjaan (CBT dan non-CBT) serta pada panel hasil; teks tanpa `$` tidak berubah.
- **AC3:** Aset ujian tetap self-hosted (tidak ada permintaan CDN saat pengerjaan); vendor tersalin ke `dist/` oleh build.
- **AC4 (Gate):** Tanpa migrasi skema dan tanpa restart backend wajib; build FE + aset Tryout sukses; tes `phase6aq.mjs` lulus termasuk integrasi payload dengan fixture yang dibersihkan.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-47 | PM | ADR-040, backlog ini, status board & README | — | REL-48 | done |
| FE-62 | Frontend | `MathText`, preview, snippet, render detail/list BO | AC1 | REL-48 | done |
| TRY-32 | Tryout | Vendor KaTeX + renderer + build copy | AC2, AC3 | REL-48 | done |
| INF-09 | Infra | Lokasi `/vendor/` nginx tryout + reload | AC3 | REL-48 | done |
| QA-59 | QA | `phase6aq.mjs` statis + integrasi payload, cleanup fixture | AC4 | REL-48 | done |
| DOC-29 | Dokumentasi | README vendor, status board | AC4 | REL-48 | done |
| REL-48 | Release | Build FE+aset, reload nginx, smoke live; rollback = revert commit | AC4 | REL-48 | done |

## Risiko & Catatan

- Pasangan `$` yang tidak disengaja pada teks harga akan dianggap
  rumus oleh renderer; teks bantuan form mengingatkan penulis.
- PDF menampilkan sumber LaTeX apa adanya pada v1 (ADR-040 D4);
  soal yang rumus cetaknya kritis tetap dapat memakai gambar.
- Versi vendor Tryout harus disinkronkan manual saat paket `katex`
  BO dinaikkan (langkah di README `tryout-agent/`).
