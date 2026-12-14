import { query } from '../db.js';
import { ApiError } from '../errors.js';

export const BILLING_MODELS = ['paket', 'bulanan'];
export const BILLING_MODEL_KEY = 'bimbel_billing_model';

function normalize(value) {
  const raw = typeof value === 'string' ? value : value?.model;
  return BILLING_MODELS.includes(raw) ? raw : 'paket';
}

export async function getBillingModel(run = query) {
  const exec = typeof run === 'function' ? run : run.query.bind(run);
  const { rows } = await exec(
    `SELECT value, updated_at FROM app_settings WHERE key = $1`,
    [BILLING_MODEL_KEY]
  );
  return {
    model: normalize(rows[0]?.value),
    updated_at: rows[0]?.updated_at ?? null
  };
}

export async function setBillingModel(run, model, userId) {
  if (!BILLING_MODELS.includes(model)) {
    throw new ApiError('VALIDATION_ERROR', "billing_model harus 'paket' atau 'bulanan'", 422);
  }
  const exec = typeof run === 'function' ? run : run.query.bind(run);
  await exec(
    `INSERT INTO app_settings (key, value, updated_by, updated_at)
     VALUES ($1, $2::jsonb, $3, now())
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [BILLING_MODEL_KEY, JSON.stringify({ model }), userId ?? null]
  );
  return getBillingModel(exec);
}
