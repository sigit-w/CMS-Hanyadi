# Parent Agent — Portal Orang Tua

Halaman statis portal orang tua (`portal.hanyadi.web.id`), tanpa build framework.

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
