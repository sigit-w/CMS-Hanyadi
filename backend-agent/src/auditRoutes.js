import { Router } from 'express';
import { query } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import { authorize } from './authMiddleware.js';

export const auditRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });

auditRouter.get('/audit-logs', authorize('reports.read'), asyncHandler(async (req, res) => {
  const action = String(req.query.action ?? '').trim();
  const actor = String(req.query.actor ?? '').trim();
  const from = String(req.query.from ?? '').trim();
  const to = String(req.query.to ?? '').trim();
  const limitRaw = Number(req.query.limit ?? 100);
  const offsetRaw = Number(req.query.offset ?? 0);
  if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 500) {
    throw new ApiError('VALIDATION_ERROR', 'limit harus antara 1 dan 500');
  }
  if (!Number.isInteger(offsetRaw) || offsetRaw < 0) {
    throw new ApiError('VALIDATION_ERROR', 'offset harus >= 0');
  }
  for (const [value, field] of [[from, 'from'], [to, 'to']]) {
    if (value && Number.isNaN(Date.parse(value))) {
      throw new ApiError('VALIDATION_ERROR', `${field} harus berupa tanggal yang valid`);
    }
  }
  const { rows } = await query(
    `SELECT id, actor_kind, actor_id, actor_label, action, entity_type, entity_id,
            details, ip_address, created_at
       FROM audit_logs
      WHERE ($1::text = '' OR action ILIKE '%' || $1 || '%')
        AND ($2::text = '' OR actor_label ILIKE '%' || $2 || '%')
        AND ($3::text = '' OR created_at >= $3::timestamptz)
        AND ($4::text = '' OR created_at <= $4::timestamptz)
      ORDER BY created_at DESC, id DESC
      LIMIT $5 OFFSET $6`,
    [action, actor, from, to, limitRaw, offsetRaw]
  );
  res.json({
    ok: true,
    data: {
      logs: rows.map((row) => ({ ...row, id: Number(row.id) })),
      limit: limitRaw,
      offset: offsetRaw
    },
    meta: nowMeta()
  });
}));
