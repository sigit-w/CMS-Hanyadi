# Hanyadi Virtual Office

Virtual office 3D ringan untuk memantau agent **PM, Backend, Frontend, QA, Tryout, dan Research** di workspace `virtual-office-bank-soal`.

Aplikasi ini:

- menampilkan kantor isometric 3D dengan enam meja agent, ruang meeting, server rack, dan area kopi;
- mengambil data live dari `pm-agent/progress/status-board.md`, riwayat `git`, laporan release gate, file WIP, dan health service;
- menyediakan panel detail per agent: task berjalan, commit terakhir, daftar task, gate rilis, dan jumlah file yang belum di-commit;
- dilindungi form login (cookie HttpOnly + HMAC, rate limit 5 percobaan / 15 menit);
- berjalan sebagai satu service Node.js di `127.0.0.1:8084`, diproksikan Nginx ke `office.hanyadi.web.id`.

## Stack

| Bagian | Teknologi |
|---|---|
| UI | React 19 + Vite 8 |
| 3D | Three.js (orthographic isometric + OrbitControls) |
| API | Node.js HTTP bawaan, tanpa framework |
| Auth | Form login, cookie `office_session` HttpOnly, HMAC-SHA256 |
| Data | File repo + `git` + health endpoint lokal |

## Menjalankan lokal

```bash
cd office-agent
npm install
cp .env.example .env
# isi OFFICE_PASSWORD dan OFFICE_SESSION_SECRET
npm run build
set -a; . ./.env; set +a
npm start
```

Buka `http://127.0.0.1:8084` lalu masuk dengan `OFFICE_USERNAME` / `OFFICE_PASSWORD`.

Untuk development UI:

```bash
npm run dev
```

Vite berjalan di `127.0.0.1:5174` dan mem-proxy `/api` ke `127.0.0.1:8084`.

## Environment

| Variabel | Default | Keterangan |
|---|---|---|
| `HOST` | `127.0.0.1` | Alamat bind service |
| `PORT` | `8084` | Port service |
| `REPO_ROOT` | `/opt/virtual-office-bank-soal` | Root repo yang dipantau |
| `OFFICE_USERNAME` | `admin` | Username login |
| `OFFICE_PASSWORD` | — | Password login; wajib diisi |
| `OFFICE_SESSION_SECRET` | acak saat start | Secret HMAC session; isi agar session tidak hilang saat restart |
| `OFFICE_COOKIE_SECURE` | `1` | Set `0` hanya untuk tes HTTP lokal |

## Sumber data

- `pm-agent/progress/status-board.md` — daftar task, status, fase, dan owner.
- `git log` + `git status` — commit terakhir dan file yang belum di-commit.
- `qa-agent/reports/*-release-gate.md` — keputusan `REL-xx GO/NO-GO`.
- `http://127.0.0.1:8082/health` dan `:8083/health` — status API & presentation.
- TCP `127.0.0.1:5678` — n8n.

Data di-cache 5 detik. UI melakukan polling setiap 12 detik saat tab aktif.

## Deploy

```bash
cd office-agent
npm ci
NODE_OPTIONS=--max-old-space-size=512 npm run build
sudo systemctl restart office-agent.service
```

Service: `/etc/systemd/system/office-agent.service`  
Nginx: `/etc/nginx/sites-available/office.hanyadi.web.id`  
Log: `journalctl -u office-agent -f`

## Keamanan

- Halaman `/` dan `/api/office` hanya bisa diakses setelah login.
- Session ditandatangani HMAC, disimpan di cookie `HttpOnly`, `SameSite=Lax`, `Secure`.
- Login memakai `timingSafeEqual`, rate limit per IP, dan pemeriksaan `Origin`.
- Tidak ada secret yang dikirim ke browser; data hanya berisi ringkasan task/commit.
- Halaman login memakai `<meta name="robots" content="noindex,nofollow">`.

## Catatan resource

Target server 2 vCPU / 2 GB RAM. Build Vite memakai swap; service produksi dibatasi `MemoryMax=192M`. Three.js dijalankan di browser, bukan di server.
