# Handoff PM — Perubahan Flow Bimbel

Sumber: PM. Lingkup repo `/opt/virtual-office-bank-soal`. Selalu cek isi repo ini.

## Perubahan yang diminta
1. **Kelola Program Belajar** (`frontend-agent/src/pages/ProgramBelajarManagement.jsx`, route `/bimbel/program-belajar`):
   samakan bentuk halaman dengan **Kelola Soal** — **Create** dipisah dari **list program** dalam bentuk **tab**.
   Pola acuan: `QuestionSheets.jsx` + `App.jsx` (`tab`, `onTabChange`, route `/questions/new` ↔ `/questions`);
   pola sudah dipakai di `BimbelTutorManagement` (`/bimbel/tutor/new` ↔ `/bimbel/tutor`).
2. **Halaman Tutor** — sudah OK, tidak ada perubahan.
3. **Halaman Ruang Kelas** — sudah OK, tidak ada perubahan.
4. **Buang halaman Enrolment** — fungsinya sudah ada di **Kelola Siswa**. **DONE:**
   dihapus `frontend-agent/src/pages/BimbelEnrollmentManagement.jsx`, nav `/bimbel/enrolment`, route, dan import di `App.jsx`.
   Backend `/bimbel/enrolment*` **tidak** diubah (dipakai proses pendaftaran).
5. **Halaman Siswa** (`frontend-agent/src/pages/PesertaManagement.jsx`, route `/bimbel/siswa`, "Kelola Siswa"):
   samakan tampilan dengan **Kelola Soal** — **Create** + **list** dipisah **tab**.
6. **Kelola Siswa mendaftarkan siswa ke program belajar** dengan pilihan **metode pembayaran** setelah memilih program:
   - **Full upfront** → otomatis buat **1 billing** (1x).
   - **Cicilan bulanan** (tanpa tenor) → **1 billing awal + billing tiap bulan**, sesuai **tanggal jatuh tempo** yang diset.
   - **Tenor N bulan** → **N billing** (termasuk billing pertama), dibuat **setiap bulan**; tenor 3x = 3 billing selama 3 bulan.
   Billing dibuat otomatis setelah **save**. Backend acuan: `backend-agent/src/bimbelRoutes.js`
   (`POST /bimbel/billing/generate`, `billing_mode`, `upfront_installments`, `billing_start_date`, `biaya`),
   tabel `bimbel_enrollments` / `bimbel_billing`; migrasi `db/migrations/042_bimbel_be51.sql`.
7. **Pemilihan tutor hanya di flow sesi** — sudah benar, tidak ada perubahan.

## Operasional
- **Selalu cek repo `/opt/virtual-office-bank-soal/*`.**
- **Cek memori (`free -m`) & hindari OOM** (jangan baca dist/file raksasa, jangan build berulang; jaga output kecil).

## Status
- Point 4 selesai di frontend.
- Point 1 (Kelola Program Belajar tab Create/Data) **DONE** + route `/bimbel/program-belajar/new`.
- Point 5 (Kelola Siswa tab Create/Data) **DONE** + route `/bimbel/siswa/new`.
- Point 6 **backend-only minimal DONE**: `POST /bimbel/enrollments` menerima `payment_type` (`upfront`|`bulanan`|`tenor`), `tenor`, `first_amount_override`, `started_at`; auto-create billing dalam transaksi sama. upfront=1 dari `biaya`; tenor N=N (1+N-1 bulan berikutnya, rata tanpa DP + recalc sisa bila `first_amount_override`); bulanan=1 dari `monthly_amount`. Response tambah `data.billing`. UI Kelola Siswa belum diwiring.

## Klarifikasi PM (poin 1,5,6)
- **Poin 1 & 5:** intinya hanya **memisahkan section Create** vs **section data/list** jadi **2 tab berbeda**.
- **Poin 6:** saat mendaftarkan siswa, admin **memilih program belajar**, lalu **jenis pembayaran: upfront | bulanan | tenor**.
  - Tenor 3x → sistem **create 1 billing sekarang** + **2 billing bulan berikutnya** (total N billing termasuk pertama).
  - **Nominal**: upfront & tenor **diambil dari `biaya`**; **bulanan diambil dari `monthly_amount`**; **tenor dibagi rata tanpa DP**. Di **halaman pembayaran, admin bisa mengubah nominal** bila peserta bayar **lebih**; sisa ditagih di **tenor berikutnya dengan hitung ulang** nominal per tenor di billing berikutnya.
    Contoh total 300rb tenor 3 = 100rb/bln; kalau billing pertama admin set 150rb → sisa 150rb dibagi 2 bulan berikutnya = 75rb/bln.
  - **Tanggal jatuh tempo pertama** diambil dari **start date** (biasanya daftar langsung bayar) — field `billing_start_date`.
- **Pemilihan tutor tidak di sini** — tutor hanya di flow sesi.

## Backend billing yang sudah ada (perlu rekonsiliasi poin 6)
- `POST /bimbel/enrollments/:id/upfront` (`bimbelRoutes.js`): buat N `upfront_installment`, **split rata**, sisa pembulatan di tenor terakhir, `due_date=started_at`, `installments` override, total=`biaya`, idempoten. Sudah mirip **tenor**, TAPI membuat semua N sekaligus (tidak membuat N-1 di bulan berikutnya terpisah) dan **belum** mendukung **ubah nominal + hitung ulang sisa tenor berikutnya**.
- `POST /bimbel/billing/generate` (`bimbelRoutes.js`): **monthly recurring**, nominal=`monthly_amount` (BUKAN `biaya`), `monthly_due_day`, `billing_start_date`, `ON CONFLICT`. Bulanan dari `monthly_amount`; belum menyesuaikan poin 6 (1x sekarang + bulanan tiap bulan; belum auto-create setelah save).
- **Upfront 1x** belum ada mode khusus; pakai `/upfront` dengan installments=1 atau insert langsung.
- **Belum ada**: pilihan **jenis pembayaran** di form **Kelola Siswa**; **auto-create billing setelah save**; **edit nominal billing pertama + recalc sisa tenor**; penjadwalan **membuat N-1 billing di bulan-bulan berikutnya** (vs sekaligus); monthly tanpa tenor dari **`biaya`** + **start date**.

## Masih perlu alokasi kerja (poin 6)
Perlu keputusan lanjut implementasi backend + UI; data di atas cukup untuk mulai.
