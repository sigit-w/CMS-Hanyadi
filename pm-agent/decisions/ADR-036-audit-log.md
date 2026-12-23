# Decision Log — ADR-036

| Field | Isi |
|---|---|
| ID | ADR-036 |
| Tanggal | 2026-12-23 |
| Pemilik | Pemilik proyek (instruksi: lanjutkan semuanya) |
| Status | accepted |
| Terkait task | Fase 6ag AUD-12; `pm-agent/tasks/phase6am-backlog.md` |

## Konteks

Aksi uang dan hak akses (diskon tagihan, pencatatan pembayaran, payout,
konfirmasi registrasi, approve soal, reset password, perubahan
permission) belum memiliki jejak siapa melakukannya dan kapan, selain
kolom `updated_by` parsial. Rekonsiliasi keuangan membutuhkan log yang
konsisten dan dapat ditelusuri.

## Keputusan

1. **Tabel `audit_logs` append-only** (migrasi `056`): aktor
   (`actor_kind` user/participant + id + label snapshot), `action`,
   entitas (`entity_type`/`entity_id`), `details` JSONB minimal
   (status/nominal/referensi — tidak pernah kredensial), IP, waktu.
   Tidak ada endpoint tulis/ubah/hapus untuk log.
2. **Pencatatan di handler** lewat helper `logAudit(req, ...)` pada
   aksi sensitif: diskon invoice, pembayaran invoice, status & bayar
   payout, konfirmasi/tolak registrasi tryout, approve/reject draft
   riset, reset password peserta, update permission role, dan ganti
   password oleh peserta sendiri. Kegagalan tulis log dicatat ke
   console dan tidak menggagalkan respons utama (aksi sudah terjadi
   di tabel operasional; log adalah jejak, bukan transaksi kedua —
   dicatat setelah aksi berhasil).
3. **Pembacaan** — `GET /api/v1/audit-logs` dengan guard
   `reports.read`, filter aksi/aktor/rentang tanggal, halaman Log
   Aktivitas di grup Setting BO. Retensi dan ekspor ditunda sampai
   volume nyata teramati.

## Konsekuensi

- Jejak tersedia untuk rekonsiliasi manual tanpa mengubah alur
  handler selain satu baris `logAudit` per aksi.
- Detail bebas teks (alasan diskon, catatan) ikut tersimpan karena
  sudah ada di request operasional; password/PIN tidak pernah ikut.
- Backfill tidak dilakukan: log mulai hidup sejak deploy fase ini.

## Alternatif yang Dipertimbangkan

- Trigger DB pada tabel keuangan: ditolak — aktor dan konteks bisnis
  (aksi semantik) hanya diketahui di lapisan handler.
- Memakai `updated_by` yang ada saja: ditolak — tidak konsisten antar
  entitas dan tidak ada riwayat nilai.
