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

test('Q6AH-01 migrasi 052 aditif: kolom hasil, grading, permission, backfill esai', () => {
  const sql = read('db/migrations/052_phase6ah_result_visibility_grading.sql');
  assert.match(sql, /result_visibility/);
  assert.match(sql, /result_release_at/);
  assert.match(sql, /grading_status/);
  assert.match(sql, /tryout_grading\.manage/);
  assert.match(sql, /question_type = 'essay'/);
});

test('Q6AH-02 presentation: esai pending di semua jalur grade + endpoint hasil tergerbang', () => {
  const routes = read('presentation-service/src/routes.js');
  assert.equal((routes.match(/gradingStatus: question\.question_type === 'essay' \? 'pending' : 'auto'/g) ?? []).length, 2);
  assert.match(routes, /grade_note = NULL/);
  const resultSection = routes.slice(routes.indexOf("router.get('/api/v1/presentation/result'"));
  assert.ok(resultSection.length > 500, 'handler result harus ditemukan');
  assert.doesNotMatch(resultSection.slice(0, 600), /assertEventOpen\(session\)/);
  assert.match(resultSection, /visibility === 'admin'/);
  assert.match(resultSection, /grading_status === 'pending'/);
});

test('Q6AH-03 backend: PATCH result-visibility, API penilaian, refresh pasca-akhir', () => {
  const tryoutRoutes = read('backend-agent/src/tryoutRoutes.js');
  assert.match(tryoutRoutes, /result-visibility/);
  assert.match(tryoutRoutes, /normalizeResultSettings/);
  assert.match(tryoutRoutes, /result_release_at/);
  const grading = read('backend-agent/src/tryoutGradingRoutes.js');
  assert.match(grading, /tryout_grading\.manage/);
  assert.match(grading, /grading_status = 'manual'/);
  const authRoutes = read('backend-agent/src/authRoutes.js');
  assert.match(authRoutes, /result_visibility, 'admin'\) <> 'admin'/);
  const routes = read('backend-agent/src/routes.js');
  assert.match(routes, /tryoutGradingRouter/);
});

