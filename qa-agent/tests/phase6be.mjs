import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';
import { hashPassword } from '../../backend-agent/src/auth.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6BE-01 backend: endpoint rapor portal & slip tutor memakai buildPdf existing', () => {
  const parent = read('backend-agent/src/parentRoutes.js');
  assert.match(parent, /parentRouter\.get\('\/report\.pdf'/);
  assert.match(parent, /exportHelpers\.buildPdf/);
  assert.match(parent, /RAPOR BULANAN/);
  const tutor = read('backend-agent/src/tutorRoutes.js');
  assert.match(tutor, /tutorRouter\.get\('\/payouts\/:id\/slip\.pdf'/);
  assert.match(tutor, /SLIP FEE PENGAJAR/);
  assert.match(tutor, /po\.tutor_id = \$2/);
});

test('Q6BE-02 frontend: tombol rapor portal dan tautan slip tutor', () => {
  const portal = read('parent-agent/app.js');
  assert.match(portal, /report\.pdf\?period=/);
  assert.match(portal, /Unduh Rapor PDF/);
  assert.match(portal, /id="reportPeriod"/);
  const tutor = read('tutor-agent/app.js');
  assert.match(tutor, /payouts\/\$\{escapeHtml\(row\.id\)\}\/slip\.pdf/);
  assert.match(tutor, /Unduh slip PDF/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = {
  participantId: null, email: `qa6be_${suffix}@qa.test`,
  tutorIds: [], payoutIds: []
};

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body, response };
}

function cookiePair(response, name) {
  const values = response.headers.getSetCookie ? response.headers.getSetCookie() : [response.headers.get('set-cookie') ?? ''];
  for (const raw of values) {
    const pair = String(raw).split(';')[0];
    if (pair.startsWith(`${name}=`) || pair.includes(`_${name}=`)) return pair;
  }
  return '';
}

async function assertPdf(path, headers) {
  const response = await fetch(`${API_BASE}${path}`, { headers });
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get('content-type') ?? '', /application\/pdf/);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 4)], [0x25, 0x50, 0x44, 0x46]); // %PDF
  assert.ok(bytes.length > 500);
  return bytes;
}

after(async () => {
  try {
    if (cleanup.participantId) {
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = $1', [cleanup.participantId]).catch(() => {});
    }
    for (const id of cleanup.payoutIds) {
      await query('DELETE FROM tutor_payouts WHERE id = $1', [id]).catch(() => {});
    }
    for (const id of cleanup.tutorIds) {
      await query('DELETE FROM tutor_sessions WHERE tutor_id = $1', [id]).catch(() => {});
      await query('DELETE FROM tutors WHERE id = $1', [id]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6BE-03 integrasi: rapor PDF portal + slip tutor terisolasi per tutor', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();

  // Fixture siswa portal
  const password = crypto.randomBytes(18).toString('base64url');
  const participant = await api('/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({ nama: 'QA Rapor 6be', email: cleanup.email, kelas: 6, sekolah: 'SD QA 6be', password })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = participant.body.data.participant.id;
  await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [cleanup.participantId]);
  const identity = (await query('SELECT username FROM siswa WHERE id = $1', [cleanup.participantId])).rows[0];

  const portalLogin = await api('/api/v1/parent/login', {
    method: 'POST',
    body: JSON.stringify({ username: identity?.username || cleanup.email, password })
  });
  assert.equal(portalLogin.status, 200, JSON.stringify(portalLogin.body));
  const portalCookie = cookiePair(portalLogin.response, 'portal_access_token');
  assert.ok(portalCookie);

  const invalid = await api('/api/v1/parent/report.pdf?period=202612', { headers: { Cookie: portalCookie } });
  assert.equal(invalid.status, 400);

  await assertPdf('/api/v1/parent/report.pdf?period=2026-12', { Cookie: portalCookie });

  // Fixture tutor + payout + pembayaran
  async function createTutor(label) {
    const tutorPassword = crypto.randomBytes(18).toString('base64url');
    const username = `qa6be_${label}_${suffix}`;
    const inserted = await query(
      `INSERT INTO tutors (name, username, password_hash, must_change_password, is_active, fee_mode, per_session_rate)
       VALUES ($1, $2, $3, false, true, 'per_session', 100000) RETURNING id`,
      [`QA Tutor 6be ${label}`, username, await hashPassword(tutorPassword)]
    );
    const id = inserted.rows[0].id;
    cleanup.tutorIds.push(id);
    return { id, username, password: tutorPassword };
  }

  const tutorA = await createTutor('a');
  const tutorB = await createTutor('b');
  const payout = await query(
    `INSERT INTO tutor_payouts (tutor_id, period_month, fee_mode, performed_sessions, amount, status)
     VALUES ($1, '2026-12-01', 'per_session', 8, 800000, 'pending') RETURNING id`,
    [tutorA.id]
  );
  cleanup.payoutIds.push(payout.rows[0].id);
  await query(
    `INSERT INTO tutor_payout_payments (payout_id, amount, reference) VALUES ($1, 300000, 'TEST-6be')`,
    [payout.rows[0].id]
  );

  async function tutorCookie(tutor) {
    const login = await api('/api/v1/tutor/login', {
      method: 'POST',
      body: JSON.stringify({ username: tutor.username, password: tutor.password })
    });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    const cookie = cookiePair(login.response, 'tutor_access_token');
    assert.ok(cookie);
    return cookie;
  }

  await assertPdf(`/api/v1/tutor/payouts/${payout.rows[0].id}/slip.pdf`, { Cookie: await tutorCookie(tutorA) });

  const foreign = await api(`/api/v1/tutor/payouts/${payout.rows[0].id}/slip.pdf`, { headers: { Cookie: await tutorCookie(tutorB) } });
  assert.equal(foreign.status, 404);
});
