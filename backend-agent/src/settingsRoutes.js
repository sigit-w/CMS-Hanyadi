import { Router } from 'express';
import { query } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import { authorize, authorizeAny } from './authMiddleware.js';
import { getBillingModel, setBillingModel } from './services/billingModel.js';
import { logAudit } from './audit.js';

export const settingsRouter = Router();
const readSettings = authorizeAny('settings.read', 'settings.update', 'mapels.manage');
const updateSettings = authorizeAny('settings.update', 'mapels.manage');
const readBillingModel = authorizeAny('bimbel_billing_model.read', 'bimbel_billing_model.manage', 'mapels.manage');
const nowMeta = () => ({ ts: new Date().toISOString() });

const BANK_KEY = 'bank_account';

function normalizeBankAccount(body) {
  const bankName = typeof body?.bank_name === 'string' ? body.bank_name.trim() : '';
  const accountName = typeof body?.account_name === 'string' ? body.account_name.trim() : '';
  const accountNumber = typeof body?.account_number === 'string' ? body.account_number.trim() : '';
  if (bankName.length > 64) throw new ApiError('VALIDATION_ERROR', 'Nama bank maksimal 64 karakter');
  if (accountName.length > 128) throw new ApiError('VALIDATION_ERROR', 'Nama rekening maksimal 128 karakter');
  if (accountNumber.length > 64) throw new ApiError('VALIDATION_ERROR', 'Nomor rekening maksimal 64 karakter');
  return { bank_name: bankName, account_name: accountName, account_number: accountNumber };
}

async function getBankAccount() {
  const { rows } = await query(
    `SELECT value, updated_at FROM app_settings WHERE key = $1`,
    [BANK_KEY]
  );
  const row = rows[0];
  const value = row?.value ?? {};
  return {
    bank_name: String(value.bank_name ?? ''),
    account_name: String(value.account_name ?? ''),
    account_number: String(value.account_number ?? ''),
    updated_at: row?.updated_at ?? null
  };
}

settingsRouter.get('/settings/bank-account', readSettings, asyncHandler(async (req, res) => {
  const bankAccount = await getBankAccount();
  res.json({ ok: true, data: { bank_account: bankAccount }, meta: nowMeta() });
}));

