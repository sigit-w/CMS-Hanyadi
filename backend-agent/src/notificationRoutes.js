import { Router } from 'express';
import { query } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import { authorize } from './authMiddleware.js';
import { processWhatsAppOutbox } from './waNotify.js';

export const notificationRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });
const readNotifications = authorize('reports.read');

notificationRouter.get('/notifications/outbox', readNotifications, asyncHandler(async (req, res) => {
  const status = String(req.query.status ?? '').trim();
  const limitRaw = Number(req.query.limit ?? 100);
  if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 200) {
    throw new ApiError('VALIDATION_ERROR', 'limit harus antara 1 dan 200');
  }
  const { rows } = await query(
    `SELECT id, channel, recipient_wa, template_key, message_text, payload,
            status, provider_response, sent_at, created_at
       FROM notification_outbox
      WHERE ($1::text = '' OR status = $1)
      ORDER BY created_at DESC, id DESC
      LIMIT $2`,
    [status, limitRaw]
  );
  res.json({
    ok: true,
    data: { messages: rows.map((row) => ({ ...row, id: Number(row.id) })) },
    meta: nowMeta()
  });
}));

notificationRouter.post('/notifications/process', readNotifications, asyncHandler(async (req, res) => {
  const result = await processWhatsAppOutbox(req.body?.limit ?? 50);
  res.json({ ok: true, data: result, meta: nowMeta() });
}));
