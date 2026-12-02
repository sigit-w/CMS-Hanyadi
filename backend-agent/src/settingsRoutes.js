import { Router } from 'express';
import { query } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import { authorize } from './authMiddleware.js';

export const settingsRouter = Router();
const adminOnly = authorize('mapels.manage');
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

settingsRouter.get('/settings/bank-account', adminOnly, asyncHandler(async (req, res) => {
  const bankAccount = await getBankAccount();
  res.json({ ok: true, data: { bank_account: bankAccount }, meta: nowMeta() });
}));

settingsRouter.put('/settings/bank-account', adminOnly, asyncHandler(async (req, res) => {
  const value = normalizeBankAccount(req.body ?? {});
  await query(
    `INSERT INTO app_settings (key, value, updated_by, updated_at)
     VALUES ($1, $2::jsonb, $3, now())
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [BANK_KEY, JSON.stringify(value), req.auth.user.id]
  );
  const bankAccount = await getBankAccount();
  res.json({ ok: true, data: { bank_account: bankAccount }, meta: nowMeta() });
}));

export async function loadPublicBankAccount() {
  const account = await getBankAccount();
  const hasValue = account.bank_name || account.account_name || account.account_number;
  return hasValue ? {
    bank_name: account.bank_name,
    account_name: account.account_name,
    account_number: account.account_number
  } : null;
}
