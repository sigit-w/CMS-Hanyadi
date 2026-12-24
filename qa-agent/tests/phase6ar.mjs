import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE, cookieHeader } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AR-01 backend: resolusi anak efektif + children di /me', () => {
  const routes = read('backend-agent/src/parentRoutes.js');
  assert.match(routes, /x-child-id/);
  assert.match(routes, /effectiveChildId/);
  assert.match(routes, /children: req\.parent\.siblings/);
  assert.match(routes, /wa_norm/);
  assert.doesNotMatch(routes, /\[req\.parent\.participantId\]/);
});

test('Q6AR-02 portal: pemilih anak + header x-child-id + versi aset', () => {
  const js = read('parent-agent/app.js');
  assert.match(js, /x-child-id/);
  assert.match(js, /childSelect/);
  assert.match(js, /portal-child-id/);
  const html = read('parent-agent/index.html');
  assert.match(html, /app\.js\?v=\d+/);
  assert.match(html, /styles\.css\?v=\d+/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = { participantIds: [] };

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body, headers: response.headers };
}

after(async () => {
  try {
    for (const participantId of cleanup.participantIds) {
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [participantId]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = $1', [participantId]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AR-03 integrasi: berpindah anak sekeluarga, di luar keluarga ditolak', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();
  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");

  async function makeChild(label, wa) {
    const password = crypto.randomBytes(18).toString('base64url');
    const created = await api('/api/v1/participants', {
      method: 'POST', headers: admin,
      body: JSON.stringify({
        nama: `QA Anak ${label} 6ar`, email: `qa6ar_${suffix}_${label}@qa.test`,
        kelas: 6, sekolah: 'SD QA', password, jenjang_id: jenjang.rows[0].id, wa_orang_tua: wa
      })
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const participantId = Number(created.body.data.participant.id);
    cleanup.participantIds.push(participantId);
    await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [participantId]);
    const identity = (await query('SELECT username FROM siswa WHERE id = $1', [participantId])).rows[0];
    return { participantId, password, identity: identity?.username || `qa6ar_${suffix}_${label}@qa.test` };
  }

  const first = await makeChild('satu', '081234567890');
  const second = await makeChild('dua', '+6281234567890');
  const outsider = await makeChild('asing', '089876543210');

  const login = await api('/api/v1/parent/login', {
    method: 'POST',
    body: JSON.stringify({ username: first.identity, password: first.password })
  });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  const headers = { Cookie: cookieHeader({ headers: login.headers }) };

  const meSelf = await api('/api/v1/parent/me', { headers });
  assert.equal(meSelf.status, 200, JSON.stringify(meSelf.body));
  assert.equal(Number(meSelf.body.data.student.id), Number(first.participantId));
  assert.deepEqual(
    meSelf.body.data.children.map((row) => Number(row.id)).sort(),
    [first.participantId, second.participantId].sort((a, b) => a - b)
  );

  const meSibling = await api('/api/v1/parent/me', {
    headers: { ...headers, 'x-child-id': String(second.participantId) }
  });
  assert.equal(meSibling.status, 200, JSON.stringify(meSibling.body));
  assert.equal(Number(meSibling.body.data.student.id), Number(second.participantId));

  const siblingInvoices = await api('/api/v1/parent/invoices', {
    headers: { ...headers, 'x-child-id': String(second.participantId) }
  });
  assert.equal(siblingInvoices.status, 200, JSON.stringify(siblingInvoices.body));
  assert.ok(Array.isArray(siblingInvoices.body.data.invoices));

  const outsiderAttempt = await api('/api/v1/parent/me', {
    headers: { ...headers, 'x-child-id': String(outsider.participantId) }
  });
  assert.equal(outsiderAttempt.status, 403, JSON.stringify(outsiderAttempt.body));

  const unknownChild = await api('/api/v1/parent/me', {
    headers: { ...headers, 'x-child-id': '999999999' }
  });
  assert.equal(unknownChild.status, 403, JSON.stringify(unknownChild.body));
});
