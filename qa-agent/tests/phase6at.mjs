import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE, cookieHeader } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';
import { enqueueWhatsApp, normalizeRecipientWa, processWhatsAppOutbox } from '../../backend-agent/src/waNotify.js';
import { config } from '../../backend-agent/src/config.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AT-01 migrasi + sender generik dry-run terkonfigurasi env', () => {
  assert.match(read('db/migrations/059_notification_outbox.sql'), /notification_outbox/);
  const notify = read('backend-agent/src/waNotify.js');
  assert.match(notify, /dry_run/);
  assert.match(notify, /WA_API|apiBaseUrl/);
  assert.match(notify, /Authorization.*Bearer/);
  const cfg = read('backend-agent/src/config.js');
  assert.match(cfg, /WA_API_BASE_URL/);
  assert.match(cfg, /WA_API_TOKEN/);
});

test('Q6AT-02 hook pemicu + endpoint tergerbang + halaman BO', () => {
  assert.match(read('backend-agent/src/tryoutRoutes.js'), /tryout\.credentials/);
  assert.match(read('backend-agent/src/bimbelRoutes.js'), /billing\.reminder/);
  const routes = read('backend-agent/src/notificationRoutes.js');
  assert.match(routes, /reports\.read/);
  assert.match(routes, /processWhatsAppOutbox/);
  const page = read('frontend-agent/src/pages/NotificationOutbox.jsx');
  assert.match(page, /Antrean WhatsApp/);
  assert.match(page, /Proses Antrean/);
  const app = read('frontend-agent/src/App.jsx');
  assert.match(app, /Antrean WhatsApp/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const templateKey = `qa6at.test.${suffix}`;

after(async () => {
  try {
    await query('DELETE FROM notification_outbox WHERE template_key = $1', [templateKey]).catch(() => {});
  } finally {
    await pool.end();
  }
});

test('Q6AT-03 integrasi: enqueue ternormalisasi lalu dry-run menandai baris', async (t) => {
  if (config.wa.apiBaseUrl || config.wa.apiToken) {
    t.skip('Env WA provider terisi pada environment ini; dry-run tidak berlaku');
    return;
  }
  assert.equal(normalizeRecipientWa('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeRecipientWa('+62 812 3456 7890'), '6281234567890');
  assert.equal(normalizeRecipientWa('bukan nomor'), null);

  const rejected = await enqueueWhatsApp({
    toWa: 'abc', templateKey, messageText: 'tidak boleh masuk'
  });
  assert.equal(rejected, null);

  const id = await enqueueWhatsApp({
    toWa: '081200000099',
    templateKey,
    messageText: `Pesan uji QA 6at ${suffix}`,
    payload: { qa: suffix }
  });
  assert.ok(Number.isInteger(id) && id > 0, 'enqueue harus mengembalikan id baris');

  const result = await processWhatsAppOutbox(200);
  assert.equal(result.dryRun, true);
  assert.ok(result.processed >= 1);

  const row = (await query(
    'SELECT status, recipient_wa, provider_response FROM notification_outbox WHERE id = $1',
    [id]
  )).rows[0];
  assert.equal(row.status, 'dry_run');
  assert.equal(row.recipient_wa, '6281200000099');
  assert.match(row.provider_response, /dry-run/);

  if (!process.env.QA_ADMIN_PASSWORD) return;
  const admin = await adminHeaders();
  const listResponse = await fetch(`${API_BASE}/api/v1/notifications/outbox?status=dry_run`, {
    headers: { ...admin }
  });
  assert.equal(listResponse.status, 200);
  const listBody = await listResponse.json();
  assert.ok(listBody.data.messages.some((message) => Number(message.id) === id));

  const processResponse = await fetch(`${API_BASE}/api/v1/notifications/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...admin },
    body: JSON.stringify({ limit: 5 })
  });
  assert.equal(processResponse.status, 200);
  const processBody = await processResponse.json();
  assert.equal(processBody.data.dryRun, true);
});
