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

test('Q6AL-01 service remedial + endpoint BO/peserta', () => {
  const service = read('backend-agent/src/remedial.js');
  assert.match(service, /loadWeakTopics/);
  assert.match(service, /recommendRemedialQuestions/);
  assert.match(service, /createRemedialForParticipant/);
  assert.match(service, /score_explanation/);
  const reports = read('backend-agent/src/tryoutReportRoutes.js');
  assert.match(reports, /student-progress\/remedial/);
  assert.match(reports, /student-progress\/remedial\/assign/);
  const account = read('backend-agent/src/participantAccountRoutes.js');
  assert.match(account, /participantAccountRouter\.post\('\/remedial'/);
});

test('Q6AL-02 frontend: kartu remedial progres + tombol portal', () => {
  const progress = read('frontend-agent/src/pages/StudentProgressReport.jsx');
  assert.match(progress, /Remedial Adaptif/);
  assert.match(progress, /Buat Paket Remedial/);
  assert.match(progress, /assignRemedial/);
  const portalHtml = read('parent-agent/index.html');
  assert.match(portalHtml, /id="remedialBody"/);
  assert.match(portalHtml, /app\.js\?v=\d+/);
  const portalJs = read('parent-agent/app.js');
  assert.match(portalJs, /participant-account\/remedial/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const topic = `QA Remedial 6al ${suffix}`;
const cleanup = {
  questionIds: [], eventIds: [], sessionIds: [], participantIds: []
};

async function api(base, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

async function createQuestion(admin, stem, topicValue) {
  const created = await api(API_BASE, '/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem, jenjang: 'SD', mapel: 'MTKA', topic: topicValue,
      question_type: 'multiple_choice', difficulty: 'medium',
      options: [
        { key: 'A', content: 'Salah' }, { key: 'B', content: 'Tepat' },
        { key: 'C', content: 'Salah' }, { key: 'D', content: 'Salah' }
      ],
      correct_keys: ['B'], explanation: 'Pembahasan QA remedial'
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  cleanup.questionIds.push(created.body.data.question.id);
  return created.body.data.question.id;
}

after(async () => {
  try {
    for (const participantId of cleanup.participantIds) {
      await query('DELETE FROM tryout_submissions WHERE participant_id = $1', [participantId]).catch(() => {});
      await query('DELETE FROM tryout_session_participants WHERE participant_id = $1', [participantId]).catch(() => {});
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [participantId]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = $1', [participantId]).catch(() => {});
    }
    for (const sessionId of cleanup.sessionIds) {
      await query('DELETE FROM tryout_sessions WHERE id = $1', [sessionId]).catch(() => {});
    }
    for (const eventId of cleanup.eventIds) {
      await query('DELETE FROM tryout_events WHERE id = $1', [eventId]).catch(() => {});
    }
    if (cleanup.questionIds.length) {
      await query('DELETE FROM questions WHERE id = ANY($1::bigint[])', [cleanup.questionIds]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AL-03 integrasi: topik lemah -> rekomendasi -> paket remedial bisa dikerjakan', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();

  const q1 = await createQuestion(admin, `QA remedial soal 1 ${suffix}`, topic);
  const q2 = await createQuestion(admin, `QA remedial soal 2 ${suffix}`, topic);
  const q3 = await createQuestion(admin, `QA remedial soal 3 ${suffix}`, topic);
  const qOther = await createQuestion(admin, `QA remedial lain ${suffix}`, `Topik lain ${suffix}`);

  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const mapel = await query("SELECT id FROM mapels WHERE code = 'MTKA'");
  const now = new Date();
  const event = await query(
    `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [`QA Remedial Event ${suffix}`, `qa6al-${suffix}`, jenjang.rows[0].id,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString()]
  );
  cleanup.eventIds.push(event.rows[0].id);
  const session = await query(
    `INSERT INTO tryout_sessions
       (name, slug, session_date, start_at, end_at, is_active, event_id, mapel_id, result_visibility)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, true, $5, $6, 'score_explanation')
     RETURNING id, slug`,
    [`QA Sesi Remedial ${suffix}`, `qa6al-${suffix}-sesi`,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString(),
      cleanup.eventIds[0], mapel.rows[0].id]
  );
  cleanup.sessionIds.push(session.rows[0].id);
  await query(
    `INSERT INTO tryout_session_mapels (session_id, mapel_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [cleanup.sessionIds[0], mapel.rows[0].id]
  );
  await query(
    `INSERT INTO tryout_session_questions (session_id, question_id, position)
     VALUES ($1, $2, 0), ($1, $3, 1), ($1, $4, 2)`,
    [cleanup.sessionIds[0], q1, q2, qOther]
  );

  async function makeParticipant(label) {
    const password = crypto.randomBytes(18).toString('base64url');
    const email = `qa6al_${suffix}_${label}@qa.test`;
    const created = await api(API_BASE, '/api/v1/participants', {
      method: 'POST', headers: admin,
      body: JSON.stringify({ nama: `QA ${label} 6al`, email, kelas: 6, sekolah: 'SD QA', password })
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const participantId = created.body.data.participant.id;
    cleanup.participantIds.push(participantId);
    await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [participantId]);
    await query(
      `INSERT INTO tryout_session_participants (session_id, participant_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [cleanup.sessionIds[0], participantId]
    );
    const logged = await participantLogin(email, password, session.rows[0].slug);
    assert.equal(logged.status, 200);
    return { participantId, email, password, cookie: cookieHeader(logged) };
  }

  const first = await makeParticipant('Utama');
  const submitted = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
    method: 'POST', headers: { Cookie: first.cookie },
    body: JSON.stringify({
      session_id: cleanup.sessionIds[0],
      answers: [
        { question_id: q1, answer: 'A', answer_text: null },
        { question_id: q2, answer: 'B', answer_text: null },
        { question_id: qOther, answer: 'B', answer_text: null }
      ]
    })
  });
  assert.equal(submitted.status, 200, JSON.stringify(submitted.body));

  const recommendation = await api(
    API_BASE,
    `/api/v1/reports/student-progress/remedial?participant_id=${first.participantId}`,
    { headers: admin }
  );
  assert.equal(recommendation.status, 200, JSON.stringify(recommendation.body));
  assert.ok(recommendation.body.data.weak_topics.some((row) => row.topic === topic));
  const recommendedIds = recommendation.body.data.questions.map((row) => String(row.id));
  assert.deepEqual(recommendedIds, [String(q3)]);

  const assigned = await api(API_BASE, '/api/v1/reports/student-progress/remedial/assign', {
    method: 'POST', headers: admin,
    body: JSON.stringify({ participant_id: first.participantId })
  });
  assert.equal(assigned.status, 201, JSON.stringify(assigned.body));
  cleanup.eventIds.push(assigned.body.data.event_id);
  for (const remedialSession of assigned.body.data.sessions) {
    cleanup.sessionIds.push(remedialSession.session_id);
  }
  assert.equal(assigned.body.data.question_count, 1);
  const remedialSession = assigned.body.data.sessions[0];
  assert.ok(remedialSession.url.includes(remedialSession.slug));

  const remedialLogin = await participantLogin(first.email, first.password, remedialSession.slug);
  assert.equal(remedialLogin.status, 200, JSON.stringify(await remedialLogin.clone().json().catch(() => ({}))));
  const remedialSubmit = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
    method: 'POST', headers: { Cookie: cookieHeader(remedialLogin) },
    body: JSON.stringify({
      session_id: remedialSession.session_id,
      answers: [{ question_id: q3, answer: 'B', answer_text: null }]
    })
  });
  assert.equal(remedialSubmit.status, 200, JSON.stringify(remedialSubmit.body));

  const second = await makeParticipant('Kosong');
  const emptyRecommendation = await api(
    API_BASE,
    `/api/v1/reports/student-progress/remedial?participant_id=${second.participantId}`,
    { headers: admin }
  );
  assert.equal(emptyRecommendation.status, 200);
  assert.deepEqual(emptyRecommendation.body.data.weak_topics, []);
  assert.deepEqual(emptyRecommendation.body.data.questions, []);
});
