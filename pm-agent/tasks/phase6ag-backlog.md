# Backlog — Fase 6ag: Audit Produk, Backlog Prioritas & Quick Wins

| Field | Isi |
|---|---|
| Fase | Fase 6ag |
| Gate | `REL-38` (target quick wins; belum dinyatakan GO sampai QA-49 selesai) |
| Tanggal | 2026-12-22 |
| ADR | Belum ada — AUD-02/AUD-03/AUD-04/AUD-05 wajib ADR sebelum implementasi |
| Status | backlog tercatat; quick wins TRY-27 + INF-06 dikerjakan pada fase ini |
| Pemilik | PM |
| Melanjutkan | Fase 6af / `QA-48` GO (tanpa production deploy pada catatan 6af); `REL-34` tetap open; `REL-01…REL-37` tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks / Masukan Pemilik

Pemilik meminta pemeriksaan `bo.hanyadi.web.id` dan `tryout.hanyadi.web.id`
(sistem manajemen bank soal, tryout, dan bimbingan belajar), pencatatan
temuan menjadi backlog terprioritas, lalu pengerjaan quick wins.

Sumber bukti audit (2026-12-22): halaman live BO/Tryout dan domain utama,
bundle frontend produksi, source di repo ini (`frontend-agent/`,
`tryout-agent/`, `backend-agent/`), serta probe endpoint publik
(branding publik `200`, `/api/v1/auth/me` `401` tanpa sesi, dokumen API
terproteksi `401`). Audit dilakukan **tanpa kredensial admin/peserta**;
temuan “tidak ditemukan” berarti tidak terlihat di frontend publik yang
diperiksa dan harus dikonfirmasi ulang oleh QA dengan akun uji sebelum
dinyatakan fix/gap permanen.

Kondisi yang sudah kuat (jangan dibangun ulang): bank soal multi-tipe +
Need Review + research agent, lembar soal berkode, tryout multi-sesi
dengan CBT (acak, fullscreen opsional, batas pelanggaran), pendaftaran
mandiri berbayar, laporan tryout & progres siswa (benchmark kohort,
ekspor XLSX), bimbel paket/satuan dengan snapshot billing, jadwal
dengan validasi konflik & kapasitas, kehadiran tutor, payout +
rekonsiliasi, RBAC CRUD granular, branding per scope.

## Peta Prioritas

### P0 — wajib sebelum pengembangan fitur besar berikutnya

| ID | Item | Owner usulan | Effort | Acceptance criteria (ringkas) | Status |
|---|---|---|---|---|---|
| AUD-01 | Navigator nomor soal peserta: panel Daftar Soal tampil dengan grid nomor, status aktif/terjawab/ragu-ragu, legend, responsif mobile | TRY-27 | S | Panel tidak lagi `hidden`; peserta bisa loncat ke soal mana pun; status warna konsisten dengan `renderList()`; mode CBT & non-CBT sama-sama berfungsi; aset tryout ter-bump dan marker QA tersinkron | **done (source + live statis); menunggu QA-49** |
| AUD-02 | Rilis hasil ke peserta: pengaturan per sesi untuk menampilkan skor / kunci / pembahasan, boleh ditunda sampai waktu rilis | BE + FE + TRY | M | Peserta hanya melihat hasil bila admin mengizinkan; kunci tidak pernah bocor sebelum rilis; default tetap “hanya administrator” sampai admin mengubah; ada jejak siapa membuka rilis | backlog — perlu ADR |
| AUD-03 | Penilaian esai & jawaban singkat: antrean koreksi manual, rubrik, skor parsial; aturan skor PG multi & Benar/Salah multi dapat diatur per sesi | BE + FE | M–L | Esai masuk antrean “belum dinilai” per pengajar; skor akhir transparan; laporan membedakan dinilai otomatis vs manual | backlog — perlu ADR |
| AUD-04 | Editor soal matematika & kaya teks: LaTeX/MathJax, tabel/daftar di stem & opsi, preview identik di BO dan Tryout; samakan dukungan gambar antara form buat soal dan edit draft | FE + TRY | L | Soal pecahan/akar/pangkat tampil benar di BO, PDF, dan Tryout; gambar bisa diunggah sejak buat soal; tanpa regresi 6 tipe existing | backlog — perlu ADR |
| AUD-05 | Analitik kualitas butir soal: % benar empiris, daya beda, analisis distraktor, terakhir dipakai; metadata topik/subtopik/kurikulum | BE + FE | M | Dashboard bank soal menandai soal stale/terlalu mudah/sulit; penguasaan siswa bisa dibaca per topik, bukan hanya mapel & kesulitan | backlog |
| AUD-06 | Kehadiran siswa per sesi (hadir/izin/sakit/alpha) terpisah dari kehadiran tutor; pengecualian jadwal & guru pengganti | BE + FE | M | Absensi siswa tersimpan per sesi; payout tutor tetap dari status sesi; rekap kehadiran masuk laporan siswa | backlog |
| AUD-07 | Payment gateway untuk pendaftaran tryout & tagihan bimbel (link bayar/QRIS/VA, konfirmasi otomatis), mode bukti manual dipertahankan sebagai fallback | BE + FE | L | Pembayaran terkonfirmasi tanpa admin menyetujui bukti satu per satu; status invoice sinkron; ada jalur refund/rekonsiliasi | **batal** — keputusan pemilik 2026-12-22: belum ada rencana integrasi payment gateway (ADR-031) |

