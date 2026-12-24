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

test('Q6AP-01 backend stimulus: migrasi, validasi, insert/select/update, impor, PDF', () => {
  assert.match(read('db/migrations/057_question_stimulus.sql'), /ADD COLUMN IF NOT EXISTS stimulus/);
  const validate = read('backend-agent/src/validate.js');
  assert.match(validate, /normalizeStimulus/);
  assert.match(validate, /stimulus: normalizeStimulus\(body\.stimulus\)/);
  const questions = read('backend-agent/src/questions.js');
  assert.match(questions, /q\.stimulus/);
  assert.match(questions, /topic, stimulus\)/);
  const routes = read('backend-agent/src/routes.js');
  assert.match(routes, /stimulus = CASE WHEN \$11::boolean THEN \$12 ELSE stimulus END/);
  const importer = read('backend-agent/src/importer.js');
  assert.match(importer, /row\.stimulus/);
  const csv = read('frontend-agent/public/templates/template-soal.csv');
  assert.match(csv.split('\n')[0], /,stimulus$/);
  const pdf = read('backend-agent/src/tryoutExport.js');
  assert.match(pdf, /Stimulus:/);
  assert.match(pdf, /q\.stimulus/);
});

test('Q6AP-02 presentation + klien: stimulus di payload, pengerjaan, dan hasil', () => {
  const presentation = read('presentation-service/src/routes.js');
  assert.match(presentation, /q\.stimulus/);
  assert.equal((presentation.match(/stimulus: question\.stimulus/g) ?? []).length, 3);
  assert.match(presentation, /stimulus: row\.stimulus/);
  const tryoutJs = read('tryout-agent/app.js');
  assert.match(tryoutJs, /stimulus-box/);
  assert.match(tryoutJs, /detail\.stimulus/);
  assert.match(tryoutJs, /question\.stimulus/);
  const html = read('tryout-agent/index.html');
  assert.match(html, /app\.js\?v=\d+/);
  assert.match(html, /styles\.css\?v=\d+/);
  const input = read('frontend-agent/src/pages/QuestionInput.jsx');
  assert.match(input, /Stimulus \(opsional/);
  const dashboard = read('frontend-agent/src/pages/Dashboard.jsx');
  assert.match(dashboard, /Stimulus \(opsional/);
  assert.match(dashboard, /detail\.stimulus/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const stimulusText = `Stimulus QA 6ap ${suffix}: bacaan bersama untuk dua soal.`;
const cleanup = {
  questionId: null, eventId: null, sessionId: null, participantId: null,
  email: `qa6ap_${suffix}@qa.test`
};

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

test('Q6AP-03 integrasi: stimulus tembus API -> presentation -> hasil (butuh QA_ADMIN_PASSWORD)', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();

  const created = await api(API_BASE, '/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem: `QA stimulus soal ${suffix}`, jenjang: 'SD', mapel: 'MTKA',
      stimulus: stimulusText, question_type: 'multiple_choice', difficulty: 'easy',
      options: [
        { key: 'A', content: 'Salah' }, { key: 'B', content: 'Tepat' },
        { key: 'C', content: 'Salah' }, { key: 'D', content: 'Salah' }
      ],
      correct_keys: ['B'], explanation: 'Pembahasan QA stimulus'
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  cleanup.questionId = created.body.data.question.id;
  assert.equal(created.body.data.question.stimulus, stimulusText);

  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const mapel = await query("SELECT id FROM mapels WHERE code = 'MTKA'");
  const now = new Date();
  const event = await query(
    `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [`QA Stimulus ${suffix}`, `qa6ap-${suffix}`, jenjang.rows[0].id,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString()]
  );
  cleanup.eventId = event.rows[0].id;
  const session = await query(
    `INSERT INTO tryout_sessions
       (name, slug, session_date, start_at, end_at, is_active, event_id, mapel_id, result_visibility)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, true, $5, $6, 'score_explanation')
     RETURNING id, slug`,
    [`QA Sesi Stimulus ${suffix}`, `qa6ap-${suffix}-sesi`,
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
    `INSERT INTO tryout_session_questions (session_id, question_id, position) VALUES ($1, $2, 0)`,
    [cleanup.sessionId, cleanup.questionId]
  );

  const password = crypto.randomBytes(18).toString('base64url');
  const participant = await api(API_BASE, '/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      nama: 'QA Peserta Stimulus', email: cleanup.email, kelas: 6, sekolah: 'SD QA', password
    })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = participant.body.data.participant.id;
  await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [cleanup.participantId]);
  await query(
    `INSERT INTO tryout_session_participants (session_id, participant_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [cleanup.sessionId, cleanup.participantId]
  );

  const logged = await participantLogin(cleanup.email, password, session.rows[0].slug);
  assert.equal(logged.status, 200, JSON.stringify(await logged.clone().json().catch(() => ({}))));
  const headers = { Cookie: cookieHeader(logged) };

  const detail = await api(PRESENTATION_BASE, `/api/v1/presentation/questions/${cleanup.questionId}?session_id=${cleanup.sessionId}`, { headers });
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.equal(detail.body.data.stimulus, stimulusText);

  const submitted = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
    method: 'POST', headers,
    body: JSON.stringify({
      session_id: cleanup.sessionId,
      answers: [{ question_id: cleanup.questionId, answer: 'B', answer_text: null }]
    })
  });
  assert.equal(submitted.status, 200, JSON.stringify(submitted.body));

  const result = await api(PRESENTATION_BASE, `/api/v1/presentation/result?session_id=${cleanup.sessionId}`, { headers });
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(result.body.data.visible, true);
  assert.equal(result.body.data.questions[0].stimulus, stimulusText);
});
