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

test('Q6AJ-01 backend topik: migrasi, validasi, insert/select, update CASE, impor opsional, template', () => {
  assert.match(read('db/migrations/054_question_topic.sql'), /ADD COLUMN IF NOT EXISTS topic/);
  const validate = read('backend-agent/src/validate.js');
  assert.match(validate, /normalizeTopic/);
  assert.match(validate, /topic: normalizeTopic\(body\.topic \?\? body\.topik\)/);
  assert.match(validate, /result\.topic = normalizeTopic/);
  const questions = read('backend-agent/src/questions.js');
  assert.match(questions, /status, topic, stimulus\)/);
  assert.match(questions, /q\.topic/);
  const routes = read('backend-agent/src/routes.js');
  assert.match(routes, /topic = CASE WHEN \$9::boolean THEN \$10 ELSE topic END/);
  const importer = read('backend-agent/src/importer.js');
  assert.match(importer, /row\.topik \?\? row\.topic/);
  const csv = read('frontend-agent/public/templates/template-soal.csv');
  assert.match(csv.split('\n')[0], /,topik,stimulus$/);
});

test('Q6AJ-02 endpoint analitik: agregat dinilai, daya beda, detail pengecoh', () => {
  const routes = read('backend-agent/src/tryoutReportRoutes.js');
  assert.match(routes, /\/reports\/question-analysis'/);
  assert.match(routes, /\/reports\/question-analysis\/:id'/);
  assert.match(routes, /grading_status <> 'pending'/);
  assert.match(routes, /computeDiscriminations/);
  assert.match(routes, /chosen_pct/);
  assert.match(routes, /usage_sheets/);
});

test('Q6AJ-03 frontend: input topik form manual/edit, halaman Analisis Soal, nav', () => {
  const input = read('frontend-agent/src/pages/QuestionInput.jsx');
  assert.match(input, /Topik \(opsional\)/);
  assert.match(input, /topic: form\.topic\.trim\(\) \|\| null/);
  const dashboard = read('frontend-agent/src/pages/Dashboard.jsx');
  assert.match(dashboard, /Topik \(opsional\)/);
  assert.match(dashboard, /question\.topic/);
  const page = read('frontend-agent/src/pages/QuestionAnalysis.jsx');
  assert.match(page, /Analisis Soal/);
  assert.match(page, /getQuestionAnalysisDetail/);
  assert.match(page, /Daya beda/);
  const app = read('frontend-agent/src/App.jsx');
  assert.match(app, /Analisis Soal/);
  assert.match(app, /\/reports\/question-analysis/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = {
  questionId: null, eventId: null, sessionId: null,
  participantIds: []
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
    for (const participantId of cleanup.participantIds) {
      await query('DELETE FROM tryout_submissions WHERE participant_id = $1', [participantId]).catch(() => {});
      await query('DELETE FROM tryout_session_participants WHERE participant_id = $1', [participantId]).catch(() => {});
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [participantId]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = $1', [participantId]).catch(() => {});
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

test('Q6AJ-04 integrasi: topik tersimpan, analitik & pengecoh benar (butuh QA_ADMIN_PASSWORD)', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();
  const topic = `QA Topik 6aj ${suffix}`;

  const created = await api(API_BASE, '/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem: `QA analitik 6aj ${suffix}`, jenjang: 'SD', mapel: 'MTKA',
      question_type: 'multiple_choice', difficulty: 'easy', topic,
      options: [
        { key: 'A', content: 'Salah' }, { key: 'B', content: 'Tepat' },
        { key: 'C', content: 'Salah' }, { key: 'D', content: 'Salah' }
      ],
      correct_keys: ['B'], explanation: 'Pembahasan QA analitik'
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  cleanup.questionId = created.body.data.question.id;
  assert.equal(created.body.data.question.topic, topic);

  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const mapel = await query("SELECT id FROM mapels WHERE code = 'MTKA'");
  const now = new Date();
  const event = await query(
    `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [`QA Analitik ${suffix}`, `qa6aj-${suffix}`, jenjang.rows[0].id,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString()]
  );
  cleanup.eventId = event.rows[0].id;
  const session = await query(
    `INSERT INTO tryout_sessions
       (name, slug, session_date, start_at, end_at, is_active, event_id, mapel_id)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, true, $5, $6)
     RETURNING id, slug`,
    [`QA Sesi Analitik ${suffix}`, `qa6aj-${suffix}-sesi`,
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
    `INSERT INTO tryout_session_questions (session_id, question_id, position)
     VALUES ($1, $2, 0)`,
    [cleanup.sessionId, cleanup.questionId]
  );

  const answers = ['B', 'A'];
  for (let index = 0; index < answers.length; index += 1) {
    const password = crypto.randomBytes(18).toString('base64url');
    const email = `qa6aj_${suffix}_${index}@qa.test`;
    const participant = await api(API_BASE, '/api/v1/participants', {
      method: 'POST', headers: admin,
      body: JSON.stringify({
        nama: `QA Peserta Analitik ${index}`, email, kelas: 6, sekolah: 'SD QA', password
      })
    });
    assert.equal(participant.status, 201, JSON.stringify(participant.body));
    const participantId = participant.body.data.participant.id;
    cleanup.participantIds.push(participantId);
    // Fase 6ak: fixture melewati gerbang ganti password pertama.
    await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [participantId]);
    await query(
      `INSERT INTO tryout_session_participants (session_id, participant_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [cleanup.sessionId, participantId]
    );
    const logged = await participantLogin(email, password, session.rows[0].slug);
    assert.equal(logged.status, 200, JSON.stringify(await logged.clone().json().catch(() => ({}))));
    const submitted = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
      method: 'POST', headers: { Cookie: cookieHeader(logged) },
      body: JSON.stringify({
        session_id: cleanup.sessionId,
        answers: [{ question_id: cleanup.questionId, answer: answers[index], answer_text: null }]
      })
    });
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
  }

  const list = await api(API_BASE, `/api/v1/reports/question-analysis?topic=${encodeURIComponent(topic)}`, { headers: admin });
  assert.equal(list.status, 200, JSON.stringify(list.body));
  const mine = list.body.data.questions.find((row) => String(row.id) === String(cleanup.questionId));
  assert.ok(mine, 'soal QA harus muncul pada filter topik');
  assert.equal(mine.topic, topic);
  assert.equal(mine.attempts, 2);
  assert.equal(mine.correct, 1);
  assert.equal(mine.accuracy_pct, 50);
  assert.equal(mine.discrimination, 100);

  const detail = await api(API_BASE, `/api/v1/reports/question-analysis/${cleanup.questionId}`, { headers: admin });
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.equal(detail.body.data.stats.attempts, 2);
  const optionA = detail.body.data.options.find((option) => option.option_key === 'A');
  const optionB = detail.body.data.options.find((option) => option.option_key === 'B');
  assert.equal(optionA.chosen_count, 1);
  assert.equal(optionB.chosen_count, 1);
  assert.equal(optionB.is_correct, true);
});
