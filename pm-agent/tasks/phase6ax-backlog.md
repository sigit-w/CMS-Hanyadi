# Backlog — Fase 6ax: Menu Download Pindah ke Pengaturan Umum

| Field | Isi |
|---|---|
| Fase | Fase 6ax (instruksi pemilik 2026-12-23, dikerjakan setelah 6av/6aw) |
| Gate | `REL-54` (target) |
| Tanggal | 2026-12-24 |
| ADR | — (relokasi UI; gerbang `docs.read` dan endpoint tidak berubah) |
| Status | done — deployed 2026-12-24; gate REL-54 GO |
| Pemilik | PM |
| Melanjutkan | Fase 6aw ter-commit `c50cc9b`; gate lain tidak dibuka ulang |

## Konteks

Pemilik meminta menu Download Dok API dan Download Panduan Dashboard
dipindahkan dari section Dokumentasi di sidebar ke halaman
Pengaturan Umum sebagai section tersendiri.

## Requirement

| ID | Requirement | Owner | Status | Gate |
|---|---|---|---|---|
| R1 | Section Dokumentasi sidebar dihapus dari `App.jsx` (termasuk tautan langsungnya) | FE-70 | done | REL-54 |
| R2 | Kartu Dokumentasi baru di halaman Pengaturan Umum (`MapelManagement`) berisi kedua tautan unduhan, tampil hanya untuk pemegang `docs.read` (`can` diteruskan dari App) | FE-70 | done | REL-54 |
| R3 | Endpoint dokumen dan guard `docs.read` di backend tidak berubah | — | done | REL-54 |
| R4 | Skenario `Q6AX-*` statis (lokasi tautan) + regresi `auth-rbac` terkait dokumen | QA-66 | done | REL-54 |

## Acceptance Criteria

- **AC1:** Sidebar tidak lagi menampilkan section Dokumentasi; kedua tautan hanya muncul di kartu Dokumentasi halaman Pengaturan Umum.
- **AC2:** Kartu Dokumentasi hanya tampil bila pengguna memiliki `docs.read`; unduhan tetap dilindungi guard backend yang sama (401/403).
- **AC3 (Gate):** Build FE sukses; tes `phase6ax.mjs` lulus; bundle App tidak memuat tautan dokumen, chunk MapelManagement memuatnya.

## Breakdown Task

| ID | Agent | Deskripsi | AC | Gate | Status |
|---|---|---|---|---|---|
| PM-55 | PM | Backlog ini, status board & README | — | REL-54 | done |
| FE-70 | Frontend | Hapus section sidebar + kartu Dokumentasi Pengaturan Umum | AC1, AC2 | REL-54 | done |
| QA-66 | QA | `phase6ax.mjs` statis + regresi auth-rbac dokumen | AC3 | REL-54 | done |
| REL-54 | Release | Build FE + smoke bundle; rollback = revert commit | AC3 | REL-54 | done |

## Risiko & Catatan

- Nomor fase: catatan penutup 6av menyebut pemindahan ini sebagai
  “fase 6aw”, tetapi slot 6aw dipakai perbaikan picker progres
  (permintaan pemilik berikutnya); pemindahan ini menjadi 6ax.
- Ikon `FileText`/`BookOpen` tetap terpakai di navigasi lain, jadi
  impor ikon App.jsx tidak berubah.
