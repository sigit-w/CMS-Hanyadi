import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import {
  adminHeaders, API_BASE, PRESENTATION_BASE, cookieHeader
} from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AO-01 backend hub: login-hub, sessions, bind-session, logout', () => {
  const routes = read('backend-agent/src/participantAccountRoutes.js');
  assert.match(routes, /post\('\/login-hub'/);
  assert.match(routes, /get\('\/sessions'/);
  assert.match(routes, /post\('\/bind-session'/);
  assert.match(routes, /post\('\/logout'/);
  assert.match(routes, /PASSWORD_CHANGE_REQUIRED/);
  const auth = read('backend-agent/src/authRoutes.js');
  assert.match(auth, /export \{ hashPassword, findLoginAccount, registerFailedLogin, accountTable \}/);
});

test('Q6AO-02 klien tryout mode hub tanpa slug', () => {
  const html = read('tryout-agent/index.html');
  assert.match(html, /id="hubPanel"/);
  assert.match(html, /id="hubSessionList"/);
  assert.match(html, /app\.js\?v=\d+/);
  const js = read('tryout-agent/app.js');
  assert.match(js, /participant-account\/login-hub/);
  assert.match(js, /participant-account\/bind-session/);
  assert.match(js, /participant-account\/sessions/);
  assert.match(js, /checkHubSession/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = {
  eventId: null, sessionId: null, participantId: null,
  email: `qa6ao_${suffix}@qa.test`
};

async function api(base, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body, headers: response.headers };
}

after(async () => {
  try {
    if (cleanup.participantId) {
      await query('DELETE FROM tryout_session_participants WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = $1', [cleanup.participantId]).catch(() => {});
    }
    if (cleanup.sessionId) {
      await query('DELETE FROM tryout_sessions WHERE id = $1', [cleanup.sessionId]).catch(() => {});
    }
    if (cleanup.eventId) {
      await query('DELETE FROM tryout_events WHERE id = $1', [cleanup.eventId]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AO-03 integrasi: login hub -> gerbang password -> daftar sesi -> bind -> presentation', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();
  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const mapel = await query("SELECT id FROM mapels WHERE code = 'MTKA'");
  const now = new Date();
  const password = crypto.randomBytes(18).toString('base64url');

  const participant = await api(API_BASE, '/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      nama: 'QA Peserta Hub', email: cleanup.email, kelas: 6, sekolah: 'SD QA', password
    })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = participant.body.data.participant.id;

  const event = await query(
    `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [`QA Hub ${suffix}`, `qa6ao-${suffix}`, jenjang.rows[0].id,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString()]
  );
  cleanup.eventId = event.rows[0].id;
  const session = await query(
    `INSERT INTO tryout_sessions
       (name, slug, session_date, start_at, end_at, is_active, event_id, mapel_id, result_visibility)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, true, $5, $6, 'score')
     RETURNING id, slug`,
    [`QA Sesi Hub ${suffix}`, `qa6ao-${suffix}-sesi`,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString(),
      cleanup.eventId, mapel.rows[0].id]
  );
  cleanup.sessionId = session.rows[0].id;
  const sessionSlug = session.rows[0].slug;
  await query(
    `INSERT INTO tryout_session_participants (session_id, participant_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [cleanup.sessionId, cleanup.participantId]
  );

  const badHub = await api(API_BASE, '/api/v1/participant-account/login-hub', {
    method: 'POST',
    body: JSON.stringify({ username: cleanup.email, password: 'salah-sama-sekali' })
  });
  assert.equal(badHub.status, 401, JSON.stringify(badHub.body));

  const hubLogin = await api(API_BASE, '/api/v1/participant-account/login-hub', {
    method: 'POST',
    body: JSON.stringify({ username: cleanup.email, password })
  });
  assert.equal(hubLogin.status, 200, JSON.stringify(hubLogin.body));
  assert.equal(hubLogin.body.data.user.must_change_password, true);
  const hubHeaders = { Cookie: cookieHeader({ headers: hubLogin.headers }) };

  const blockedSessions = await api(API_BASE, '/api/v1/participant-account/sessions', { headers: hubHeaders });
  assert.equal(blockedSessions.status, 403, JSON.stringify(blockedSessions.body));
  assert.equal(blockedSessions.body.error.code, 'PASSWORD_CHANGE_REQUIRED');

  const changed = await api(API_BASE, '/api/v1/participant-account/change-password', {
    method: 'POST', headers: hubHeaders,
    body: JSON.stringify({
      current_password: password,
      new_password: 'PasswordHub6ao!',
      confirm_password: 'PasswordHub6ao!'
    })
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));

  const sessions = await api(API_BASE, '/api/v1/participant-account/sessions', { headers: hubHeaders });
  assert.equal(sessions.status, 200, JSON.stringify(sessions.body));
  const mine = sessions.body.data.sessions.find((row) => String(row.session_id) === String(cleanup.sessionId));
  assert.ok(mine, 'sesi QA harus terdaftar di hub');
  assert.equal(mine.slug, sessionSlug);

  const hubPresentation = await api(PRESENTATION_BASE, '/api/v1/presentation/sessions', { headers: hubHeaders });
  assert.equal(hubPresentation.status, 401, JSON.stringify(hubPresentation.body));

  const bound = await api(API_BASE, '/api/v1/participant-account/bind-session', {
    method: 'POST', headers: hubHeaders,
    body: JSON.stringify({ slug: sessionSlug })
  });
  assert.equal(bound.status, 200, JSON.stringify(bound.body));
  assert.ok(String(bound.body.data.url).includes(sessionSlug));
  const boundHeaders = { Cookie: cookieHeader({ headers: bound.headers }) };
  const presentationSessions = await api(PRESENTATION_BASE, '/api/v1/presentation/sessions', { headers: boundHeaders });
  assert.equal(presentationSessions.status, 200, JSON.stringify(presentationSessions.body));
  assert.ok(presentationSessions.body.data.sessions.some((row) => String(row.id) === String(cleanup.sessionId)));
});