### P1 — penting, dikerjakan setelah P0 yang sejalur

| ID | Item | Owner usulan | Effort | Acceptance criteria (ringkas) | Status |
|---|---|---|---|---|---|
| AUD-08 | Dashboard beranda berbasis role menggantikan redirect default ke Daftar Soal: sesi hari ini, pendaftaran menunggu konfirmasi, antrean Need Review, tagihan jatuh tempo, payout belum dibayar, badge jumlah | FE-49 + BE (agregat) | M | Tiap role mendarat di beranda relevannya; widget yang tidak berpermission disembunyikan; angka badge sama dengan daftar sumbernya | backlog, ready — **tidak dikerjakan di batch ini** karena build BO akan ikut meng-deploy perubahan frontend yang belum ter-commit di working tree; kerjakan bersama rilis FE berikutnya |
| AUD-09 | Ketahanan sesi peserta: indikator status simpan, draft lokal mode non-CBT, auto-scroll soal aktif (dalam panel), flush dengan `sendBeacon` saat tab ditutup | TRY-27 (sebagian) | S | CBT: indikator Menyimpan→Tersimpan/Gagal mengikuti `pendingSaves`; non-CBT: refresh tidak menghilangkan jawaban (draft per username+slug+session di `localStorage`, dibersihkan setelah submit/logout) | **done sebagian** — indikator + draft lokal non-CBT selesai; `sendBeacon` & autosave server non-CBT = tindak lanjut terbuka |
| AUD-10 | Template WA kredensial & pengingat: teks salin kredensial menjadi template WA (sapaan nama, tautan sesi, username, PIN), tombol “Kirim via WA” bila nomor tersedia; automasi reminder H-1 tryout & jatuh tempo tagihan via WA API | FE-50 (template) + BE (otomasi) | S (template) / L (API) | Admin menyalin satu teks utuh siap kirim; reminder terjadwal tercatat status kirimnya; tidak ada nomor/WA di log publik | backlog — template copy adalah quick win FE berikutnya |
| AUD-11 | Keamanan kredensial peserta: paksa ganti password pada login pertama, PIN acak (bukan digit WA), rate-limit & anti-bot (Turnstile) di login/registrasi publik | BE + FE + TRY | M | Password default tidak bertahan setelah login pertama; percobaan login berlebih tertahan; registrar bot tertolak tanpa mengganggu peserta manusia | backlog |
| AUD-12 | Audit log aksi sensitif: diskon, pembayaran, payout, approve soal, reset password, unduh kunci — siapa/kapan/nilai lama→baru, tidak bisa diedit UI | BE | M | Setiap aksi sensitif tertulis di log; halaman audit khusus admin; ekspor log untuk rekonsiliasi | backlog |
| AUD-13 | Fasad publik & hardening header: landing portal `hanyadi.web.id`, favicon/meta Tryout & BO, HSTS + CSP di nginx, `robots.txt` yang benar per subdomain | INF-06 | S | Domain utama bukan lagi “SEGERA HADIR”; `curl -I` menampilkan HSTS & CSP; aset JS/CSS/BO tetap 200 setelah CSP aktif; BO `Disallow` di robots | **done untuk Tryout + landing + header**; meta BO baru di source, aktif pada build FE berikutnya |
| AUD-14 | Hub sesi peserta & pembersihan stub: satu pintu masuk menampilkan semua sesi yang ditugaskan, tombol lanjut sesi berfungsi, hapus fungsi stub `renderSessions`/`continueNextSession` | TRY + BE | M | Peserta multi-sesi tidak perlu login per tautan slug; sesi selesai mengarahkan ke sesi berikutnya bila jadwal induk masih aktif | backlog |

