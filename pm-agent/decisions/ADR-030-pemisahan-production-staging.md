# Decision Log — ADR-030

| Field | Isi |
|---|---|
| ID | ADR-030 |
| Tanggal | 2026-12-15 |
| Pemilik | PM / Pemilik produk |
| Status | **accepted (rancangan)** — migrasi hostname ke `bo` sudah dieksekusi 2026-12-15 (lihat catatan di bawah); pemisahan database/staging **ditunda** menunggu server instance lain sesuai keputusan pemilik |
| Terkait | ADR-028 (RBAC), ADR-029 (jadwal sesi), DNS `bo.hanyadi.web.id` (production) vs `cms.hanyadi.web.id` (staging) |
| Keputusan | Pisahkan production dan staging di level database + proses backend pada server yang sama; hostname saja tidak cukup |

## Konteks

Pemilik berencana memakai `bo.hanyadi.web.id` sebagai **production** dan
`cms.hanyadi.web.id` sebagai **dev/staging**. Kondisi saat ini keduanya akan
menunjuk ke sistem yang sama persis: satu VM, satu PostgreSQL
(`bank_soal_db`), satu backend (`bank-soal-api` :8082), satu bundle frontend
(`frontend-agent/dist`). Mengganti DNS saja hanya mengganti label — data
staging dan production tetap bercampur dalam satu database, sehingga staging
tidak aman untuk uji coba yang memutasi data.

Prasyarat yang sudah mendukung pemisahan (terverifikasi di server):

- Sertifikat origin adalah Cloudflare Origin CA **wildcard**
  `*.hanyadi.web.id` — subdomain baru langsung ter-cover TLS di origin.
- Frontend memakai path API relatif (`/api/v1/...`) — bundle yang sama dapat
  melayani dua hostname dengan backend berbeda di belakang proxy nginx.
- Cookie sesi memakai `Domain=.hanyadi.web.id` (`AUTH_COOKIE_DOMAIN`) —
  sesi production tidak putus saat hostname berganti.

## Keputusan

1. **Satu cluster PostgreSQL, dua database.** Production tetap
   `bank_soal_db` (tanpa migrasi data — nol risiko terhadap data berjalan).
   Staging memakai database baru `bank_soal_db_staging`.
2. **Dua proses backend di server yang sama.** `bank-soal-api` (production,
   :8082) tidak berubah. Staging memakai unit systemd kloningan
   `bank-soal-api-staging` di port 8085 dengan env-file sendiri
   (`backend-agent/.env.staging`): `DB_NAME` staging, `PORT=8085`,
   `UPLOAD_DIR` terpisah, `AUTH_JWT_SECRET` baru, dan prefix cookie (poin 4).
3. **Satu bundle frontend untuk keduanya** (path API relatif). Dampak
   yang disadari: isolasi tahap ini adalah isolasi *data dan proses*, bukan
   isolasi rilis kode frontend. Pipeline promosi kode terpisah (dist staging
   tersendiri) adalah tahap lanjutan opsional.
4. **Cookie sesi dipisahkan dengan prefix env**: tambah
   `AUTH_COOKIE_PREFIX` pada config (default kosong = perilaku sekarang);
   nama cookie menjadi `<prefix>access_token` / `<prefix>refresh_token`.
   Titik sentuh: `config.js` (`auth.cookiePrefix`), `authRoutes.js`
   (4× `serializeCookie` + pembacaan refresh token), `authMiddleware.js`
   (pembacaan access token). Staging memakai prefix `stg_` agar sesi
   production dan staging tidak saling menimpa di browser yang sama.
5. **Hostname**: `bo.hanyadi.web.id` → vhost baru (root dist yang sama,
   proxy `/api` ke :8082). `cms.hanyadi.web.id` tetap ada tetapi proxy
   `/api`-nya dialihkan ke :8085 (staging). Record `cms` **tidak dihapus** —
   ia menjadi nama staging.

