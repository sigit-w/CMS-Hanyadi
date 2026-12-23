import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { query } from './db.js';
import { config } from './config.js';
import { ApiError, asyncHandler } from './errors.js';
import { hashPassword } from './auth.js';
import { generateRandomPin, waDigits } from './identity.js';
import { isTurnstileEnabled, verifyTurnstile } from './turnstile.js';
import { getBranding, loadPublicBankAccount } from './settingsRoutes.js';

export const publicRegistrationRouter = Router();
const nowMeta = () => ({ ts: new Date().toISOString() });

const PROOF_MIME_EXTENSIONS = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
  'image/gif': 'gif', 'application/pdf': 'pdf'
};

const proofUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!PROOF_MIME_EXTENSIONS[file.mimetype]) {
      return callback(new ApiError('VALIDATION_ERROR', 'Bukti pembayaran harus berupa gambar atau PDF'));
    }
    callback(null, true);
  }
});

function normalizeSlug(value) {
  if (typeof value !== 'string') throw new ApiError('VALIDATION_ERROR', 'Slug tryout tidak valid');
  const slug = value.trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(slug)) {
    throw new ApiError('VALIDATION_ERROR', 'Slug tryout tidak valid');
  }
  return slug;
}
function requireNama(value) {
  const nama = typeof value === 'string' ? value.trim() : '';
  if (!nama || nama.length > 128) throw new ApiError('VALIDATION_ERROR', 'Nama wajib diisi maksimal 128 karakter');
  return nama;
}
function requireSekolah(value) {
  const sekolah = typeof value === 'string' ? value.trim() : '';
  if (!sekolah || sekolah.length > 255) throw new ApiError('VALIDATION_ERROR', 'Sekolah wajib diisi maksimal 255 karakter');
  return sekolah;
}
function optionalEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
    throw new ApiError('VALIDATION_ERROR', 'Format email tidak valid');
  }
  return email;
}
function optionalKelas(value) {
  if (value === '' || value === null || value === undefined) return 0;
  const kelas = Number(value);
  if (!Number.isInteger(kelas) || kelas < 1 || kelas > 100) {
    throw new ApiError('VALIDATION_ERROR', 'Kelas harus berupa bilangan bulat 1–100');
  }
  return kelas;
}
function requireWa(value) {
  try {
    const digits = waDigits(value);
    if (!digits) throw new Error('kosong');
    return { raw: String(value).trim(), digits };
  } catch {
    throw new ApiError('VALIDATION_ERROR', 'Nomor WA orang tua harus 8–15 digit angka');
  }
}

function optionalBimbelStudent(value) {
  if (value === undefined || value === null || value === '') return null;
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  throw new ApiError('VALIDATION_ERROR', 'is_bimbel_student harus true atau false');
}

function normalizeWaForMatch(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.startsWith('62') && digits.length > 10 ? `0${digits.slice(2)}` : digits;
}

async function loadEventBySlug(rawSlug) {
  const slug = normalizeSlug(rawSlug);
  const { rows } = await query(
    `SELECT e.id, e.name, e.slug, e.starts_at, e.ends_at, e.fee_amount, e.jenjang_id,
            j.kode AS jenjang_kode, j.nama AS jenjang_nama,
            public.tryout_event_status(e.id) AS status,
            (SELECT count(*)::int FROM tryout_sessions s WHERE s.event_id = e.id) AS session_count
     FROM tryout_events e
     LEFT JOIN jenjang j ON j.id = e.jenjang_id
     WHERE e.slug = $1`,
    [slug]
  );
  return rows[0] ?? null;
}
function requireOpenEvent(event) {
  if (!event) throw new ApiError('NOT_FOUND', 'Tryout tidak ditemukan', 404);
  if (!event.ends_at || new Date(event.ends_at).getTime() <= Date.now()) {
    throw new ApiError('TRYOUT_ENDED', 'Pendaftaran tryout sudah ditutup', 410);
  }
  return event;
}
async function storeProof(file) {
  const extension = PROOF_MIME_EXTENSIONS[file.mimetype];
  const filename = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
  await fs.mkdir(config.uploadDir, { recursive: true });
  await fs.writeFile(path.join(config.uploadDir, filename), file.buffer);
  return { filename, url: `/api/v1/uploads/${filename}` };
}
async function removeProof(stored) {
  if (!stored) return;
  await fs.unlink(path.join(config.uploadDir, stored.filename)).catch(() => {});
}
function publicEvent(event) {
  return {
    name: event.name, slug: event.slug, starts_at: event.starts_at, ends_at: event.ends_at,
    fee_amount: Number(event.fee_amount ?? 0),
    jenjang_kode: event.jenjang_kode, jenjang_nama: event.jenjang_nama,
    status: event.status, session_count: Number(event.session_count ?? 0),
    registration_url: `${config.publicTryoutBaseUrl}/daftar/${event.slug}`
  };
}

