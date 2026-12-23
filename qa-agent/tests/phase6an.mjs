import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AN-01 BO lazy per halaman + manualChunks vendor', () => {
  const app = read('frontend-agent/src/App.jsx');
  assert.match(app, /lazy\(\(\) => import\('\.\/pages\/Dashboard\.jsx'\)\)/);
  assert.match(app, /lazy\(\(\) => import\('\.\/pages\/BimbelSessionManagement\.jsx'\)\)/);
  assert.match(app, /Suspense/);
  const vite = read('frontend-agent/vite.config.js');
  assert.match(vite, /manualChunks/);
  assert.match(vite, /react-vendor/);
});

test('Q6AN-02 build aset ber-hash tryout/portal tersedia', () => {
  for (const dir of ['tryout-agent', 'parent-agent']) {
    assert.ok(existsSync(`${ROOT}/${dir}/scripts/build-assets.mjs`), `${dir} harus punya build-assets.mjs`);
    const pkg = JSON.parse(read(`${dir}/package.json`));
    assert.match(pkg.scripts.build, /build-assets\.mjs/);
    assert.ok(existsSync(`${ROOT}/${dir}/README.md`), `${dir} harus punya README build`);
  }
});

test('Q6AN-03 endpoint rekap kehadiran + kartu BO', () => {
  const routes = read('backend-agent/src/bimbelRoutes.js');
  assert.match(routes, /\/bimbel\/reports\/student-attendance/);
  assert.match(routes, /attendance_pct/);
  const page = read('frontend-agent/src/pages/BimbelSessionManagement.jsx');
  assert.match(page, /Rekap Kehadiran Siswa/);
  assert.match(page, /getStudentAttendance/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = { participantId: null, sessionIds: [], programId: null, tutorId: null, roomId: null };

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

after(async () => {
  try {
    for (const sessionId of cleanup.sessionIds) {
      await query('DELETE FROM bimbel_sessions WHERE id = $1', [sessionId]).catch(() => {});
    }
    if (cleanup.participantId) {
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = $1', [cleanup.participantId]).catch(() => {});
    }
    if (cleanup.programId) {
      await query('DELETE FROM program_belajar WHERE id = $1', [cleanup.programId]).catch(() => {});
    }
    if (cleanup.tutorId) {
      await query('DELETE FROM tutors WHERE id = $1', [cleanup.tutorId]).catch(() => {});
    }
    if (cleanup.roomId) {
      await query('DELETE FROM rooms WHERE id = $1', [cleanup.roomId]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AN-04 integrasi: rekap kehadiran dari fixture attendance (butuh QA_ADMIN_PASSWORD)', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();

  const unauthenticated = await api('/api/v1/bimbel/reports/student-attendance?siswa_id=1');
  assert.equal(unauthenticated.status, 401);

  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const participant = await api('/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      nama: 'QA Rekap 6an', email: `qa6an_${suffix}@qa.test`, kelas: 6, sekolah: 'SD QA',
      password: crypto.randomBytes(18).toString('base64url'), jenjang_id: jenjang.rows[0].id
    })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = participant.body.data.participant.id;

  const empty = await api(`/api/v1/bimbel/reports/student-attendance?siswa_id=${cleanup.participantId}`, { headers: admin });
  assert.equal(empty.status, 200, JSON.stringify(empty.body));
  assert.equal(empty.body.data.summary.total_recorded, 0);
  assert.equal(empty.body.data.summary.attendance_pct, null);

  const program = await query(
    `INSERT INTO program_belajar (name, kelas, jenjang_id) VALUES ($1, 6, $2) RETURNING id`,
    [`QA Program 6an ${suffix}`, jenjang.rows[0].id]
  );
  cleanup.programId = program.rows[0].id;
  const tutor = await query(
    `INSERT INTO tutors (name, fee_mode, fee_amount) VALUES ($1, 'flat_monthly', 0) RETURNING id`,
    [`QA Tutor 6an ${suffix}`]
  );
  cleanup.tutorId = tutor.rows[0].id;
  const room = await query(
    `INSERT INTO rooms (name, capacity) VALUES ($1, 10) RETURNING id`,
    [`QA Ruang 6an ${suffix}`]
  );
  cleanup.roomId = room.rows[0].id;

  const statuses = ['present', 'absent'];
  for (let index = 0; index < statuses.length; index += 1) {
    const session = await query(
      `INSERT INTO bimbel_sessions (program_id, tutor_id, room_id, session_date, start_time, end_time, status)
       VALUES ($1, $2, $3, CURRENT_DATE - ($4::int * INTERVAL '1 day'), '08:00', '10:00', 'completed') RETURNING id`,
      [cleanup.programId, cleanup.tutorId, cleanup.roomId, index]
    );
    cleanup.sessionIds.push(session.rows[0].id);
    await query(
      `INSERT INTO bimbel_session_students (session_id, siswa_id) VALUES ($1, $2)`,
      [session.rows[0].id, cleanup.participantId]
    );
    await query(
      `INSERT INTO bimbel_attendance (session_id, kind, siswa_id, status) VALUES ($1, 'siswa', $2, $3)`,
      [session.rows[0].id, cleanup.participantId, statuses[index]]
    );
  }

  const rekap = await api(`/api/v1/bimbel/reports/student-attendance?siswa_id=${cleanup.participantId}`, { headers: admin });
  assert.equal(rekap.status, 200, JSON.stringify(rekap.body));
  assert.equal(rekap.body.data.summary.total_recorded, 2);
  assert.equal(rekap.body.data.summary.present, 1);
  assert.equal(rekap.body.data.summary.absent, 1);
  assert.equal(rekap.body.data.summary.attendance_pct, 50);
  assert.equal(rekap.body.data.by_program.length, 1);
  assert.equal(rekap.body.data.recent.length, 2);
});