## Urutan eksekusi yang aman (runbook)

Urutan ini penting; jangan menukar langkah 5 dan 6.

0. **Backup production terverifikasi** (`pg_dump bank_soal_db`), uji restore
   ke database percobaan sekali untuk memastikan dump terbaca.
1. **Kode**: terapkan perubahan `AUTH_COOKIE_PREFIX` (backward-compatible,
   default kosong). Deploy ke production & staging bersamaan dari codebase
   yang sama.
2. **Database staging**: buat `bank_soal_db_staging`; isi dari dump production
   (`pg_dump` penuh lalu restore), kemudian scrub + reset:
   - kosongkan tabel transaksional: seluruh tabel `tryout_*` (events, sessions,
     submissions, attempts, violations, registrations, drafts), sesi/invoice/
     payout/enrollment Bimbel, `auth_sessions` (token sesi production tidak
     boleh terbawa), `research_submissions` + ledger pemakaian;
   - **wajib**: nolkan `password_plain`/`pin_plain` peserta di tabel
     siswa/prospektus (dump production memuat kredensial plaintext — salinan
     staging tidak boleh membawa rahasia production);
   - pertahankan master: `permissions`, `roles`, `role_permissions`,
     `contributors` (kecuali reset password admin staging ke nilai yang
     disepakati), `mapels`, `jenjang`, `app_settings` (branding, rekening,
     metode tagihan), bank soal + lembar soal, program belajar/tutor/ruang;
   - folder upload staging terpisah dan mulai kosong (tautan bukti lama akan
     404 di staging — dapat diterima; jangan salin folder upload production).
3. **Proses staging**: unit `bank-soal-api-staging.service` (kloningan unit
   production: working directory, `MemoryMax`/`CPUQuota` wajar) dengan
   env-file staging; verifikasi `/health` dan login admin staging di
   `127.0.0.1:8085` langsung (sebelum DNS/nginx disentuh).
4. **DNS production**: pemilik menambahkan record `bo.hanyadi.web.id`
   (proxied, IP origin yang sama).
5. **n8n dialihkan ke `bo`**: perbarui URL hardcode
   `https://cms.hanyadi.web.id/...` pada workflow research agent ke
   `https://bo.hanyadi.web.id/...`, import + publish, lalu jalankan satu
   siklus manual dan pastikan submission masuk ke database **production**.
   Langkah ini harus selesai *sebelum* langkah 6, karena setelah vhost `cms`
   menunjuk staging, panggilan ke `cms.` akan mendarat di staging.
6. **Nginx**: tambah vhost `bo` (proxy `/api` → 8082); ubah proxy `/api` pada
   vhost `cms` → 8085. `nginx -t` lalu reload. Verifikasi empat hal:
   login `bo` (data production), login `cms` (data staging), keduanya dari
   browser yang sama tanpa saling menendang sesi (prefix cookie bekerja),
   dan unduh dokumen di `bo`.
7. **Operasional lanjutan**: migrasi skema berikutnya dijalankan ke staging
   dulu untuk verifikasi, baru ke production (skrip apply berdasarkan
   `DB_NAME`); backup terjadwal mencakup kedua database.

## Rollback

Production tidak pernah disentuh datanya selama proses. Rollback cukup:
kembalikan proxy `/api` vhost `cms` ke 8082, hentikan service staging, dan
(bila sudah terlanjur) kembalikan workflow n8n ke `cms`. Database staging
dapat di-drop kapan saja tanpa dampak ke production. Record DNS `bo` boleh
tetap ada (tidak berbahaya) atau dihapus.

## Risiko & batasan yang disadari

- **Bentrok cookie bila prefix terlewat**: satu saja titik baca/tulis cookie
  yang terlewat membuat browser menyimpan dua cookie bernama sama (domain
  `.hanyadi.web.id` vs host-only) dan sesi tampak saling menendang. Mitigasi:
  perubahan cookie terpusat di tiga file di atas + uji login silang di langkah 6.