publicRegistrationRouter.get('/tryout-registration/:slug', asyncHandler(async (req, res) => {
  const event = await loadEventBySlug(req.params.slug);
  requireOpenEvent(event);
  const bankAccount = Number(event.fee_amount ?? 0) > 0 ? await loadPublicBankAccount() : null;
  const cmsBranding = await getBranding('cms');
  res.json({ ok: true, data: { tryout: publicEvent(event), bank_account: bankAccount, cms_name: cmsBranding.name, turnstile_site_key: config.auth.turnstileSiteKey || null }, meta: nowMeta() });
}));

// Pendaftaran mandiri: simpan data registrasi saja. Akun peserta dibuat saat admin konfirmasi.
publicRegistrationRouter.post('/tryout-registration/:slug', proofUpload.single('payment_proof'),
  asyncHandler(async (req, res) => {
    if (String(req.body?.website ?? '').trim()) {
      throw new ApiError('VALIDATION_ERROR', 'Validasi gagal');
    }
    const formStartedAt = Number(req.body?.form_started_at ?? NaN);
    if (Number.isFinite(formStartedAt) && Date.now() - formStartedAt < 2000) {
      throw new ApiError('VALIDATION_ERROR', 'Validasi gagal');
    }
    if (isTurnstileEnabled()
        && !await verifyTurnstile(String(req.body?.cf_turnstile_token ?? ''), req.ip)) {
      throw new ApiError('VALIDATION_ERROR', 'Verifikasi anti-bot gagal. Muat ulang halaman dan coba lagi.');
    }
    const event = requireOpenEvent(await loadEventBySlug(req.params.slug));
    const nama = requireNama(req.body?.nama);
    const sekolah = requireSekolah(req.body?.sekolah);
    const wa = requireWa(req.body?.wa_orang_tua);
    const email = optionalEmail(req.body?.email);
    const kelas = optionalKelas(req.body?.kelas);
    const isBimbelStudent = optionalBimbelStudent(req.body?.is_bimbel_student);
    const bimbelIdentifier = typeof req.body?.bimbel_identifier === 'string'
      ? req.body.bimbel_identifier.trim()
      : '';
    if (isBimbelStudent === true && !bimbelIdentifier) {
      throw new ApiError('VALIDATION_ERROR', 'Pengenal peserta didik (username) wajib diisi bagi peserta didik bimbel');
    }
    let matchedSiswaId = null;
    if (isBimbelStudent === true && bimbelIdentifier) {
      const { rows: candidates } = await query(
        `SELECT id, wa_orang_tua FROM siswa
          WHERE username IS NOT NULL AND upper(username) = upper($1) LIMIT 5`,
        [bimbelIdentifier]
      );
      const submittedWa = normalizeWaForMatch(wa.digits);
      const match = candidates.find((row) => normalizeWaForMatch(row.wa_orang_tua) === submittedWa);
      if (match) matchedSiswaId = match.id;
    }
    const jenis = matchedSiswaId ? 'siswa' : (email ? 'siswa' : 'umum'); // tetap kompatibel dengan skema/flow existing
    const feeAmount = Number(event.fee_amount ?? 0);
    if (feeAmount > 0 && !req.file) {
      throw new ApiError('VALIDATION_ERROR', 'Bukti pembayaran wajib diunggah');
    }

    let stored = req.file ? await storeProof(req.file) : null;
    try {
      const statusToken = crypto.randomBytes(24).toString('hex');
      const pinSecret = generateRandomPin();
      const pinHash = await hashPassword(pinSecret);
      const { rows } = await query(
        `INSERT INTO tryout_registrations
           (event_id, jenis, nama, sekolah, wa_orang_tua, email, kelas,
            password_hash, password_plain, pin_hash, pin_plain, jenjang_id,
            fee_amount, payment_status, payment_proof_url, payment_proof_filename, status_token,
            is_bimbel_student, bimbel_identifier, matched_siswa_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,NULL,NULL,$8,$9,$10,$11,'pending',$12,$13,$14,$15,$16,$17)
         RETURNING id, payment_status, status_token, fee_amount, payment_proof_url`,
        [event.id, jenis, nama, sekolah, wa.raw, email, kelas,
          pinHash, pinSecret, event.jenjang_id, feeAmount,
          stored?.url ?? null, stored?.filename ?? null, statusToken,
          isBimbelStudent, bimbelIdentifier || null, matchedSiswaId]
      );
      const reg = rows[0];
      res.status(201).json({
        ok: true,
        data: {
          registration: {
            id: Number(reg.id), status: reg.payment_status, status_token: reg.status_token,
            fee_amount: Number(reg.fee_amount ?? 0), payment_proof_url: reg.payment_proof_url
          },
          message: feeAmount > 0
            ? 'Pendaftaran diterima. Pembayaran akan dikonfirmasi admin.'
            : 'Pendaftaran diterima. Menunggu konfirmasi admin.'
        },
        meta: nowMeta()
      });
    } catch (error) {
      await removeProof(stored);
      throw error;
    }
  }));