### P2 — strategis

| ID | Item | Owner usulan | Effort | Acceptance criteria (ringkas) | Status |
|---|---|---|---|---|---|
| AUD-15 | Mode latihan mandiri & remedial adaptif: attempt tanpa jadwal dari bank soal, generator paket remedial berdasarkan topik lemah dari hasil tryout | BE + FE + TRY | L | Siswa bisa berlatih soal yang belum dipakai; remedial terbit dari analisis per topik (AUD-05) | backlog, depend AUD-05 |
| AUD-16 | Portal siswa/orang tua & tutor: jadwal, kehadiran, riwayat skor, invoice & status bayar; rapor PDF per periode; slip fee tutor | BE + FE | L | Orang tua tidak perlu bertanya status tagihan ke admin; tutor melihat jadwal & payout miliknya saja (RBAC) | backlog |
| AUD-17 | Stimulus bersama (reading passage/diagram) untuk kelompok soal | BE + FE + TRY | M | Satu stimulus dipakai banyak soal; di Tryout stimulus tetap terlihat saat berpindah soal dalam kelompok | backlog |
| AUD-18 | Multi-cabang (tenancy per lokasi): branding, rekening, tutor, ruangan, billing terpisah per cabang | BE + FE | XL | Admin cabang hanya melihat datanya; owner lintas cabang read-only sesuai ADR-027 catatan lama | backlog — hanya bila cabang >1 |
| AUD-19 | Performa & rilis aset: code-split bundle BO per halaman, aset Tryout ber-hash (bukan `?v=` manual) | FE + INF | M | Bundle awal BO turun; hari-H tryout bebas risiko cache aset basi | backlog |
| AUD-20 | Integrasi kalender & kelas online: sinkron Google Calendar, tautan meeting per sesi bimbel | BE + FE | M | Sesi berubah di BO tercermin di kalender; tautan meeting tampil untuk tutor & siswa terkait | backlog |

## Quick Wins Fase 6ag (batch ini)

| ID | Deskripsi | Artifact | Status |
|---|---|---|---|
| PM-37 | Backlog ini, status board, README PM | `pm-agent/tasks/phase6ag-backlog.md` | done (dokumen) |
| TRY-27 | Navigator nomor soal tampil (grid + legend + nomor chip mobile), indikator status simpan CBT, draft lokal non-CBT, zoom gambar soal, bump aset `styles.css?v=24` & `app.js?v=33`, marker QA disinkronkan | `tryout-agent/index.html`, `tryout-agent/styles.css`, `tryout-agent/app.js`, `qa-agent/tests/phase6ae.mjs`, `qa-agent/tests/phase6ag.mjs` | done (source = live statis); menunggu QA-49 |
| INF-06 | Meta description/theme-color/favicon Tryout; meta/favicon BO (source); HSTS+CSP nginx Tryout/BO/root; landing portal `hanyadi.web.id` menggantikan “SEGERA HADIR”; header diverifikasi dengan `curl -I` | `tryout-agent/index.html`, `frontend-agent/index.html`, `/etc/nginx/sites-enabled/{tryout,cms,hanyadi}.web.id` (backup di `/tmp/opencode/nginx-backup-6ag/`), `/var/www/html/index.html` (+ salinan kerja `/home/ubuntu/index.html`) | done; menunggu QA-49 |
| QA-49 | Tes statis `phase6ag.mjs`, `node --check` Tryout, sinkron marker versi, verifikasi header & halaman live | `qa-agent/tests/phase6ag.mjs` | in_progress |
| DOC-19 | Catatan ini pada status board & README PM; panduan terdampak bila perilaku peserta berubah | `pm-agent/progress/status-board.md`, `pm-agent/README.md` | done (dokumen) |
| REL-38 | Rilis quick wins: tidak ada migrasi DB; rollback Tryout = kembalikan 3 file + versi aset lama; rollback nginx = kembalikan backup; rollback landing = kembalikan `index.html` lama | — | backlog (menunggu QA-49 GO) |