test('Q6AH-04 frontend: Atur Hasil, halaman Penilaian Esai, template WA, panel hasil peserta', () => {
  const management = read('frontend-agent/src/pages/TryoutManagement.jsx');
  assert.match(management, /Atur Hasil/);
  assert.match(management, /result_visibility/);
  assert.match(management, /Hasil untuk Peserta/);
  const gradingPage = read('frontend-agent/src/pages/EssayGrading.jsx');
  assert.match(gradingPage, /Penilaian Esai/);
  assert.match(gradingPage, /gradeTryoutSubmission/);
  const app = read('frontend-agent/src/App.jsx');
  assert.match(app, /Penilaian Esai/);
  assert.match(app, /tryout_grading\.manage/);
  const credential = read('frontend-agent/src/components/CredentialCopy.jsx');
  assert.match(credential, /berikut akun tryout Anda/);
  const participants = read('frontend-agent/src/pages/TryoutParticipantsPage.jsx');
  assert.match(participants, /firstSessionUrl/);
  const tryoutHtml = read('tryout-agent/index.html');
  assert.match(tryoutHtml, /id="resultPanel"/);
  assert.match(tryoutHtml, /styles\.css\?v=\d+/);
  assert.match(tryoutHtml, /app\.js\?v=\d+/);
  const tryoutJs = read('tryout-agent/app.js');
  assert.match(tryoutJs, /presentation\/result/);
  assert.doesNotMatch(tryoutJs, /Hasil hanya dapat dilihat/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = { questionIds: [], eventId: null, sessionId: null, participantId: null, email: `qa6ah_${suffix}@qa.test` };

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
      await query('DELETE FROM siswa WHERE id = $1', [cleanup.participantId]).catch(() => {});
    }
    if (cleanup.sessionId) {
      await query('DELETE FROM tryout_sessions WHERE id = $1', [cleanup.sessionId]).catch(() => {});
    }
    if (cleanup.eventId) {
      await query('DELETE FROM tryout_events WHERE id = $1', [cleanup.eventId]).catch(() => {});
    }
    if (cleanup.questionIds.length) {
      await query('DELETE FROM questions WHERE id = ANY($1::bigint[])', [cleanup.questionIds]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AH-05 integrasi: esai pending -> dinilai -> hasil peserta (butuh QA_ADMIN_PASSWORD)', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();

  const essay = await api(API_BASE, '/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem: `QA esai 6ah ${suffix}`, jenjang: 'SD', mapel: 'MTKA',
      question_type: 'essay', difficulty: 'medium', options: [],
      answer_text: 'Contoh jawaban esai yang lengkap dan tepat',
      explanation: 'Pembahasan esai QA'
    })
  });
  assert.equal(essay.status, 201, JSON.stringify(essay.body));
  cleanup.questionIds.push(essay.body.data.question.id);

  const pg = await api(API_BASE, '/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem: `QA pg 6ah ${suffix}`, jenjang: 'SD', mapel: 'MTKA',
      question_type: 'multiple_choice', difficulty: 'easy',
      options: [
        { key: 'A', content: 'Salah' }, { key: 'B', content: 'Tepat' },
        { key: 'C', content: 'Salah' }, { key: 'D', content: 'Salah' }
      ],
      correct_keys: ['B'], explanation: 'Pembahasan pg QA'
    })
  });
  assert.equal(pg.status, 201, JSON.stringify(pg.body));
  cleanup.questionIds.push(pg.body.data.question.id);

  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const mapel = await query("SELECT id FROM mapels WHERE code = 'MTKA'");
  const now = new Date();
  const event = await query(
    `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [`QA 6ah ${suffix}`, `qa6ah-${suffix}`, jenjang.rows[0].id,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString()]
  );
  cleanup.eventId = event.rows[0].id;
  const session = await query(
    `INSERT INTO tryout_sessions
       (name, slug, session_date, start_at, end_at, is_active, event_id, mapel_id, result_visibility)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, true, $5, $6, 'score_explanation')
     RETURNING id, slug`,
    [`QA Sesi ${suffix}`, `qa6ah-${suffix}-sesi`,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString(),
      cleanup.eventId, mapel.rows[0].id]
  );
  cleanup.sessionId = session.rows[0].id;
  const sessionSlug = session.rows[0].slug;
  await query(
    `INSERT INTO tryout_session_mapels (session_id, mapel_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [cleanup.sessionId, mapel.rows[0].id]
  );
  await query(
    `INSERT INTO tryout_session_questions (session_id, question_id, position)
     VALUES ($1, $2, 0), ($1, $3, 1)`,
    [cleanup.sessionId, essay.body.data.question.id, pg.body.data.question.id]
  );

  const password = crypto.randomBytes(18).toString('base64url');
  const participant = await api(API_BASE, '/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      nama: 'QA Peserta 6ah', email: cleanup.email, kelas: 6,
      sekolah: 'SD QA', password
    })
  });
  assert.equal(participant.status, 201, JSON.stringify(participant.body));
  cleanup.participantId = participant.body.data.participant.id;
  // Fase 6ak: fixture melewati gerbang ganti password pertama.
  await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [cleanup.participantId]);
  await query(
    `INSERT INTO tryout_session_participants (session_id, participant_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [cleanup.sessionId, cleanup.participantId]
  );

  const logged = await participantLogin(cleanup.email, password, sessionSlug);
  assert.equal(logged.status, 200, JSON.stringify(await logged.clone().json().catch(() => ({}))));
  const pesertaHeaders = { Cookie: cookieHeader(logged) };

  const submitted = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
    method: 'POST', headers: pesertaHeaders,
    body: JSON.stringify({
      session_id: cleanup.sessionId,
      answers: [
        { question_id: essay.body.data.question.id, answer: '', answer_text: 'Jawaban esai QA' },
        { question_id: pg.body.data.question.id, answer: 'B', answer_text: null }
      ]
    })
  });
  assert.equal(submitted.status, 200, JSON.stringify(submitted.body));

  const pendingRows = await query(
    `SELECT grading_status, is_correct FROM tryout_submissions
      WHERE participant_id = $1 AND question_id = $2`,
    [cleanup.participantId, essay.body.data.question.id]
  );
  assert.equal(pendingRows.rows[0].grading_status, 'pending');
  const submissionId = (await query(
    `SELECT id FROM tryout_submissions WHERE participant_id = $1 AND question_id = $2`,
    [cleanup.participantId, essay.body.data.question.id]
  )).rows[0].id;

  const resultBefore = await api(PRESENTATION_BASE, '/api/v1/presentation/result', { headers: pesertaHeaders });
  assert.equal(resultBefore.status, 200, JSON.stringify(resultBefore.body));
  assert.equal(resultBefore.body.data.visible, true);
  assert.equal(resultBefore.body.data.summary.pending, 1);
  assert.equal(resultBefore.body.data.summary.graded, 1);
  assert.equal(resultBefore.body.data.summary.percent, 100);

  const list = await api(API_BASE, `/api/v1/tryout-gradings?pending=1&session_id=${cleanup.sessionId}`, { headers: admin });
  assert.equal(list.status, 200, JSON.stringify(list.body));
  assert.ok(list.body.data.gradings.some((row) => String(row.submission_id) === String(submissionId)));

  const graded = await api(API_BASE, `/api/v1/tryout-gradings/${submissionId}`, {
    method: 'PUT', headers: admin,
    body: JSON.stringify({ is_correct: true, grade_note: 'Bagus, lengkap.' })
  });
  assert.equal(graded.status, 200, JSON.stringify(graded.body));
  assert.equal(graded.body.data.grading.grading_status, 'manual');

  const resultAfter = await api(PRESENTATION_BASE, '/api/v1/presentation/result', { headers: pesertaHeaders });
  assert.equal(resultAfter.body.data.summary.pending, 0);
  assert.equal(resultAfter.body.data.summary.graded, 2);
  assert.equal(resultAfter.body.data.summary.percent, 100);
  const essayResult = resultAfter.body.data.questions.find(
    (row) => String(row.question_id) === String(essay.body.data.question.id)
  );
  assert.equal(essayResult.grade_note, 'Bagus, lengkap.');

  const patched = await api(API_BASE, `/api/v1/tryouts/${cleanup.eventId}/result-visibility`, {
    method: 'PATCH', headers: admin,
    body: JSON.stringify({ result_visibility: 'admin', result_release_at: null })
  });
  assert.equal(patched.status, 200, JSON.stringify(patched.body));
  const resultHidden = await api(PRESENTATION_BASE, '/api/v1/presentation/result', { headers: pesertaHeaders });
  assert.equal(resultHidden.body.data.visible, false);
});
