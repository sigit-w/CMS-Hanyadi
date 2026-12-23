import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE, participantLogin, cookieHeader } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AM-01 migrasi + helper audit + endpoint tergerbang reports.read', () => {
  const migration = read('db/migrations/056_audit_logs.sql');
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.audit_logs/);
  assert.match(migration, /actor_kind/);
  const helper = read('backend-agent/src/audit.js');
  assert.match(helper, /export async function logAudit/);
  assert.match(helper, /INSERT INTO audit_logs/);
  const routes = read('backend-agent/src/auditRoutes.js');
  assert.match(routes, /authorize\('reports\.read'\)/);
  assert.match(routes, /\/audit-logs/);
  const app = read('backend-agent/src/routes.js');
  assert.match(app, /auditRouter/);
});

test('Q6AM-02 hook tercatat di semua aksi sensitif', () => {
  const expectations = [
    ['backend-agent/src/bimbelRoutes.js', ['billing.invoice.discount', 'billing.invoice.payment', 'payout.status', 'payout.pay']],
    ['backend-agent/src/tryoutRoutes.js', ['tryout.registration.confirm', 'tryout.registration.reject']],
    ['backend-agent/src/researchSubmissionRoutes.js', ['question.approve', 'question.reject']],
    ['backend-agent/src/participantRoutes.js', ['participant.password.reset']],
    ['backend-agent/src/roleRoutes.js', ['role.permissions.update']],
    ['backend-agent/src/participantAccountRoutes.js', ['participant.password.change']]
  ];
  for (const [path, actions] of expectations) {
    const source = read(path);
    assert.match(source, /logAudit/, `${path} harus memakai logAudit`);
    for (const action of actions) {
      assert.ok(source.includes(`'${action}'`), `${path} harus mencatat ${action}`);
    }
  }
});

test('Q6AM-03 frontend: halaman Log Aktivitas + nav Setting', () => {
  const page = read('frontend-agent/src/pages/AuditLogs.jsx');
  assert.match(page, /Log Aktivitas/);
  assert.match(page, /getAuditLogs/);
  const app = read('frontend-agent/src/App.jsx');
  assert.match(app, /Log Aktivitas/);
  assert.match(app, /\/audit-logs/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = { roleId: null, participantId: null, email: `qa6am_${suffix}@qa.test` };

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
    if (cleanup.participantId) {
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = $1', [cleanup.participantId]).catch(() => {});
    }
    if (cleanup.roleId) {
      await query('DELETE FROM role_permissions WHERE role_id = $1', [cleanup.roleId]).catch(() => {});
      await query('DELETE FROM roles WHERE id = $1', [cleanup.roleId]).catch(() => {});
    }
    await query(
      `DELETE FROM audit_logs WHERE actor_label = 'qa6amadmin' OR entity_id IN ($1, $2)`,
      [String(cleanup.roleId ?? -1), String(cleanup.participantId ?? -1)]
    ).catch(() => {});
  } finally {
    await pool.end();
  }
});

test('Q6AM-04 integrasi: aksi tercatat (permission role, reset & ganti password) dan endpoint tergerbang', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();
  const adminUsername = process.env.QA_ADMIN_USERNAME || 'admin';

  const unauthenticated = await api('/api/v1/audit-logs');
  assert.equal(unauthenticated.status, 401);

  const roleCode = `qa6am_${suffix}`;
  const role = await api('/api/v1/roles', {
    method: 'POST', headers: admin,
    body: JSON.stringify({ code: roleCode, name: 'QA Audit Role' })
  });
  assert.equal(role.status, 201, JSON.stringify(role.body));
  cleanup.roleId = role.body.data.role.id;

  const saved = await api(`/api/v1/roles/${cleanup.roleId}/permissions`, {
    method: 'PUT', headers: admin,
    body: JSON.stringify({ permissions: ['questions.read'] })
  });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));

  const password1 = crypto.randomBytes(18).toString('base64url');
  const participant = await api('/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      nama: 'QA Peserta Audit', email: cleanup.email, kelas: 6, sekolah: 'SD QA', password: password1
    })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = participant.body.data.participant.id;

  const password2 = crypto.randomBytes(18).toString('base64url');
  const reset = await api(`/api/v1/participants/${cleanup.participantId}/password`, {
    method: 'PUT', headers: admin,
    body: JSON.stringify({ password: password2, confirm_password: password2 })
  });
  assert.equal(reset.status, 200, JSON.stringify(reset.body));

  const logged = await participantLogin(cleanup.email, password2, 'qa6am-tanpa-slug');
  // Login tryout tanpa slug valid memang ditolak; login portal dipakai untuk ganti password.
  const parentLogin = await api('/api/v1/parent/login', {
    method: 'POST',
    body: JSON.stringify({ username: cleanup.email, password: password2 })
  });
  assert.equal(parentLogin.status, 200, JSON.stringify(parentLogin.body));
  const parentHeaders = { Cookie: cookieHeader({ headers: parentLogin.headers }) };
  const changed = await api('/api/v1/participant-account/change-password', {
    method: 'POST', headers: parentHeaders,
    body: JSON.stringify({
      current_password: password2,
      new_password: 'PasswordAudit6am!',
      confirm_password: 'PasswordAudit6am!'
    })
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));

  const roleLogs = await api(`/api/v1/audit-logs?action=role.permissions.update&actor=${encodeURIComponent(adminUsername)}`, { headers: admin });
  assert.equal(roleLogs.status, 200, JSON.stringify(roleLogs.body));
  const roleRow = roleLogs.body.data.logs.find((row) => String(row.entity_id) === String(cleanup.roleId));
  assert.ok(roleRow, 'audit update permission role harus tercatat');
  assert.deepEqual(roleRow.details.permissions, ['questions.read']);

  const resetLogs = await api('/api/v1/audit-logs?action=participant.password.reset', { headers: admin });
  const resetRow = resetLogs.body.data.logs.find((row) => String(row.entity_id) === String(cleanup.participantId));
  assert.ok(resetRow, 'audit reset password peserta harus tercatat');

  const changeLogs = await api('/api/v1/audit-logs?action=participant.password.change', { headers: admin });
  const changeRow = changeLogs.body.data.logs.find((row) => String(row.entity_id) === String(cleanup.participantId));
  assert.ok(changeRow, 'audit ganti password peserta harus tercatat');
  assert.equal(changeRow.actor_kind, 'participant');
});
