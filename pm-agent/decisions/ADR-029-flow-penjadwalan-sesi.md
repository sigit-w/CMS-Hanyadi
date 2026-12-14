# Decision Log — ADR-029

| Field | Isi |
|---|---|
| ID | ADR-029 |
| Tanggal | 2026-12-14 |
| Pemilik | PM / Pemilik produk |
| Status | **accepted & implemented** |
| Terkait | Bimbel Fase 6af (`042`–`046`), RBAC granular (`048`, ADR-028), halaman Sesi & Jadwal |
| Keputusan | Sesi aktual di-generate dari template jadwal mingguan program; form manual memakai template + enrollment sebagai default; ditambah tampilan kalender dan duplikat sesi |

## Konteks

Ada dua konsep "sesi" yang tercampur di UI: **template mingguan** pada Program
Belajar (`program_belajar_sessions` + `program_belajar_schedules`: hari, jam,
ruang) dan **sesi aktual** (`bimbel_sessions`: satu pertemuan pada tanggal
tertentu). Backend sudah mendukung tautan keduanya via `schedule_id` beserta
validasi hari/jam/ruang dan cek konflik tutor/ruang/siswa/kapasitas, tetapi UI
pembuatan sesi tidak pernah mengirim `schedule_id` dan meminta admin mengisi
semua field — termasuk daftar siswa — dari nol setiap kali. Flow terasa
berantakan dan rawan salah.

## Keputusan

1. **Generate dari template** — `POST /bimbel/sessions/generate`:
   body `{program_id, schedule_id, tutor_id, room_id?, start_date, end_date, status?, siswa_ids?, notes?}`.
   Untuk setiap tanggal dalam rentang yang harinya cocok dengan template,
   dibuat satu sesi aktual tertaut `schedule_id`, memakai jam template dan
   ruang template (atau override body). Siswa default = enrollment **aktif**
   program (distinct). Idempotent per pola billing generate: tanggal yang
   sudah punya sesi dari template sama masuk `skipped_existing`; konflik
   per tanggal (409) dikumpulkan ke `skipped_conflicts` tanpa membatalkan
   tanggal lain.
2. **Form manual memakai template & enrollment** — memilih program
   mengisi-otomatis siswa dari enrollment aktif dan menawarkan tutor terakhir
   program itu; memilih template mengisi jam dan ruang dari template.
3. **Kalender mingguan** — `GET /bimbel/sessions/calendar?from&to&program_id&tutor_id&room_id`
   untuk tampilan per minggu; klik sesi melompat ke itemnya di daftar.
4. **Duplikat sesi** — `POST /bimbel/sessions/:id/duplicate` dengan
   `{date?, status?}` (default +7 hari) menyalin tutor/ruang/jam/siswa;
   validasi template dan konflik tetap berlaku pada tanggal tujuan.
5. Guard RBAC mengikuti ADR-028: generate/duplicate memakai
   `bimbel_schedule.create` (fallback `bimbel_schedule.manage`), kalender
   memakai `bimbel_schedule.read`.

## Dampak

- Template jadwal program kini benar-benar terpakai: satu generate per paket
  per periode menggantikan pembuatan sesi mingguan manual yang berulang.
- Enrollment aktif adalah sumber kebenaran daftar siswa sesi; siswa yang
  berhenti di tengah periode tidak otomatis ikut sesi yang sudah terlanjur
  di-generate (sesi lama tidak diubah).
- Tidak ada migrasi skema: semua memakai kolom yang ada (`schedule_id` sudah
  ada sejak Fase 6af).
