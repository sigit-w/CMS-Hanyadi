import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE, cookieHeader } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AU-01 migrasi + router tutor + kredensial CRUD tutor', () => {
  const migration = read('db/migrations/060_tutor_accounts_sessions.sql');
  assert.match(migration, /must_change_password/);
  assert.match(migration, /tutor_sessions/);
  assert.match(migration, /uq_tutors_username_lower/);
  const routes = read('backend-agent/src/tutorRoutes.js');
  assert.match(routes, /account_type: 'tutor'/);
  assert.match(routes, /tutor\.portal/);
  assert.match(routes, /PASSWORD_CHANGE_REQUIRED/);
  assert.match(routes, /post\('\/login'/);
  const bimbel = read('backend-agent/src/bimbelRoutes.js');
  assert.match(bimbel, /tutorCredentialInput/);
  assert.match(bimbel, /must_change_password = CASE WHEN/);
  const app = read('backend-agent/src/app.js');
  assert.match(app, /\/api\/v1\/tutor/);
});

test('Q6AU-02 frontend tutor + form BO + vhost siap', () => {
  assert.ok(existsSync(`${ROOT}/tutor-agent/index.html`));
  const js = read('tutor-agent/app.js');
  assert.match(js, /\/schedules/);
  assert.match(js, /\/payouts/);
  assert.match(js, /PASSWORD_CHANGE_REQUIRED/);
  const tutorForm = read('frontend-agent/src/pages/BimbelTutorManagement.jsx');
  assert.match(tutorForm, /Username portal/);
  assert.match(tutorForm, /Password portal/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = {
  tutorIds: [], sessionId: null, programId: null, roomId: null, participantId: null,
  email: `qa6au_${suffix}@qa.test`
};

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
    if (cleanup.sessionId) {
      await query('DELETE FROM bimbel_sessions WHERE id = $1', [cleanup.sessionId]).catch(() => {});
    }
    if (cleanup.participantId) {
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = $1', [cleanup.participantId]).catch(() => {});
    }
    for (const tutorId of cleanup.tutorIds) {
      await query('DELETE FROM tutor_sessions WHERE tutor_id = $1', [tutorId]).catch(() => {});
      await query('DELETE FROM tutors WHERE id = $1', [tutorId]).catch(() => {});
    }
    if (cleanup.programId) {
      await query('DELETE FROM program_belajar WHERE id = $1', [cleanup.programId]).catch(() => {});
    }
    if (cleanup.roomId) {
      await query('DELETE FROM rooms WHERE id = $1', [cleanup.roomId]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AU-03 integrasi: login tutor, wajib ganti, jadwal & payout hanya milik sendiri', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();
  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");

  const tutorUsername = `qa6au_${suffix}`;
  const tutorPassword = crypto.randomBytes(18).toString('base64url');
  const tutor = await api('/api/v1/bimbel/tutors', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      name: 'QA Tutor Portal', email: `qa6au_tutor_${suffix}@qa.test`,
      fee_mode: 'flat_monthly', fee_amount: 500000, username: tutorUsername, password: tutorPassword
    })
  });
  assert.equal(tutor.status, 201, JSON.stringify(tutor.body));
  cleanup.tutorIds.push(Number(tutor.body.data.tutor.id));
  const tutorId = Number(tutor.body.data.tutor.id);
  assert.equal(tutor.body.data.tutor.must_change_password, true);

  const otherTutor = await api('/api/v1/bimbel/tutors', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      name: 'QA Tutor Lain', fee_mode: 'per_session', per_session_rate: 50000,
      username: `qa6au_other_${suffix}`, password: crypto.randomBytes(18).toString('base64url')
    })
  });
  assert.equal(otherTutor.status, 201, JSON.stringify(otherTutor.body));
  cleanup.tutorIds.push(Number(otherTutor.body.data.tutor.id));

  const login = await api('/api/v1/tutor/login', {
    method: 'POST',
    body: JSON.stringify({ username: tutorUsername, password: tutorPassword })
  });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  assert.equal(login.body.data.user.must_change_password, true);
  const headers = { Cookie: cookieHeader({ headers: login.headers }) };

  const blockedSchedules = await api('/api/v1/tutor/schedules', { headers });
  assert.equal(blockedSchedules.status, 403, JSON.stringify(blockedSchedules.body));
  assert.equal(blockedSchedules.body.error.code, 'PASSWORD_CHANGE_REQUIRED');

  const changed = await api('/api/v1/tutor/change-password', {
    method: 'POST', headers,
    body: JSON.stringify({
      current_password: tutorPassword,
      new_password: 'PasswordTutor6au!',
      confirm_password: 'PasswordTutor6au!'
    })
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));

  const program = await query(
    `INSERT INTO program_belajar (name, kelas, jenjang_id) VALUES ($1, 6, $2) RETURNING id`,
    [`QA Program 6au ${suffix}`, jenjang.rows[0].id]
  );
  cleanup.programId = program.rows[0].id;
  const room = await query(
    `INSERT INTO rooms (name, capacity) VALUES ($1, 10) RETURNING id`,
    [`QA Ruang 6au ${suffix}`]
  );
  cleanup.roomId = room.rows[0].id;
  const session = await query(
    `INSERT INTO bimbel_sessions (program_id, tutor_id, room_id, session_date, start_time, end_time, status, meeting_url)
     VALUES ($1, $2, $3, CURRENT_DATE + 1, '08:00', '10:00', 'scheduled', 'https://meet.example.com/qa6au') RETURNING id`,
    [cleanup.programId, tutorId, cleanup.roomId]
  );
  cleanup.sessionId = session.rows[0].id;
  await query(
    `INSERT INTO tutor_payouts (tutor_id, period_month, fee_mode, amount, performed_sessions, status)
     VALUES ($1, date_trunc('month', CURRENT_DATE)::date, 'flat_monthly', 500000, 8, 'pending')`,
    [tutorId]
  );

  const me = await api('/api/v1/tutor/me', { headers });
  assert.equal(me.status, 200, JSON.stringify(me.body));
  assert.equal(Number(me.body.data.tutor.id), tutorId);
  assert.equal(me.body.data.tutor.must_change_password, false);

  const schedules = await api('/api/v1/tutor/schedules', { headers });
  assert.equal(schedules.status, 200, JSON.stringify(schedules.body));
  assert.ok(schedules.body.data.upcoming.some((row) => String(row.id) === String(cleanup.sessionId)));

  const payouts = await api('/api/v1/tutor/payouts', { headers });
  assert.equal(payouts.status, 200, JSON.stringify(payouts.body));
  assert.equal(payouts.body.data.payouts.length, 1);
  assert.equal(Number(payouts.body.data.payouts[0].amount), 500000);

  const participantJwt = await api('/api/v1/tutor/me', { headers: { Cookie: 'access_token=invalid' } });
  assert.equal(participantJwt.status, 401);
});
