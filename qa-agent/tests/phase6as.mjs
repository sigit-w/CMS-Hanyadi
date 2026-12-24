import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE, cookieHeader } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AS-01 backend: migrasi meeting_url + CRUD sesi + endpoint kalender', () => {
  assert.match(read('db/migrations/058_bimbel_session_meeting_url.sql'), /meeting_url/);
  const routes = read('backend-agent/src/bimbelRoutes.js');
  assert.match(routes, /optionalMeetingUrl/);
  assert.match(routes, /meeting_url=\$11/);
  const parent = read('backend-agent/src/parentRoutes.js');
  assert.match(parent, /calendar-link/);
  assert.match(parent, /calendar\.ics/);
  assert.match(parent, /s\.meeting_url/);
  assert.match(parent, /timingSafeEqual/);
});

test('Q6AS-02 frontend: field meeting BO + tautan kalender portal', () => {
  const sessions = read('frontend-agent/src/pages/BimbelSessionManagement.jsx');
  assert.match(sessions, /Tautan meeting/);
  assert.match(sessions, /meeting_url/);
  const portalJs = read('parent-agent/app.js');
  assert.match(portalJs, /calendar-link/);
  assert.match(portalJs, /meeting_url/);
  assert.match(portalJs, /Tambahkan ke Kalender/);
  const portalHtml = read('parent-agent/index.html');
  assert.match(portalHtml, /app\.js\?v=\d+/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const meetingUrl = `https://meet.example.com/qa6as-${suffix}`;
const cleanup = { participantId: null, sessionId: null, programId: null, tutorId: null, roomId: null };

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body, headers: response.headers, text: async () => response.text() };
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

test('Q6AS-03 integrasi: meeting_url tampil di jadwal portal & feed ICS bertoken', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();
  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");

  const password = crypto.randomBytes(18).toString('base64url');
  const participant = await api('/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      nama: 'QA Anak Kalender', email: `qa6as_${suffix}@qa.test`, kelas: 6, sekolah: 'SD QA',
      password, jenjang_id: jenjang.rows[0].id, wa_orang_tua: '081200000001'
    })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = Number(participant.body.data.participant.id);
  await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [cleanup.participantId]);
  const identity = (await query('SELECT username FROM siswa WHERE id = $1', [cleanup.participantId])).rows[0];
  const parentIdentity = identity?.username || `qa6as_${suffix}@qa.test`;

  const program = await query(
    `INSERT INTO program_belajar (name, kelas, jenjang_id) VALUES ($1, 6, $2) RETURNING id`,
    [`QA Program 6as ${suffix}`, jenjang.rows[0].id]
  );
  cleanup.programId = program.rows[0].id;
  const tutor = await query(
    `INSERT INTO tutors (name, fee_mode, fee_amount) VALUES ($1, 'flat_monthly', 0) RETURNING id`,
    [`QA Tutor 6as ${suffix}`]
  );
  cleanup.tutorId = tutor.rows[0].id;
  const room = await query(
    `INSERT INTO rooms (name, capacity) VALUES ($1, 10) RETURNING id`,
    [`QA Ruang 6as ${suffix}`]
  );
  cleanup.roomId = room.rows[0].id;
  const session = await query(
    `INSERT INTO bimbel_sessions (program_id, tutor_id, room_id, session_date, start_time, end_time, status, meeting_url)
     VALUES ($1, $2, $3, CURRENT_DATE + 1, '08:00', '10:00', 'scheduled', $4) RETURNING id`,
    [cleanup.programId, cleanup.tutorId, cleanup.roomId, meetingUrl]
  );
  cleanup.sessionId = session.rows[0].id;
  await query(
    `INSERT INTO bimbel_session_students (session_id, siswa_id) VALUES ($1, $2)`,
    [cleanup.sessionId, cleanup.participantId]
  );

  const parentLogin = await api('/api/v1/parent/login', {
    method: 'POST',
    body: JSON.stringify({ username: parentIdentity, password })
  });
  assert.equal(parentLogin.status, 200, JSON.stringify(parentLogin.body));
  const parentHeaders = { Cookie: cookieHeader({ headers: parentLogin.headers }) };

  const schedules = await api('/api/v1/parent/schedules', { headers: parentHeaders });
  assert.equal(schedules.status, 200, JSON.stringify(schedules.body));
  const mine = schedules.body.data.upcoming.find((row) => String(row.id) === String(cleanup.sessionId));
  assert.ok(mine, 'sesi QA harus muncul di jadwal portal');
  assert.equal(mine.meeting_url, meetingUrl);

  const link = await api('/api/v1/parent/calendar-link', { headers: parentHeaders });
  assert.equal(link.status, 200, JSON.stringify(link.body));
  const feedUrl = new URL(link.body.data.url, API_BASE);
  const icsResponse = await fetch(`${API_BASE}/api/v1/parent/calendar.ics?participant_id=${feedUrl.searchParams.get('participant_id')}&token=${feedUrl.searchParams.get('token')}`);
  assert.equal(icsResponse.status, 200);
  const ics = await icsResponse.text();
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, new RegExp(`UID:${cleanup.sessionId}@hanyadi\\.web\\.id`));
  assert.match(ics, /SUMMARY:/);
  assert.ok(ics.includes(meetingUrl), 'ICS harus memuat tautan meeting');

  const badToken = await fetch(`${API_BASE}/api/v1/parent/calendar.ics?participant_id=${cleanup.participantId}&token=salah`);
  assert.equal(badToken.status, 403);
});
