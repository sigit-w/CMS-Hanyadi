# Tutor Agent — Portal Tutor

Halaman statis portal tutor (`tutor.hanyadi.web.id`), tanpa build framework.

## Build & deploy (Fase 6au)

Nginx melayani folder `dist/` di dalam folder ini. Setelah mengubah
`index.html`, `app.js`, atau `styles.css`, **wajib** menjalankan:

```bash
npm run build
```

Perintah itu memvalidasi `app.js` lalu menghasilkan `dist/` berisi
`app-<hash>.js`, `styles-<hash>.css`, dan `index.html` yang sudah
menunjuk aset ber-hash. Jangan mengedit berkas di `dist/` langsung;
`dist/` tidak masuk git.

DNS `tutor.hanyadi.web.id` ditambahkan pemilik di Cloudflare
(CNAME ke `bo.hanyadi.web.id`, proxied) — pola yang sama dengan portal.