settingsRouter.put('/settings/bank-account', updateSettings, asyncHandler(async (req, res) => {
  const value = normalizeBankAccount(req.body ?? {});
  await query(
    `INSERT INTO app_settings (key, value, updated_by, updated_at)
     VALUES ($1, $2::jsonb, $3, now())
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [BANK_KEY, JSON.stringify(value), req.auth.user.id]
  );
  const bankAccount = await getBankAccount();
  await logAudit(req, 'settings.bank_account.update', 'app_settings', 'bank_account', {});
  res.json({ ok: true, data: { bank_account: bankAccount }, meta: nowMeta() });
}));

// ---------------- Metode tagihan Bimbel ----------------
settingsRouter.get('/settings/billing-model', readBillingModel, asyncHandler(async (req, res) => {
  const billing = await getBillingModel();
  res.json({ ok: true, data: { billing_model: billing.model, updated_at: billing.updated_at }, meta: nowMeta() });
}));

settingsRouter.put('/settings/billing-model', updateSettings, authorize('bimbel_billing_model.manage'), asyncHandler(async (req, res) => {
  const model = String(req.body?.billing_model ?? req.body?.model ?? '').toLowerCase().trim();
  const billing = await setBillingModel(query, model, req.auth.user.id);
  await logAudit(req, 'settings.billing_model.update', 'app_settings', 'bimbel_billing_model', { model: billing.model });
  res.json({ ok: true, data: { billing_model: billing.model, updated_at: billing.updated_at }, meta: nowMeta() });
}));

export async function loadPublicBankAccount() {  const account = await getBankAccount();
  const hasValue = account.bank_name || account.account_name || account.account_number;
  return hasValue ? {
    bank_name: account.bank_name,
    account_name: account.account_name,
    account_number: account.account_number
  } : null;
}

// ---------------- Branding (app_settings key terpisah; rekening tidak tersentuh) ----------------
import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from './config.js';

export const publicBrandingRouter = Router();

const BRANDING_KEYS = { cms: 'branding_cms', tryout: 'branding_tryout' };
const BRANDING_DEFAULTS = {
  cms: { name: 'Bank Soal', logo_url: null },
  tryout: { name: 'Tryout Bank Soal', logo_url: null }
};
const LOGO_MAX_BYTES = Number(process.env.BRANDING_LOGO_MAX_BYTES || 2 * 1024 * 1024);
const LOGO_MIME_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
export const LOGO_SIZE_PX = 300;

const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LOGO_MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!LOGO_MIME_EXT[String(file.mimetype ?? '').toLowerCase()]) {
      return cb(new ApiError('VALIDATION_ERROR', 'Logo harus PNG, JPG, atau WebP (tanpa SVG)'));
    }
    cb(null, true);
  }
});

function brandingKey(scope) {
  const key = BRANDING_KEYS[scope];
  if (!key) throw new ApiError('NOT_FOUND', 'Scope branding harus cms atau tryout', 404);
  return key;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function corruptLogo(message = 'File logo tidak valid atau rusak') {
  return new ApiError('VALIDATION_ERROR', message);
}

// Validasi signature/magic bytes + dimensi nyata. Payload non-image yang
// memalsukan MIME gambar tetap ditolak sebelum file ditulis.
function parseImageSize(buf, mime) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) throw corruptLogo();
  try {
    if (mime === 'image/png') {
      if (buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) throw corruptLogo();
      if (buf.toString('ascii', 12, 16) !== 'IHDR') throw corruptLogo();
      if (buf.readUInt32BE(8) !== 13) throw corruptLogo();
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    if (mime === 'image/webp') {
      if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF'
        || buf.toString('ascii', 8, 12) !== 'WEBP') throw corruptLogo();
      const fmt = buf.toString('ascii', 12, 16);
      if (fmt === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
      if (fmt === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (fmt === 'VP8L') {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
      throw corruptLogo();
    }
    if (mime === 'image/jpeg') {
      if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) throw corruptLogo();
      let off = 2;
      while (off + 4 <= buf.length) {
        if (buf[off] !== 0xff) throw corruptLogo();
        const marker = buf[off + 1];
        if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
          off += 2;
          continue;
        }
        const len = buf.readUInt16BE(off + 2);
        if (len < 2 || off + 2 + len > buf.length) throw corruptLogo();
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          if (len < 7) throw corruptLogo();
          return { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
        }
        off += 2 + len;
      }
      throw corruptLogo();
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw corruptLogo();
  }
  throw corruptLogo('Logo harus PNG, JPG, atau WebP (tanpa SVG)');
}

function validateLogoImage(buf, mime) {
  const size = parseImageSize(buf, mime);
  if (!size) throw corruptLogo();
  if (size.width !== LOGO_SIZE_PX || size.height !== LOGO_SIZE_PX) {
    throw new ApiError(
      'VALIDATION_ERROR',
      `Logo harus tepat ${LOGO_SIZE_PX}x${LOGO_SIZE_PX} piksel (diterima ${size.width}x${size.height})`
    );
  }
  return size;
}

// Hanya izinkan path upload internal atau http(s) aman. javascript:/data:/SVG
// yang pernah tersimpan sebagai string akan dibaca sebagai null.
function sanitizeLogoUrl(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw) return null;
  if (/^\/api\/v1\/uploads\/[A-Za-z0-9._-]+$/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    if (url.protocol === 'http:' || url.protocol === 'https:') return raw;
  } catch { /* bukan URL absolut yang valid */ }
  return null;
}

export async function getBranding(scope) {
  const key = brandingKey(scope);
  const { rows } = await query('SELECT value, updated_at FROM app_settings WHERE key = $1', [key]);
  const value = rows[0]?.value ?? {};
  const def = BRANDING_DEFAULTS[scope];
  const name = typeof value.name === 'string' && value.name.trim() ? value.name.trim() : def.name;
  const logoUrl = sanitizeLogoUrl(value.logo_url);
  return {
    name,
    logo_url: logoUrl,
    logo_300: logoUrl, // logo disajikan/render 300x300; fallback default bila null
    logo_width: value.logo_width ?? null,
    logo_height: value.logo_height ?? null,
    logo_size_px: LOGO_SIZE_PX,
    turnstile_site_key: config.auth.turnstileSiteKey || null,
    updated_at: rows[0]?.updated_at ?? null
  };
}

async function saveBranding(scope, patch, updatedBy) {
  const key = brandingKey(scope);
  const current = await getBranding(scope);
  const value = {
    name: patch.name !== undefined ? patch.name : current.name,
    logo_url: patch.logo_url !== undefined ? sanitizeLogoUrl(patch.logo_url) : current.logo_url,
    logo_width: patch.logo_width !== undefined ? patch.logo_width : current.logo_width,
    logo_height: patch.logo_height !== undefined ? patch.logo_height : current.logo_height
  };
  await query(
    `INSERT INTO app_settings (key, value, updated_by, updated_at) VALUES ($1, $2::jsonb, $3, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [key, JSON.stringify(value), updatedBy ?? null]
  );
  return getBranding(scope);
}

function requireBrandingName(value) {
  if (typeof value !== 'string' || value.trim() === '') throw new ApiError('VALIDATION_ERROR', 'Nama wajib diisi');
  if (value.trim().length > 128) throw new ApiError('VALIDATION_ERROR', 'Nama maksimal 128 karakter');
  return value.trim();
}

// ---- Public read (tanpa auth; fallback default) ----
for (const scope of ['cms', 'tryout']) {
  publicBrandingRouter.get(`/public/branding/${scope}`, asyncHandler(async (req, res) => {
    const branding = await getBranding(scope);
    res.json({ ok: true, data: { branding }, meta: nowMeta() });
  }));
}
publicBrandingRouter.get('/public/branding', asyncHandler(async (req, res) => {
  const [cms, tryout] = await Promise.all([getBranding('cms'), getBranding('tryout')]);
  res.json({ ok: true, data: { cms, tryout }, meta: nowMeta() });
}));

// ---- Admin read/write ----
settingsRouter.get('/settings/branding/:scope', readSettings, asyncHandler(async (req, res) => {
  res.json({ ok: true, data: { branding: await getBranding(req.params.scope) }, meta: nowMeta() });
}));

settingsRouter.put('/settings/branding/:scope', updateSettings, asyncHandler(async (req, res) => {
  brandingKey(req.params.scope);
  const body = req.body ?? {};
  const patch = {};
  if (body.name !== undefined) patch.name = requireBrandingName(body.name);
  if (body.logo_url !== undefined) patch.logo_url = body.logo_url ? String(body.logo_url) : null;
  const branding = await saveBranding(req.params.scope, patch, req.auth.user.id);
  await logAudit(req, 'settings.branding.update', 'app_settings', `branding_${req.params.scope}`, {});
  res.json({ ok: true, data: { branding }, meta: nowMeta() });
}));

// Upload logo: PNG/JPG/WebP, max size server; disimpan ke uploads; render 300x300.
settingsRouter.post('/settings/branding/:scope/logo', updateSettings, logoUpload.single('logo'), asyncHandler(async (req, res) => {
  brandingKey(req.params.scope);
  if (!req.file) throw new ApiError('VALIDATION_ERROR', 'File logo wajib (field "logo")');
  const mime = String(req.file.mimetype).toLowerCase();
  const ext = LOGO_MIME_EXT[mime];
  if (!ext) throw new ApiError('VALIDATION_ERROR', 'Logo harus PNG, JPG, atau WebP (tanpa SVG)');
  // Validasi signature + dimensi SEBELUM menulis apa pun / mengubah app_settings.
  const size = validateLogoImage(req.file.buffer, mime);
  const filename = `branding-${req.params.scope}-${crypto.randomUUID()}.${ext}`;
  await fs.mkdir(config.uploadDir, { recursive: true });
  await fs.writeFile(path.join(config.uploadDir, filename), req.file.buffer);
  const logoUrl = `/api/v1/uploads/${filename}`;
  const branding = await saveBranding(req.params.scope, {
    logo_url: logoUrl,
    logo_width: size?.width ?? null,
    logo_height: size?.height ?? null
  }, req.auth.user.id);
  res.status(201).json({
    ok: true,
    data: { branding, logo_url: logoUrl, width: size?.width ?? null, height: size?.height ?? null, logo_size_px: LOGO_SIZE_PX },
    meta: nowMeta()
  });
}));
