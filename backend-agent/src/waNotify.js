import { query } from './db.js';
import { config } from './config.js';

export function normalizeRecipientWa(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return null;
  const normalized = digits.startsWith('62') ? digits : `62${digits.replace(/^0+/, '')}`;
  if (normalized.length < 10 || normalized.length > 15) return null;
  return normalized;
}

export async function enqueueWhatsApp({ toWa, templateKey, messageText, payload = {} }) {
  const recipient = normalizeRecipientWa(toWa);
  if (!recipient || !templateKey || !messageText) return null;
  try {
    const { rows } = await query(
      `INSERT INTO notification_outbox (channel, recipient_wa, template_key, message_text, payload)
       VALUES ('whatsapp', $1, $2, $3, $4::jsonb)
       RETURNING id`,
      [recipient, String(templateKey).slice(0, 64), String(messageText).slice(0, 4000), JSON.stringify(payload ?? {})]
    );
    return rows[0] ? Number(rows[0].id) : null;
  } catch (error) {
    console.error('enqueueWhatsApp gagal:', templateKey, error?.message ?? error);
    return null;
  }
}

export async function processWhatsAppOutbox(limit = 50) {
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  const { rows } = await query(
    `SELECT id, recipient_wa, message_text FROM notification_outbox
      WHERE status = 'queued'
      ORDER BY created_at ASC, id ASC
      LIMIT $1`,
    [safeLimit]
  );
  if (!rows.length) return { processed: 0, sent: 0, failed: 0, dry_run: 0, dryRun: !config.wa.apiBaseUrl || !config.wa.apiToken };

  if (!config.wa.apiBaseUrl || !config.wa.apiToken) {
    await query(
      `UPDATE notification_outbox
          SET status = 'dry_run',
              provider_response = 'WA_API_BASE_URL/WA_API_TOKEN belum dikonfigurasi (dry-run)'
        WHERE id = ANY($1::bigint[])`,
      [rows.map((row) => row.id)]
    );
    return { processed: rows.length, sent: 0, failed: 0, dry_run: rows.length, dryRun: true };
  }

  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    try {
      const waPath = config.wa.apiPath.startsWith('/') ? config.wa.apiPath : `/${config.wa.apiPath}`;
      const response = await fetch(`${config.wa.apiBaseUrl.replace(/\/+$/, '')}${waPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.wa.apiToken}`
        },
        body: JSON.stringify({ to: row.recipient_wa, body: row.message_text }),
        signal: AbortSignal.timeout(8000)
      });
      const text = await response.text().catch(() => '');
      if (response.ok) {
        sent += 1;
        await query(
          `UPDATE notification_outbox SET status = 'sent', sent_at = now(), provider_response = $2 WHERE id = $1`,
          [row.id, text.slice(0, 500)]
        );
      } else {
        failed += 1;
        await query(
          `UPDATE notification_outbox SET status = 'failed', provider_response = $2 WHERE id = $1`,
          [row.id, `HTTP ${response.status} ${text}`.slice(0, 500)]
        );
      }
    } catch (error) {
      failed += 1;
      await query(
        `UPDATE notification_outbox SET status = 'failed', provider_response = $2 WHERE id = $1`,
        [row.id, String(error?.message ?? error).slice(0, 500)]
      );
    }
  }
  return { processed: rows.length, sent, failed, dry_run: 0, dryRun: false };
}
