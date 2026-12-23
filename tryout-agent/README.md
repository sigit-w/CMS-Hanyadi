# Tryout Agent — Halaman Peserta

Halaman statis peserta tryout (`tryout.hanyadi.web.id`), tanpa build framework.

## Build & deploy (Fase 6an)

Nginx melayani folder `dist/` di dalam folder ini. Setelah mengubah
`index.html`, `app.js`, atau `styles.css`, **wajib** menjalankan:

```bash
npm run build
```

Perintah itu memvalidasi `app.js` lalu menghasilkan `dist/` berisi
`app-<hash>.js`, `styles-<hash>.css`, dan `index.html` yang sudah
menunjuk aset ber-hash. Jangan mengedit berkas di `dist/` langsung;
`dist/` tidak masuk git.

## KaTeX vendor (Fase 6aq)

Rumus matematika pada stem/stimulus/opsi ditulis sebagai LaTeX di
dalam penanda `$…$` (inline) dan `$$…$$` (baris penuh), lalu
di-render klien oleh KaTeX. Salinan vendor lokal ada di
`vendor/katex/` (js + css + font woff2) dan ikut tersalin ke `dist/`
oleh build. Bila paket `katex` di `frontend-agent/package.json`
dinaikkan versinya, sinkronkan salinan ini dari
`frontend-agent/node_modules/katex/dist/` (hanya `katex.min.js`,
`katex.min.css`, dan `fonts/*.woff2`).
