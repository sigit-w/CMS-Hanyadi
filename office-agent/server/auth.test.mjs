process.env.OFFICE_USERNAME = 'tester';
process.env.OFFICE_PASSWORD = 'rahasia-uji-123';
process.env.OFFICE_SESSION_SECRET = 'test-secret-'.padEnd(64, 'x');
process.env.OFFICE_COOKIE_SECURE = '0';

import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const { server } = await import('./index.js');

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

after(() => {
  server.closeAllConnections?.();
  server.close();
});

async function login(password = 'rahasia-uji-123', username = 'tester') {
  return fetch(`${base}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

test('health dan halaman login tersedia tanpa sesi', async () => {
  const health = await fetch(`${base}/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true, service: 'hanyadi-virtual-office' });

  const page = await fetch(`${base}/login`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Masuk ke office/);
});

test('/api/office menolak permintaan tanpa sesi', async () => {
  const response = await fetch(`${base}/api/office`);
  assert.equal(response.status, 401);
});

test('login menolak password salah dan menerima password benar', async () => {
  const wrong = await login('salah');
  assert.equal(wrong.status, 401);

  const ok = await login();
  assert.equal(ok.status, 200);
  const cookie = ok.headers.get('set-cookie') || '';
  assert.match(cookie, /office_session=/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
});

test('sesi valid mengakses /api/session dan diarahkan dari /login', async () => {
  const ok = await login();
  const cookie = String(ok.headers.get('set-cookie')).split(';')[0];

  const session = await fetch(`${base}/api/session`, { headers: { cookie } });
  assert.deepEqual(await session.json(), { authenticated: true, username: 'tester' });

  const page = await fetch(`${base}/login`, {
    headers: { cookie },
    redirect: 'manual',
  });
  assert.equal(page.status, 302);
  assert.equal(page.headers.get('location'), '/');
});

test('logout menghapus sesi', async () => {
  const ok = await login();
  const cookie = String(ok.headers.get('set-cookie')).split(';')[0];

  const out = await fetch(`${base}/api/logout`, {
    method: 'POST',
    headers: { cookie },
  });
  assert.equal(out.status, 200);
  assert.match(String(out.headers.get('set-cookie')), /Max-Age=0/);

  const session = await fetch(`${base}/api/session`);
  assert.deepEqual(await session.json(), { authenticated: false, username: null });
});

test('login menolak origin lintas situs', async () => {
  const response = await fetch(`${base}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://contoh-lain.test',
    },
    body: JSON.stringify({ username: 'tester', password: 'rahasia-uji-123' }),
  });
  assert.equal(response.status, 403);
});
