# Decision Log — ADR-040

| Field | Isi |
|---|---|
| ID | ADR-040 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-04; `pm-agent/tasks/phase6aq-backlog.md` |

## Konteks

Soal matematika/fisika selama ini mengandalkan gambar untuk rumus
karena stem teks polos. Audit AUD-04 meminta editor matematika:
rumus harus dapat ditulis, dilihat pratinjaunya saat pembuatan soal,
dan tampil benar saat pengerjaan.

## Keputusan

1. **Penyimpanan tetap teks** — rumus ditulis sebagai LaTeX di dalam
   teks soal dengan penanda `$…$` (inline) dan `$$…$$` (tampil).
   Tidak ada perubahan skema/API; integrasi/impor lama tetap berlaku.
2. **Render KaTeX** — BO memakai paket npm `katex` lewat komponen
   bersama `MathText`; Tryout memakai salinan vendor lokal
   (`tryout-agent/vendor/katex/`: `katex.min.js` + CSS + font woff2)
   agar ujian tidak bergantung CDN. Renderer memindai text node dan
   mengganti segmen `$…$`/`$$…$$` dengan hasil `katex.render`
   (`throwOnError:false`, tanpa trust HTML input).
3. **Alur penulis** — form soal manual dan edit soal di BO mendapat
   pratinjau render langsung serta tombol sisip cepat untuk bentuk
   umum (pecahan, akar, pangkat, indeks, simbol). Detail soal di BO
   dan panel hasil di Tryout juga me-render rumus.
4. **Batasan v1** — PDF unduhan menampilkan sumber LaTeX apa adanya
   (generator PDF teks tidak me-render KaTeX); untuk soal yang sangat
   bergantung visual rumus pada cetakan, penulis tetap dapat memakai
   gambar soal seperti sebelumnya. Sinkronisasi vendor Tryout dengan
   versi npm KaTeX di BO dicatat di README kedua folder.

## Konsekuensi

- Soal lama tanpa `$` tampil identik seperti sebelumnya.
- Teks dengan simbol `$` biasa (harga) yang tidak berpasangan tidak
  diubah renderer; pasangan `$…$` yang tidak disengaja akan dianggap
  rumus — penulis diimbau menghindari pasangan `$` liar di luar rumus
  (didokumentasikan pada teks bantuan form).
- Ukuran aset Tryout bertambah vendor KaTeX lokal (js+css+woff2),
  ter-cache immutable setelah build ber-hash.

## Alternatif yang Dipertimbangkan

- MathJax CDN: ditolak — pengerjaan tidak boleh bergantung jaringan
  eksternal dan CDN adalah permukaan pasokan tambahan.
- Editor WYSIWYG penuh (MathQuill): ditolak untuk v1 — kompleksitas
  integrasi dan penyimpanan sebagai MathML/TeX tidak sebanding dengan
  kebutuhan bimbel; textarea + sisip cepat + preview cukup.
- Render rumus server-side ke gambar: ditolak — menambah dependensi
  native dan artefak gambar yang harus dikelola.
