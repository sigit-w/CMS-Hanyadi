import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import {
  adminHeaders, API_BASE, PRESENTATION_BASE, participantLogin, cookieHeader
} from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AI-01 backend portal: login siswa sesi-netral + requireParent + refresh khusus', () => {
  const routes = read('backend-agent/src/parentRoutes.js');
  assert.match(routes, /jenis = 'siswa'/);
  assert.match(routes, /tryout_session_id IS NULL/);
  assert.match(routes, /parent\.read/);
  assert.match(routes, /requireParent/);
  assert.match(routes, /parentRouter\.post\('\/login'/);
  assert.match(routes, /parentRouter\.post\('\/refresh'/);
  assert.match(routes, /parentRouter\.get\('\/invoices'/);
  assert.match(routes, /parentRouter\.get\('\/schedules'/);
  assert.match(routes, /parentRouter\.get\('\/results'/);
  const app = read('backend-agent/src/app.js');
  assert.match(app, /parentRouter/);
  assert.match(app, /\/api\/v1\/parent/);
});

test('Q6AI-02 frontend portal: login, empat panel, refresh-sekali, data di-escape', () => {
  const html = read('parent-agent/index.html');
  assert.match(html, /Portal Orang Tua/);
  assert.match(html, /id="loginForm"/);
  assert.match(html, /id="invoiceBody"/);
  assert.match(html, /id="scheduleBody"/);
  assert.match(html, /id="resultBody"/);
  assert.match(html, /Login Orang Tua/);
  assert.match(html, /username dan password peserta didik/);
  const js = read('parent-agent/app.js');
  assert.match(js, /\/parent/);
  assert.match(js, /rawApi\('\/refresh'/);
  assert.match(js, /escapeHtml/);
  const css = read('parent-agent/styles.css');
  assert.match(css, /\.invoice-row/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = {
  questionId: null, eventId: null, sessionId: null, participantId: null,
  email: `qa6ai_${suffix}@qa.test`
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
      await query('DELETE FROM tryout_submissions WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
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
    if (cleanup.questionId) {
      await query('DELETE FROM questions WHERE id = $1', [cleanup.questionId]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AI-03 integrasi: login portal, isolasi JWT tryout, refresh, hasil mengikuti visibilitas', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();

  const question = await api(API_BASE, '/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem: `QA portal 6ai ${suffix}`, jenjang: 'SD', mapel: 'MTKA',
      question_type: 'multiple_choice', difficulty: 'easy',
      options: [
        { key: 'A', content: 'Salah' }, { key: 'B', content: 'Tepat' },
        { key: 'C', content: 'Salah' }, { key: 'D', content: 'Salah' }
      ],
      correct_keys: ['B'], explanation: 'Pembahasan QA portal'
    })
  });
  assert.equal(question.status, 201, JSON.stringify(question.body));
  cleanup.questionId = question.body.data.question.id;

  const password = crypto.randomBytes(18).toString('base64url');
  const participant = await api(API_BASE, '/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      nama: 'QA Anak Portal', email: cleanup.email, kelas: 6,
      sekolah: 'SD QA Portal', password
    })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = participant.body.data.participant.id;
  // Fase 6ak: fixture melewati gerbang ganti password pertama.
  await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [cleanup.participantId]);
  const identity = (await query('SELECT username FROM siswa WHERE id = $1', [cleanup.participantId])).rows[0];
  const parentIdentity = identity?.username || cleanup.email;

  const mapel = await query("SELECT id FROM mapels WHERE code = 'MTKA'");
  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const now = new Date();
  const event = await query(
    `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [`QA Portal ${suffix}`, `qa6ai-${suffix}`, jenjang.rows[0].id,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString()]
  );
  cleanup.eventId = event.rows[0].id;
  const session = await query(
    `INSERT INTO tryout_sessions
       (name, slug, session_date, start_at, end_at, is_active, event_id, mapel_id, result_visibility)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, true, $5, $6, 'score')
     RETURNING id, slug`,
    [`QA Sesi Portal ${suffix}`, `qa6ai-${suffix}-sesi`,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString(),
      cleanup.eventId, mapel.rows[0].id]
  );
  cleanup.sessionId = session.rows[0].id;
  await query(
    `INSERT INTO tryout_session_mapels (session_id, mapel_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [cleanup.sessionId, mapel.rows[0].id]
  );
  await query(
    `INSERT INTO tryout_session_questions (session_id, question_id, position)
     VALUES ($1, $2, 0)`,
    [cleanup.sessionId, cleanup.questionId]
  );
  await query(
    `INSERT INTO tryout_session_participants (session_id, participant_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [cleanup.sessionId, cleanup.participantId]
  );

  // Login tryout biasa (terikat sesi) tidak boleh membuka portal.
  const tryoutLogin = await participantLogin(cleanup.email, password, session.rows[0].slug);
  assert.equal(tryoutLogin.status, 200, JSON.stringify(await tryoutLogin.clone().json().catch(() => ({}))));
  const tryoutCookie = cookieHeader(tryoutLogin);
  const portalWithTryoutJwt = await api(API_BASE, '/api/v1/parent/me', { headers: { Cookie: tryoutCookie } });
  assert.equal(portalWithTryoutJwt.status, 403, JSON.stringify(portalWithTryoutJwt.body));

  // Peserta mengerjakan soal lewat presentation submit-all.
  const submitted = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
    method: 'POST', headers: { Cookie: tryoutCookie },
    body: JSON.stringify({
      session_id: cleanup.sessionId,
      answers: [{ question_id: cleanup.questionId, answer: 'B', answer_text: null }]
    })
  });
  assert.equal(submitted.status, 200, JSON.stringify(submitted.body));

  // Password salah di login portal ditolak.
  const badLogin = await api(API_BASE, '/api/v1/parent/login', {
    method: 'POST',
    body: JSON.stringify({ username: parentIdentity, password: 'salah-sama-sekali' })
  });
  assert.equal(badLogin.status, 401, JSON.stringify(badLogin.body));

  // Login portal dengan kredensial peserta didik yang sama.
  const parentLogin = await api(API_BASE, '/api/v1/parent/login', {
    method: 'POST',
    body: JSON.stringify({ username: parentIdentity, password })
  });
  assert.equal(parentLogin.status, 200, JSON.stringify(parentLogin.body));
  const parentHeaders = { Cookie: cookieHeader({ headers: parentLogin.headers }) };

  const me = await api(API_BASE, '/api/v1/parent/me', { headers: parentHeaders });
  assert.equal(me.status, 200, JSON.stringify(me.body));
  assert.equal(me.body.data.student.nama, 'QA Anak Portal');

  const invoices = await api(API_BASE, '/api/v1/parent/invoices', { headers: parentHeaders });
  assert.equal(invoices.status, 200, JSON.stringify(invoices.body));
  assert.ok(Array.isArray(invoices.body.data.invoices));

  const schedules = await api(API_BASE, '/api/v1/parent/schedules', { headers: parentHeaders });
  assert.equal(schedules.status, 200, JSON.stringify(schedules.body));
  assert.ok(Array.isArray(schedules.body.data.upcoming));

  const results = await api(API_BASE, '/api/v1/parent/results', { headers: parentHeaders });
  assert.equal(results.status, 200, JSON.stringify(results.body));
  const mine = results.body.data.results.find((row) => String(row.session_id) === String(cleanup.sessionId));
  assert.ok(mine, 'hasil sesi QA harus ada di portal');
  assert.equal(mine.visible, true);
  assert.equal(mine.summary.percent, 100);
  assert.ok(String(mine.tryout_url).includes(session.rows[0].slug));

  // Refresh khusus portal memutar sesi dan akses tetap jalan.
  const refreshed = await api(API_BASE, '/api/v1/parent/refresh', {
    method: 'POST', headers: parentHeaders
  });
  assert.equal(refreshed.status, 200, JSON.stringify(refreshed.body));
  const parentHeaders2 = { Cookie: cookieHeader({ headers: refreshed.headers }) };
  const me2 = await api(API_BASE, '/api/v1/parent/me', { headers: parentHeaders2 });
  assert.equal(me2.status, 200, JSON.stringify(me2.body));

  // Turunkan visibilitas sesi ke admin: hasil tertutup lagi di portal.
  await query('UPDATE tryout_sessions SET result_visibility = $2 WHERE id = $1', [cleanup.sessionId, 'admin']);
  const hidden = await api(API_BASE, '/api/v1/parent/results', { headers: parentHeaders2 });
  const hiddenRow = hidden.body.data.results.find((row) => String(row.session_id) === String(cleanup.sessionId));
  assert.equal(hiddenRow.visible, false);
  assert.equal(hiddenRow.summary, null);
});