Di luar batch ini (sengaja): dashboard beranda AUD-08 dan template WA
AUD-10 adalah quick win sisi BO, tetapi build frontend saat ini akan
ikut men-deploy perubahan yang belum ter-commit di working tree
(`frontend-agent/src/api.js`, `NeedReview.jsx`, `TryoutReport.jsx`,
dan perubahan backend terkait). Keduanya tercatat `ready` di atas dan
dikerjakan bersama rilis FE berikutnya agar tidak ter-deploy diam-diam.

## Acceptance Criteria Quick Wins

- **AC1 (AUD-01):** Setelah login peserta, panel Daftar Soal terlihat; tombol bernomor menunjukkan status aktif/terjawab/ragu-ragu; klik nomor membuka soal yang benar di mode CBT maupun non-CBT; di layar ≤900px nomor tampil sebagai chip grid yang bisa disentuh.
- **AC2 (AUD-09):** Saat jawaban CBT berubah, indikator menunjukkan “Menyimpan jawaban…”, lalu “Jawaban tersimpan HH:MM:SS”, dan “Gagal menyimpan” bila request gagal; di mode non-CBT jawaban tersimpan di perangkat dan pulih setelah refresh untuk username+slug+session yang sama, serta hilang setelah submit/logout.
- **AC3 (AUD-01 zoom):** Mengklik gambar soal memperbesar gambar di tempat dan klik lagi mengecilkannya.
- **AC4 (AUD-13):** Halaman Tryout & landing utama memiliki meta description, theme-color, dan favicon; `hanyadi.web.id` menampilkan portal dengan tautan ke Tryout dan Virtual Office, bukan placeholder.
- **AC5 (AUD-13):** Respons HTTPS Tryout, BO, dan landing memuat `Strict-Transport-Security` dan `Content-Security-Policy`; halaman dan aset JS/CSS tetap `200`; `nginx -t` lolos sebelum reload.
- **AC6 (Gate):** `node --check tryout-agent/app.js` lulus; tes statis `phase6ag.mjs` lulus; marker versi pada `phase6ae.mjs` tersinkron ke `styles.css?v=24`/`app.js?v=33`; tanpa migrasi DB dan tanpa menyentuh file working tree lain yang belum ter-commit.

## Risiko & Catatan

- Folder `tryout-agent/` adalah root nginx `tryout.hanyadi.web.id`: menulis file di sana berarti langsung live. Perubahan dibatasi pada file statis Tryout, versi aset di-bump agar cache peserta segar, dan rollback cukup mengembalikan 3 file lama.
- CSP BO/Tryout memakai `img-src 'self' data: blob:` dan `connect-src 'self' https://cloudflareinsights.com` untuk beacon Cloudflare; script/style eksternal selain beacon tidak diizinkan. Bila deck Laporan Sistem atau logo branding ternyata memuat aset eksternal, QA-49 wajib melaporkannya sebagai penyesuaian CSP, bukan mematikan CSP.
- Draft lokal non-CBT hanya pelindung refresh di perangkat yang sama — bukan pengganti autosave server. Jangan menyimpan draft CBT di `localStorage` agar tidak ada dua sumber kebenaran untuk attempt CBT.
- Landing portal hanya menautkan sistem yang sudah ada; tidak ada klaim harga/program baru. Tombol Virtual Office dapat dihapus pemilik bila ingin admin tidak tampil ke publik (login + RBAC tetap pengaman utamanya).
- `REL-34` tetap open; gate lama `REL-01…REL-37` tidak dibuka ulang; Fase 7 tetap dibatalkan. Commit/push menunggu instruksi pemilik terpisah sesuai pola fase sebelumnya.
