-- RBAC granular per operasi CRUD (ADR-028).
-- Permission lama (*.manage / *.write) tetap ada sebagai payung kompatibilitas:
-- guard baru berbentuk authorizeAny('<resource>.<op>', '<resource>.manage').
-- Migration ini hanya MENAMBAH kode yang belum ada dan menganugerahkannya ke role admin.
-- tryout_questions.key_export sengaja TIDAK dianugerahkan (ekspor kunci jawaban tetap terbatas).
-- Idempotent: aman dijalankan ulang.

INSERT INTO public.permissions (code, description) VALUES
  ('bimbel_tutor.create', 'Buat tutor/pengajar bimbel'),
  ('bimbel_tutor.read', 'Lihat daftar/detail tutor bimbel'),
  ('bimbel_tutor.update', 'Ubah data tutor bimbel'),
  ('bimbel_tutor.delete', 'Hapus tutor bimbel'),
  ('bimbel_room.create', 'Buat ruang kelas bimbel'),
  ('bimbel_room.read', 'Lihat daftar ruang kelas bimbel'),
  ('bimbel_room.update', 'Ubah data ruang kelas bimbel'),
  ('bimbel_room.delete', 'Hapus ruang kelas bimbel'),
  ('bimbel_schedule.create', 'Buat enrollment/sesi bimbel'),
  ('bimbel_schedule.read', 'Lihat enrollment/sesi/kehadiran bimbel'),
  ('bimbel_schedule.update', 'Ubah enrollment/sesi/kehadiran bimbel'),
  ('bimbel_schedule.delete', 'Hapus sesi bimbel'),
  ('bimbel_billing.create', 'Generate tagihan dan catat pembayaran bimbel'),
  ('bimbel_billing.read', 'Lihat tagihan dan laporan pembayaran bimbel'),
  ('bimbel_billing.update', 'Ubah diskon tagihan/enrollment bimbel'),
  ('bimbel_billing.delete', 'Hapus data billing bimbel'),
  ('bimbel_payout.create', 'Generate payout dan catat pembayaran fee tutor'),
  ('bimbel_payout.read', 'Lihat payout dan rekonsiliasi fee tutor'),
  ('bimbel_payout.update', 'Ubah status payout tutor'),
  ('bimbel_payout.delete', 'Hapus data payout tutor'),
  ('bimbel_billing_model.read', 'Lihat metode tagihan bimbel aktif (paket/bulanan)'),
  ('settings.read', 'Lihat pengaturan umum (rekening, branding)'),
  ('settings.update', 'Ubah pengaturan umum (rekening, branding)'),
  ('research_queries.update', 'Ubah konfigurasi query research agent')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r, public.permissions p
 WHERE r.code = 'admin'
   AND p.code IN (
     'bimbel_tutor.create', 'bimbel_tutor.read', 'bimbel_tutor.update', 'bimbel_tutor.delete',
     'bimbel_room.create', 'bimbel_room.read', 'bimbel_room.update', 'bimbel_room.delete',
     'bimbel_schedule.create', 'bimbel_schedule.read', 'bimbel_schedule.update', 'bimbel_schedule.delete',
     'bimbel_billing.create', 'bimbel_billing.read', 'bimbel_billing.update', 'bimbel_billing.delete',
     'bimbel_payout.create', 'bimbel_payout.read', 'bimbel_payout.update', 'bimbel_payout.delete',
     'bimbel_billing_model.read',
     'settings.read', 'settings.update',
     'research_queries.update'
   )
ON CONFLICT DO NOTHING;
