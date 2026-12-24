import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import crypto from 'node:crypto';
import {
  adminHeaders, API_BASE, PRESENTATION_BASE, participantLogin, cookieHeader
} from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AQ-01 BO: MathText + pratinjau + sisip cepat, paket tercatat', () => {
  const mathText = read('frontend-agent/src/components/MathText.jsx');
  assert.match(mathText, /katex\.renderToString/);
  assert.match(mathText, /throwOnError: false/);
  const input = read('frontend-agent/src/pages/QuestionInput.jsx');
  assert.match(input, /MathText/);
  assert.match(input, /insertIntoStem/);
  assert.match(input, /Pratinjau/);
  assert.match(input, /\\\\frac\{\}\{\}/);
  const dashboard = read('frontend-agent/src/pages/Dashboard.jsx');
  assert.match(dashboard, /MathText/);
  assert.match(dashboard, /insertIntoEditStem/);
  const pkg = JSON.parse(read('frontend-agent/package.json'));
  assert.ok(pkg.dependencies.katex, 'katex harus tercatat di dependencies');
  assert.ok(pkg.dependencies['lucide-react'], 'lucide-react harus tercatat di dependencies');
  assert.ok(pkg.dependencies.clsx, 'clsx harus tercatat di dependencies');
  assert.ok(pkg.dependencies['tailwind-merge'], 'tailwind-merge harus tercatat di dependencies');
});

test('Q6AQ-02 Tryout: vendor lokal + renderer text-node + build menyalin vendor', () => {
  assert.ok(existsSync(`${ROOT}/tryout-agent/vendor/katex/katex.min.js`), 'vendor katex.min.js harus ada');
  assert.ok(existsSync(`${ROOT}/tryout-agent/vendor/katex/katex.min.css`), 'vendor katex.min.css harus ada');
  assert.ok(existsSync(`${ROOT}/tryout-agent/vendor/katex/fonts/KaTeX_Main-Regular.woff2`), 'font woff2 vendor harus ada');
  const buildScript = read('tryout-agent/scripts/build-assets.mjs');
  assert.match(buildScript, /vendor/);
  const js = read('tryout-agent/app.js');
  assert.match(js, /renderMathInTextNodes/);
  assert.match(js, /window\.katex\.renderToString/);
  const html = read('tryout-agent/index.html');
  assert.match(html, /\/vendor\/katex\/katex\.min\.js/);
  assert.match(html, /app\.js\?v=\d+/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = {
  questionId: null, eventId: null, sessionId: null, participantId: null,
  email: `qa6aq_${suffix}@qa.test`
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

test('Q6AQ-03 integrasi: stem LaTeX tembus API -> presentation -> hasil apa adanya', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();
  const latexStem = `Hitung $\\frac{1}{2} + \\frac{1}{4}$ untuk soal ${suffix}`;

  const created = await api(API_BASE, '/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem: latexStem, jenjang: 'SD', mapel: 'MTKA',
      question_type: 'multiple_choice', difficulty: 'easy',
      options: [
        { key: 'A', content: '$\\frac{1}{2}$' }, { key: 'B', content: '$\\frac{3}{4}$' },
        { key: 'C', content: '$1$' }, { key: 'D', content: '$\\frac{2}{3}$' }
      ],
      correct_keys: ['B'], explanation: 'Penjelasan $\\frac{3}{4}$'
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  cleanup.questionId = created.body.data.question.id;
  assert.equal(created.body.data.question.stem, latexStem);

  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const mapel = await query("SELECT id FROM mapels WHERE code = 'MTKA'");
  const now = new Date();
  const event = await query(
    `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [`QA Math ${suffix}`, `qa6aq-${suffix}`, jenjang.rows[0].id,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString()]
  );
  cleanup.eventId = event.rows[0].id;
  const session = await query(
    `INSERT INTO tryout_sessions
       (name, slug, session_date, start_at, end_at, is_active, event_id, mapel_id, result_visibility)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, true, $5, $6, 'score_explanation')
     RETURNING id, slug`,
    [`QA Sesi Math ${suffix}`, `qa6aq-${suffix}-sesi`,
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
      nama: 'QA Peserta Math', email: cleanup.email, kelas: 6, sekolah: 'SD QA', password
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
  assert.equal(logged.status, 200);
  const headers = { Cookie: cookieHeader(logged) };
  const detail = await api(PRESENTATION_BASE, `/api/v1/presentation/questions/${cleanup.questionId}?session_id=${cleanup.sessionId}`, { headers });
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.equal(detail.body.data.stem, latexStem);
  assert.ok(detail.body.data.options.some((option) => String(option.content).includes('\\frac')));

  const submitted = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
    method: 'POST', headers,
    body: JSON.stringify({
      session_id: cleanup.sessionId,
      answers: [{ question_id: cleanup.questionId, answer: 'B', answer_text: null }]
    })
  });
  assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
  const result = await api(PRESENTATION_BASE, `/api/v1/presentation/result?session_id=${cleanup.sessionId}`, { headers });
  assert.equal(result.body.data.questions[0].stem, latexStem);
});
