# Laporan Regresi Penuh — Fase 6av (Penutupan REL-34)

Tanggal: 2026-12-24 · Pelaksana: QA (agent) · Lingkungan: database UAT
saat ini (pemilik menyatakan data boleh ditimpa tanpa backup)

## Ringkasan

| Run | Hasil |
|---|---|
| Run pertama (50 suite) | 281 pass / 65 fail di 32 suite |
| Run terakhir (setelah perbaikan) | **346 pass / 0 fail / 1 skipped** (skip lama di `auth-rbac`) |

## Klasifikasi kegagalan awal dan penanganannya

1. **Marker versi aset usang** (`phase6ac/6ae/6ag/6ah/6ak/6al/6ao/6ap/6aq/6ar/6as`, `phase6o`): semua asersi versi eksak
   diganti pola agnostik `?v=\d+` agar tidak patah tiap bump.
2. **Bundle kini ter-split** (`phase5`, `phase6ad/6j/6p/6q/6r/6s/6z`):
   tes yang membaca satu file bundle pertama kini membaca gabungan
   semua `dist/assets/*.js`.
3. **Fixture peserta terkena gerbang wajib ganti password**
   (`cbt`, `phase6t/6u`, `true-false-statements`, `tryout`,
   `tryout-report`, `upload-grading`, `phase6s`): fixture yang
   mensimulasikan peserta aktif kini membersihkan flag
   `must_change_password` secara eksplisit di titik pembuatan akun;
   helper `attachQaParticipants` dikembalikan seperti semula.
4. **Template impor** (`phase6aa`, `phase6aj`): jumlah header
   diperbarui 19 → 21 (kolom `topik` Fase 6aj + `stimulus` Fase 6ap).
5. **Kredensial WA lama** (`phase6ae` Q6AE-05/06/08, `phase6w` Q6W-04):
   ekspektasi PIN/password turunan WA diganti perilaku ADR-034
   (acak, wajib ganti); login memakai kredensial dari respons/DB.
6. **Fixture event TKA hilang** (`phase6v`): suite kini men-seed
   fixture TKA sendiri bila tidak ada (event + 2 sesi + 2 peserta +
   submission), dan memilih event TKA yang berpeserta.
7. **Data sisa antar-run** (`phase6ae` Q6AE-11): fixture email tetap
   dibersihkan di awal tes agar run ulang idempoten.
8. **Ekspektasi RBAC usang** (`research-query-config` QC-01/QC-05):
   mengikuti grant granular saat ini (admin `research_queries.*`
   read/manage/update; `research_agent` read) — diverifikasi ke DB.
9. **Asersi hasil peserta** (`tryout` T-02): panel hasil Fase 6ah
   memang menampilkan `Kunci:` pada level yang diizinkan; asersi
   lama dihapus, larangan `correct_key` ke klien tetap dijaga.

## Bug produk yang ditemukan dan diperbaiki

- **`eventIdFor` tidak deterministik** (`tryoutRoutes.js`): UNION
  tanpa prioritas dapat mengembalikan event yang salah saat ID
  event dan ID sesi bertabrakan, membuat konfirmasi registrasi
  membalas 404 pada event yang valid. Kini prioritas ke
  `tryout_events`, lalu sesi.
- **`mapel_code` top-level diam-diam diabaikan**
  (`normalizeSessionDefinitions`): payload dengan `mapel_code`
  di samping `sessions[]` kini ditolak sebagai format legacy,
  alih-alih membuat sesi yang tidak sesuai maksud pemanggil.

## Catatan lingkungan

- Suite `participants`/`tryout`/dll. memakai `activeTryoutContext`
  yang menggeser jendela waktu sesi terpilih; jadwal sesi 3
  dipulihkan ke pola awalnya (mulai 2026-12-17 01:00, berakhir
  2026-12-25 00:59) setelah run.
- Akun peserta QA dari suite umumnya dibersihkan oleh `after()`
  masing-masing; akun admin QA sementara (`qa6avadmin`) dihapus
  setelah run terakhir.
- `REL-34` dinyatakan **GO** berdasarkan run terakhir ini.
  `REL-01…REL-33` dan gate fase 6ag–6au tidak dibuka ulang.
