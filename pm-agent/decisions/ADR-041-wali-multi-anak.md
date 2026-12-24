# Decision Log — ADR-041

| Field | Isi |
|---|---|
| ID | ADR-041 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-16 (lanjutan); `pm-agent/tasks/phase6ar-backlog.md` |

## Konteks

Portal orang tua Fase 6ai terikat pada satu akun peserta didik per
login. Keluarga dengan dua anak atau lebih harus keluar-masuk akun.
Relasi keluarga yang sudah ada di data adalah nomor WA orang tua
yang sama pada baris `siswa`.

## Keputusan

1. **Keluarga = nomor WA orang tua yang sama** (dinormalisasi digit,
   prefiks `+62` disamakan dengan `0`) di antara akun siswa aktif.
2. **Sesi login tetap milik satu akun** (akun yang dipakai login);
   anak efektif dipilih per request lewat header `x-child-id` yang
   divalidasi keanggotaan keluarga. Tanpa header, anak efektif adalah
   pemilik sesi. Semua endpoint data portal memakai anak efektif.
3. **Pemilih anak di portal** — respons `/parent/me` menyertakan
   daftar anak sekeluarga; portal menampilkan pemilih dan menyimpan
   pilihan di perangkat. Gerbang wajib ganti password tetap menilai
   akun pemilik sesi (per ADR-034).
4. **Tanpa akun wali terpisah dan tanpa migrasi** — identitas wali
   penuh (satu kredensial untuk banyak anak tanpa login akun anak)
   tetap pekerjaan lanjutan bila dibutuhkan; v1 multi-anak memakai
   kredensial salah satu anak sebagai kunci sesi.

## Konsekuensi

- Orang tua dengan anak di dua nomor WA berbeda tetap login terpisah.
- Anak yang WA-nya kosong hanya terlihat oleh sesinya sendiri.
- Kebocoran lintas-anak dicegah validasi server per request, bukan
  hanya pilihan UI.

## Alternatif yang Dipertimbangkan

- Tabel wali + tautan anak: ditunda — butuh provisioning dan reset
  kredensial wali baru; nilai v1 sudah tercapai dengan relasi WA.
- Satu sesi untuk semua anak yang WA-nya sama tanpa validasi header:
  ditolak — setiap request harus membuktikan anak yang diminta
  memang sekeluarga dengan pemilik sesi.
