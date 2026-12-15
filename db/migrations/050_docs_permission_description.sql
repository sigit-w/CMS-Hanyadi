-- Penamaan menu dokumentasi diselaraskan: Download Dok API & Download Panduan Dashboard.
-- Hanya mengubah teks deskripsi permission docs.read; tidak ada perubahan hak akses.
-- Idempotent: aman dijalankan ulang.

UPDATE public.permissions
   SET description = 'Lihat/unduh Dokumentasi API dan Panduan Dashboard (khusus admin)'
 WHERE code = 'docs.read';
