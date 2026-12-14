-- Akses dokumentasi (PDF API & Panduan CMS) dibatasi hanya untuk admin
-- melalui permission docs.read (ADR-028 lanjutan).
-- Idempotent: aman dijalankan ulang.

INSERT INTO public.permissions (code, description)
VALUES ('docs.read', 'Lihat/unduh dokumentasi API dan Panduan CMS (khusus admin)')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r, public.permissions p
 WHERE r.code = 'admin' AND p.code = 'docs.read'
ON CONFLICT DO NOTHING;
