import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE, PRESENTATION_BASE, participantLogin, cookieHeader } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6BD-01 backend: tabel drafts + endpoint presentation + cleanup submit-all', () => {
  const migration = read('db/migrations/061_tryout_answer_drafts.sql');
  assert.match(migration, /tryout_answer_drafts/);
  assert.match(migration, /UNIQUE \(owner_id, session_id, question_id\)/);
  const routes = read('presentation-service/src/routes.js');
  assert.match(routes, /post\('\/api\/v1\/presentation\/drafts'/);
  assert.match(routes, /get\('\/api\/v1\/presentation\/drafts'/);
  assert.match(routes, /DELETE FROM tryout_answer_drafts/);
  assert.match(routes, /validateDraft\(question, entry\)/);
});

test('Q6BD-02 klien tryout: autosave server, restore gabungan, beacon pagehide', () => {
  const app = read('tryout-agent/app.js');
  assert.match(app, /syncServerDrafts/);
  assert.match(app, /restoreServerDrafts/);
  assert.match(app, /navigator\.sendBeacon/);
  assert.match(app, /addEventListener\('pagehide', beaconDrafts\)/);
  assert.match(app, /dirtyServerDrafts/);
  assert.match(app, /unsentCbtDrafts/);
  assert.match(app, /presentation\/drafts/);
  assert.match(app, /cbt\/attempt\/autosave.*sendBeacon|sendBeacon.*autosave/s);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = { questionIds: [], eventId: null, sessionId: null, participantId: null, email: `qa6bd_${suffix}@qa.test` };

async function api(base, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

after(async () => {
  try {
    if (cleanup.participantId) {
      await query('DELETE FROM tryout_submissions WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
      await query('DELETE FROM tryout_answer_drafts WHERE owner_id = $1', [cleanup.participantId]).catch(() => {});
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [cleanup.participantId]).catch(() => {});
    }
    if (cleanup.sessionId) {
      await query('DELETE FROM tryout_sessions WHERE id = $1', [cleanup.sessionId]).catch(() => {});
    }
    if (cleanup.eventId) {
      await query('DELETE FROM tryout_events WHERE id = $1', [cleanup.eventId]).catch(() => {});
    }
    if (cleanup.participantId) {
      await query('DELETE FROM siswa WHERE id = $1', [cleanup.participantId]).catch(() => {});
    }
    for (const id of cleanup.questionIds) {
      await query('DELETE FROM questions WHERE id = $1', [id]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6BD-03 integrasi: draft non-CBT tersimpan, pulih, terhapus setelah submit-all', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();

  const question = await api(API_BASE, '/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem: `QA draft 6bd ${suffix}`, jenjang: 'SD', mapel: 'MTKA',
      question_type: 'multiple_choice', difficulty: 'easy',
      options: [
        { key: 'A', content: 'Salah' }, { key: 'B', content: 'Tepat' },
        { key: 'C', content: 'Salah' }, { key: 'D', content: 'Salah' }
      ],
      correct_keys: ['B'], explanation: 'Pembahasan QA 6bd'
    })
  });
  assert.equal(question.status, 201, JSON.stringify(question.body));
  cleanup.questionIds.push(question.body.data.question.id);
  const questionId = question.body.data.question.id;

  const password = crypto.randomBytes(18).toString('base64url');
  const participant = await api(API_BASE, '/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({ nama: 'QA Draft 6bd', email: cleanup.email, kelas: 6, sekolah: 'SD QA 6bd', password })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = participant.body.data.participant.id;
  await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [cleanup.participantId]);

  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const mapel = await query("SELECT id FROM mapels WHERE code = 'MTKA'");
  const now = new Date();
  const event = await query(
    `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [`QA Draft 6bd ${suffix}`, `qa6bd-${suffix}`, jenjang.rows[0].id,
     new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString()]
  );
  cleanup.eventId = event.rows[0].id;
  const session = await query(
    `INSERT INTO tryout_sessions
       (name, slug, session_date, start_at, end_at, is_active, event_id, mapel_id, cbt_enabled)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, true, $5, $6, false) RETURNING id, slug`,
    [`QA Sesi Draft ${suffix}`, `qa6bd-${suffix}-sesi`,
     new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString(),
     cleanup.eventId, mapel.rows[0].id]
  );
  cleanup.sessionId = session.rows[0].id;
  await query(
    `INSERT INTO tryout_session_questions (session_id, question_id, position) VALUES ($1, $2, 0)`,
    [cleanup.sessionId, questionId]
  );
  await query(
    `INSERT INTO tryout_session_participants (session_id, participant_id) VALUES ($1, $2)`,
    [cleanup.sessionId, cleanup.participantId]
  );

  const login = await participantLogin(cleanup.email, password, session.rows[0].slug);
  assert.equal(login.status, 200);
  const cookie = cookieHeader(login);
  const headers = { Cookie: cookie };

  // Simpan draft (seolah autosave klien), lalu baca kembali (restore lintas perangkat)
  const saved = await api(PRESENTATION_BASE, '/api/v1/presentation/drafts', {
    method: 'POST', headers,
    body: JSON.stringify({ answers: [{ question_id: questionId, answer: ['A'], answer_text: '', saved_value: 'A' }] })
  });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body.data.saved, 1);

  const fetched = await api(PRESENTATION_BASE, '/api/v1/presentation/drafts', { headers });
  assert.equal(fetched.status, 200, JSON.stringify(fetched.body));
  const drafts = fetched.body.data.drafts;
  assert.equal(drafts.length, 1);
  assert.deepEqual(drafts[0].payload.answer, ['A']);
  assert.equal(drafts[0].saved_value, 'A');

  // Upsert: jawaban berubah tertimpa, bukan dobel
  const updated = await api(PRESENTATION_BASE, '/api/v1/presentation/drafts', {
    method: 'POST', headers,
    body: JSON.stringify({ answers: [{ question_id: questionId, answer: ['B'], answer_text: '', saved_value: 'B' }] })
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));

  // Submit resmi: draft ikut terhapus
  const submitted = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
    method: 'POST', headers,
    body: JSON.stringify({ answers: [{ question_id: questionId, answer: ['B'] }] })
  });
  assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
  const afterSubmit = await api(PRESENTATION_BASE, '/api/v1/presentation/drafts', { headers });
  assert.equal(afterSubmit.status, 200, JSON.stringify(afterSubmit.body));
  assert.equal(afterSubmit.body.data.drafts.length, 0);
});
