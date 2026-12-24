# Backlog — Fase 6aw: Picker Siswa Progres (Skala Ratusan)

| Field | Isi |
|---|---|
| Fase | Fase 6aw (perbaikan UX permintaan pemilik 2026-12-24) |
| Gate | `REL-53` (target) |
| Tanggal | 2026-12-24 |
| ADR | — (mengikuti pola pencarian server-side yang sudah ada) |
| Status | done — deployed 2026-12-24; gate REL-53 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6av ter-commit `74687f4`; gate lain tidak dibuka ulang; Fase 7 tetap dibatalkan |

## Konteks

Pemilik mencatat halaman Progres Siswa perlu mempertimbangkan
penggunaan select jika jumlah siswa banyak (mis. 100): dropdown
menjadi panjang dan sulit dipilih, padahal endpoint siswa saat ini
mengembalikan sampai 100 baris sekaligus.

## Keputusan

1. Endpoint daftar siswa dibatasi 25 hasil pertama (urut nama) —
   pencarian adalah jalan utama menemukan siswa di luar itu.
2. Ketikan di picker siswa diteruskan ke pencarian server yang
   sudah ada (debounce 350 ms yang sama dengan kotak filter), jadi
   picker itu sendiri berfungsi sebagai pencarian tanpa memuat
   seluruh siswa.
3. Siswa yang sedang terpilih selalu tetap ada di daftar pilihan
   (disematkan dari data detail) walau hasil filter terbaru tidak
   memuatnya, sehingga label pilihan tidak hilang saat filter berubah.

## Requirement

| ID | Requirement | Owner | Status | Gate |
|---|---|---|---|---|
| R1 | `GET /reports/student-progress/students` LIMIT 25 | BE-71 | done | REL-53 |
| R2 | Komponen `Combobox` mendukung `onQueryChange` (dipanggil saat pengguna mengetik) | FE-69 | done | REL-53 |
| R3 | Progres Siswa: picker meneruskan ketikan ke search server + opsi terpilih disematkan + petunjuk hasil maks 25 | FE-69 | done | REL-53 |
| R4 | Skenario `Q6AW-*` statis + regresi suite terkait (6u/6v) hijau | QA-65 | done | REL-53 |

## Acceptance Criteria

- **AC1:** Dengan ≥100 siswa di DB, picker hanya menerima maks. 25 opsi dari server dan tetap dapat menemukan siswa mana pun lewat ketikan nama/sekolah (perubahan hasil tampak setelah debounce).
- **AC2:** Setelah memilih siswa lalu mengubah filter hingga siswa itu tak ada di hasil, nama siswa terpilih tetap tampil pada picker.
- **AC3 (Gate):** Tanpa migrasi; restart backend + build FE sukses; suite terkait (6u/6v/report) tetap hijau.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-53 | PM | Backlog ini, status board & README | — | REL-53 | done |
| BE-71 | Backend | LIMIT 25 endpoint students | AC1 | REL-53 | done |
| FE-69 | Frontend | `onQueryChange` Combobox + picker progres siswa | AC1, AC2 | REL-53 | done |
| QA-65 | QA | `phase6aw.mjs` statis + regresi 6u/6v | AC3 | REL-53 | done |
| REL-53 | Release | Restart backend, build FE; rollback = revert commit | AC3 | REL-53 | done |

## Risiko & Catatan

- Siswa di luar 25 hasil pertama hanya dapat ditemukan lewat
  pencarian/filter — persis perilaku yang diminta agar daftar tetap
  pendek; tidak ada perubahan pada endpoint detail progres.
- `onQueryChange` bersifat opsional: konsumen Combobox lain
  (pemilih sesi laporan) tidak terpengaruh.
