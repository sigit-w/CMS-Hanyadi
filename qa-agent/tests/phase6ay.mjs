import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { API_BASE } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AY-01 nama cookie terpisah per aplikasi (ADR-045)', () => {
  const parent = read('backend-agent/src/parentRoutes.js');
  assert.match(parent, /portal_access_token/);
  assert.match(parent, /portal_refresh_token/);
  const tutor = read('backend-agent/src/tutorRoutes.js');
  assert.match(tutor, /tutor_access_token/);
  assert.match(tutor, /tutor_refresh_token/);
  const participant = read('backend-agent/src/participantAccountRoutes.js');
  assert.match(participant, /tryout_access_token/);
  assert.match(participant, /tryout_refresh_token/);
  const auth = read('backend-agent/src/authRoutes.js');
  assert.match(auth, /setTryoutSessionCookies/);
  assert.match(auth, /requestAuthScope/);
  const presentation = read('presentation-service/src/auth.js');
  assert.match(presentation, /tryout_access_token/);
  // BO memakai nama dasar via prefixedCookieName (prefix kosong di production, terisi di staging)
  assert.match(auth, /prefixedCookieName\('access_token'\)/);
  const config = read('backend-agent/src/config.js');
  assert.match(config, /AUTH_COOKIE_PREFIX/);
});

test('Q6AY-02 toggle mata password di BO dan aplikasi statis', () => {
  const component = read('frontend-agent/src/components/ui/password-input.jsx');
  assert.match(component, /EyeOff/);
  assert.match(component, /visible \? 'text' : 'password'/);
  for (const file of ['components/LoginView.jsx', 'pages/UserManagement.jsx', 'pages/PesertaManagement.jsx', 'pages/ProspektusManagement.jsx', 'pages/BimbelTutorManagement.jsx']) {
    const source = read(`frontend-agent/src/${file}`);
    assert.match(source, /PasswordInput/, file);
    assert.doesNotMatch(source, /type="password"/, file);
  }
  for (const app of ['parent-agent', 'tutor-agent', 'tryout-agent']) {
    const js = read(`${app}/app.js`);
    assert.match(js, /pw-toggle/, app);
    assert.match(js, /input\[type="password"\]/, app);
    const css = read(`${app}/styles.css`);
    assert.match(css, /\.pw-toggle/, app);
  }
});

test('Q6AY-03 path endpoint WA dapat diatur (WA_API_PATH)', () => {
  const config = read('backend-agent/src/config.js');
  assert.match(config, /WA_API_PATH/);
  assert.match(config, /'\/messages'/);
  const notify = read('backend-agent/src/waNotify.js');
  assert.match(notify, /apiPath/);
  assert.match(notify, /body: JSON\.stringify\(\{ to: row\.recipient_wa, body: row\.message_text \}\)/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = { participantId: null, email: `qa6ay_${suffix}@qa.test` };

function cookieMap(response) {
  const values = response.headers.getSetCookie ? response.headers.getSetCookie() : [response.headers.get('set-cookie') ?? ''];
  const map = {};
  for (const raw of values) {
    const pair = String(raw).split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) map[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
  }
  for (const suffix of ['portal_access_token', 'portal_refresh_token', 'tryout_access_token', 'tryout_refresh_token']) {
    if (map[suffix] === undefined) {
      const found = Object.keys(map).find((k) => k.endsWith(`_${suffix}`));
      if (found) map[suffix] = map[found];
    }
  }
  if (map.access_token === undefined) {
    const found = Object.keys(map).find((k) => k.endsWith('_access_token') && !/(portal|tutor|tryout)_access_token$/.test(k));
    if (found) map.access_token = map[found];
  }
  if (map.refresh_token === undefined) {
    const found = Object.keys(map).find((k) => k.endsWith('_refresh_token') && !/(portal|tutor|tryout)_refresh_token$/.test(k));
    if (found) map.refresh_token = map[found];
  }
  return map;
}

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body, response };
}

after(async () => {
  try {
    if (cleanup.participantId) {
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = $1', [cleanup.participantId]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AY-04 integrasi: login portal tidak menimpa sesi BO', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }

  // Admin BO login (nama cookie lama)
  const adminLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: process.env.QA_ADMIN_USERNAME, password: process.env.QA_ADMIN_PASSWORD })
  });
  assert.equal(adminLogin.status, 200, JSON.stringify(adminLogin.body));
  const adminCookies = cookieMap(adminLogin.response);
  assert.ok(adminCookies.access_token, 'cookie BO access_token harus terbit');
  assert.equal(adminCookies.portal_access_token, undefined);

  // Fixture siswa untuk portal
  const rawPairs = (resp) => (resp.headers.getSetCookie ? resp.headers.getSetCookie() : []).map((c) => String(c).split(';')[0]).join('; ');
  const adminHeaders = { Cookie: rawPairs(adminLogin.response) };
  const password = crypto.randomBytes(18).toString('base64url');
  const participant = await api('/api/v1/participants', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ nama: 'QA Anak 6ay', email: cleanup.email, kelas: 6, sekolah: 'SD QA 6ay', password })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = participant.body.data.participant.id;
  await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [cleanup.participantId]);
  const identity = (await query('SELECT username FROM siswa WHERE id = $1', [cleanup.participantId])).rows[0];
  const portalIdentity = identity?.username || cleanup.email;

  // Portal login: cookie bernama portal_*, nilai berbeda dari cookie BO
  const portalLogin = await api('/api/v1/parent/login', {
    method: 'POST',
    body: JSON.stringify({ username: portalIdentity, password })
  });
  assert.equal(portalLogin.status, 200, JSON.stringify(portalLogin.body));
  const portalCookies = cookieMap(portalLogin.response);
  assert.ok(portalCookies.portal_access_token, 'cookie portal_access_token harus terbit');
  assert.equal(portalCookies.access_token, undefined, 'portal tidak boleh menulis access_token BO');

  // Browser dengan kedua sesi: BO tetap admin, portal tetap siswa
  const combined = `${rawPairs(adminLogin.response)}; ${rawPairs(portalLogin.response)}`;
  const boMe = await api('/api/v1/auth/me', { headers: { Cookie: combined } });
  assert.equal(boMe.status, 200, JSON.stringify(boMe.body));
  assert.equal(boMe.body.data.user.username, process.env.QA_ADMIN_USERNAME);
  const portalMe = await api('/api/v1/parent/me', { headers: { Cookie: combined } });
  assert.equal(portalMe.status, 200, JSON.stringify(portalMe.body));

  // Fallback sesi lama: portal menerima JWT lama pada nama access_token
  const legacyName = Object.keys(adminCookies).find((k) => k.endsWith('access_token') && !/(portal|tutor|tryout)_access_token$/.test(k));
  const legacy = await api('/api/v1/parent/me', { headers: { Cookie: `${legacyName}=${portalCookies.portal_access_token}` } });
  assert.equal(legacy.status, 200, JSON.stringify(legacy.body));
});