publicRegistrationRouter.get('/tryout-registration/status/:token', asyncHandler(async (req, res) => {
  const token = String(req.params.token ?? '').trim();
  if (!/^[a-f0-9]{32,64}$/i.test(token)) {
    throw new ApiError('NOT_FOUND', 'Data pendaftaran tidak ditemukan', 404);
  }
  const { rows } = await query(
    `SELECT r.id, r.payment_status, r.fee_amount, r.submitted_at, r.confirmed_at, r.rejected_at,
            r.nama, r.jenis, r.rejection_reason,
            e.name AS tryout_name, e.slug AS tryout_slug, e.starts_at, e.ends_at,
            p.username, p.password_plain, p.pin_plain
     FROM tryout_registrations r
     JOIN tryout_events e ON e.id = r.event_id
     LEFT JOIN tryout_participants p ON p.id = r.participant_id
     WHERE r.status_token = $1
     LIMIT 1`,
    [token]
  );
  const row = rows[0];
  if (!row) throw new ApiError('NOT_FOUND', 'Data pendaftaran tidak ditemukan', 404);
  const confirmed = row.payment_status === 'confirmed' && row.username;
  res.json({
    ok: true,
    data: {
      registration: {
        id: Number(row.id), status: row.payment_status, fee_amount: Number(row.fee_amount ?? 0),
        submitted_at: row.submitted_at, confirmed_at: row.confirmed_at, rejected_at: row.rejected_at,
        rejection_reason: row.rejection_reason,
        tryout_name: row.tryout_name, tryout_slug: row.tryout_slug,
        starts_at: row.starts_at, ends_at: row.ends_at,
        participant_name: row.nama, jenis: row.jenis
      },
      credentials: confirmed ? {
        username: row.username,
        secret: row.pin_plain ?? row.password_plain,
        label: row.pin_plain ? 'PIN' : 'Password'
      } : null
    },
    meta: nowMeta()
  });
}));
