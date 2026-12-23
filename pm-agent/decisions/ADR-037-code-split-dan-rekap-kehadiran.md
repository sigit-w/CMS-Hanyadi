# Decision Log — ADR-037

| Field | Isi |
|---|---|
| ID | ADR-037 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-19 + AUD-06 residual; `pm-agent/tasks/phase6an-backlog.md` |

## Konteks

Bundle BO adalah satu chunk ±510 KB yang dimuat untuk semua halaman,
dan aset Tryout/Portal di-cache dengan query `?v=` manual — rawan
lupa bump dan tidak dapat memakai cache immutable. Pencatatan
kehadiran siswa per sesi sebenarnya sudah ada di BO (terverifikasi
saat portal dibangun), tetapi tidak ada rekap agregat per siswa.

## Keputusan

1. **Code-split BO** — halaman BO dimuat lazy per rute
   (`React.lazy` + `Suspense`) dengan chunk vendor terpisah
   (react, lucide). Shell login tetap eager.
2. **Aset ber-hash untuk Tryout & Portal** — script build kecil di
   masing-masing folder (`scripts/build-assets.mjs`) menghasilkan
   `dist/` berisi `app-<hash>.js`, `styles-<hash>.css`, dan
   `index.html` yang direferensikan ulang; nginx melayani `dist/`
   dengan cache immutable untuk aset ber-hash. **Konsekuensi proses:**
   perubahan source Tryout/Portal wajib dijalankan
   `npm run build` di foldernya sebelum live (didokumentasikan di
   README tiap folder).
3. **Rekap kehadiran siswa** — endpoint
   `GET /bimbel/reports/student-attendance?siswa_id=` (guard jadwal
   bimbel) mengembalikan total per status, persentase kehadiran,
   rincian per program, dan sesi terakhir; kartu rekap ditampilkan di
   halaman Sesi & Jadwal BO. Portal sudah menampilkan kehadiran per
   sesi sejak Fase 6ai.

## Konsekuensi

- Navigasi antar-halaman BO memuat chunk halaman tujuan saja;
  perubahan vendor tidak memaksa unduh ulang bundle aplikasi.
- Risiko lupa build dimitigasi verifikasi live (hash pada HTML yang
  disajikan) dan catatan di README folder.
- Rekap kehadiran memberi dasar tindak lanjut orang tua (portal)
  tanpa mengubah pencatatan per sesi yang sudah berjalan.

## Alternatif yang Dipertimbangkan

- Tetap `?v=` manual: ditolak — AUD-19 secara eksplisit meminta hash;
  bump manual terbukti beberapa kali tertinggal sinkron di tes QA.
- Satu build bersama untuk Tryout+Portal: ditolak — folder dan siklus
  rilisnya terpisah, script kecil per folder lebih sederhana.
