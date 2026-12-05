# Handoff QA — Bimbel Flow
Verifikasi: 1/5 tab Create vs Data; 4 `/bimbel/enrolment` dihapus; 2/3/7 tanpa perubahan; poin 6 upfront=1 `biaya`, tenor N=N rata tanpa DP + `first_amount_override` recalc sisa, bulanan=1 `monthly_amount`, due pertama `started_at`, **Rupiah tanpa cents**; `node --check`, `vite build`. Jalankan `npm test` + `npm run build`. Cek repo + `free -m` hindari OOM.