- **n8n salah sasaran** bila urutan langkah 5/6 terbalik: submission riset
  masuk staging. Urutan runbook di atas mencegahnya.
- **Service presentation (CBT peserta, :8083) tetap production saja**:
  pengujian alur peserta/CBT di staging belum didukung pada tahap ini —
  staging difokuskan untuk dashboard/admin. Menambah instance presentation
  staging adalah tahap lanjutan bila diperlukan.
- **Bukti transfer antar-DB**: dump production memuat `password_plain`/
  `pin_plain` peserta dan token sesi — scrub pada langkah 2 adalah syarat
  wajib, bukan opsional. Folder upload tidak disalin.
- **Satu bundle frontend**: perubahan UI langsung berlaku di kedua hostname
  setelah build; tidak ada jalur promosi kode terpisah pada tahap ini.
- **Sticky nama `cms` untuk staging**: pihak eksternal yang sudah terbiasa
  dengan `cms.…` akan mendarat di staging. Pertimbangkan kemudian mengganti
  nama staging menjadi `dev.…` dan/atau melindungi vhost staging
  (Cloudflare Access / allowlist IP) karena staging berisi salinan master
  production.

## Alternatif yang ditolak

- **Ganti DNS saja (satu database)**: ditolak — data staging dan production
  tetap bercampur; tidak ada isolasi sama sekali.
- **Dua schema dalam satu database** (`public` vs `staging`): ditolak —
  migrasi dan query diasumsikan pada schema `public`; `search_path` per
  koneksi rapuh dan menyulitkan tooling.
- **VM/container terpisah sejak awal**: ditunda, bukan ditolak — isolasi
  paling kuat, tetapi beban operasional dan migrasi server baru tidak
  sebanding untuk kebutuhan tahap ini. Rancangan dua-database di satu server
  dapat dimutakhirkan ke model ini nanti tanpa mengubah rancangan DNS/nginx.

## Eksekusi sebagian — migrasi hostname (2026-12-15)

Atas keputusan pemilik, hostname production dipindahkan sekarang tanpa pemisahan database (database tunggal dipertahankan; rencana dua-database di atas ditunda sampai tersedia server instance lain):

- Record DNS `bo.hanyadi.web.id` ditambahkan pemilik di Cloudflare (proxied ke origin yang sama); sertifikat origin wildcard `*.hanyadi.web.id` sudah meng-cover nama ini.
- Vhost nginx CMS kini melayani **kedua** nama (`server_name cms.… bo.…`, root dist yang sama, proxy `/api` yang sama) — `cms` tetap berfungsi sebagai alias agar tidak ada tautan/bookmark yang putus dan rollback selalu mungkin.
- Workflow n8n research agent dialihkan dari `cms.` ke `bo.` **sebelum** perubahan nama apa pun lebih lanjut (4 URL diganti di `n8n/research-agent.workflow.json`, di-import ulang dan di-publish; terverifikasi aktif di instance live).
- Cookie sesi tidak berubah (`Domain=.hanyadi.web.id`) sehingga pengguna tetap login di hostname baru.
- Default `QA_UI_BASE` pada `mvp-smoke.mjs` dialihkan ke `bo.…`.

Sisa rancangan di atas (database staging, service backend kedua, cookie prefix) berstatus **ditunda** dan berlaku kembali saat instance server lain tersedia.

## Kriteria selesai

- [ ] `bo.hanyadi.web.id` melayani production (login, data lama utuh, research agent jalan).
- [ ] `cms.hanyadi.web.id` melayani staging (login terpisah, data uji tidak muncul di production).
- [ ] Kedua sesi login dapat hidup berdampingan di browser yang sama.
- [ ] `password_plain`/`pin_plain` production tidak terbawa ke database staging.
- [ ] Runbook migrasi berikutnya (staging dulu, baru production) terdokumentasi dan teruji sekali.
