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

test('Q6AK-01 migrasi 055 + generator acak menggantikan turunan WA di semua jalur', () => {
  const migration = read('db/migrations/055_must_change_password.sql');
  assert.match(migration, /must_change_password/);
  assert.match(migration, /CREATE OR REPLACE VIEW public\.tryout_participants/);
  const identity = read('backend-agent/src/identity.js');
  assert.match(identity, /generateRandomParticipantSecret/);
  assert.match(identity, /generateRandomPin/);
  const participants = read('backend-agent/src/participantRoutes.js');
  assert.match(participants, /generateRandomPin\(\)/);
  assert.match(participants, /generateRandomParticipantSecret\(\)/);
  assert.doesNotMatch(participants, /defaultParticipantPassword\(/);
  assert.doesNotMatch(participants, /credentialFromWa\(waOrangTua\)/);
  assert.match(participants, /must_change_password = true/);
  const registration = read('backend-agent/src/publicRegistrationRoutes.js');
  assert.match(registration, /generateRandomPin\(\)/);
  assert.doesNotMatch(registration, /hashPassword\(wa\.digits\)/);
  const confirm = read('backend-agent/src/tryoutRoutes.js');
  assert.match(confirm, /must_change_password\)\s*\n\s*VALUES.*true\)/s);
});

test('Q6AK-02 endpoint ganti password + gerbang presentation/portal + anti-bot', () => {
  const account = read('backend-agent/src/participantAccountRoutes.js');
  assert.match(account, /change-password/);
  assert.match(account, /minimal 8 karakter/);
  assert.match(account, /password_plain = NULL/);
  assert.match(account, /pin_plain = NULL/);
  const presentation = read('presentation-service/src/routes.js');
  assert.match(presentation, /PASSWORD_CHANGE_REQUIRED/);
  assert.match(presentation, /assertPasswordChanged/);
  const parent = read('backend-agent/src/parentRoutes.js');
  assert.match(parent, /PASSWORD_CHANGE_REQUIRED/);
  const registration = read('backend-agent/src/publicRegistrationRoutes.js');
  assert.match(registration, /req\.body\?\.website/);
  assert.match(registration, /form_started_at/);
  assert.match(registration, /verifyTurnstile/);
  const turnstile = read('backend-agent/src/turnstile.js');
  assert.match(turnstile, /siteverify/);
});

test('Q6AK-03 klien: gerbang ganti password tryout/portal + versi aset', () => {
  const tryoutHtml = read('tryout-agent/index.html');
  assert.match(tryoutHtml, /id="passwordGate"/);
  assert.match(tryoutHtml, /styles\.css\?v=\d+/);
  assert.match(tryoutHtml, /app\.js\?v=\d+/);
  assert.match(tryoutHtml, /id="turnstileLogin"/);
  assert.match(tryoutHtml, /id="regWebsite"/);
  const tryoutJs = read('tryout-agent/app.js');
  assert.match(tryoutJs, /must_change_password/);
  assert.match(tryoutJs, /participant-account\/change-password/);
  const portalHtml = read('parent-agent/index.html');
  assert.match(portalHtml, /id="passwordGate"/);
  assert.match(portalHtml, /app\.js\?v=\d+/);
  const portalJs = read('parent-agent/app.js');
  assert.match(portalJs, /PASSWORD_CHANGE_REQUIRED/);
  assert.match(portalJs, /participant-account\/change-password/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const cleanup = {
  questionId: null, eventId: null, sessionId: null, participantId: null,
  email: `qa6ak_${suffix}@qa.test`, wa: '081234567890'
};

async function api(base, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body, headers: response.headers };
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

test('Q6AK-04 integrasi: rahasia acak, gerbang login pertama, ganti password, honeypot', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();
  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const mapel = await query("SELECT id FROM mapels WHERE code = 'MTKA'");

  const created = await api(API_BASE, '/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      nama: 'QA Peserta 6ak', email: cleanup.email, kelas: 6, sekolah: 'SD QA',
      wa_orang_tua: cleanup.wa, jenjang_id: jenjang.rows[0].id
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  cleanup.participantId = created.body.data.participant.id;
  const account = (await query(
    'SELECT username, password_plain, must_change_password FROM siswa WHERE id = $1',
    [cleanup.participantId]
  )).rows[0];
  assert.ok(account.password_plain, 'password awal harus tersimpan untuk dibagikan admin');
  assert.notEqual(account.password_plain, cleanup.wa);
  assert.equal(account.must_change_password, true);
  const initialPassword = account.password_plain;
  const parentIdentity = account.username || cleanup.email;

  const question = await api(API_BASE, '/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem: `QA 6ak ${suffix}`, jenjang: 'SD', mapel: 'MTKA',
      question_type: 'multiple_choice', difficulty: 'easy',
      options: [
        { key: 'A', content: 'Salah' }, { key: 'B', content: 'Tepat' },
        { key: 'C', content: 'Salah' }, { key: 'D', content: 'Salah' }
      ],
      correct_keys: ['B'], explanation: 'Pembahasan QA 6ak'
    })
  });
  assert.equal(question.status, 201, JSON.stringify(question.body));
  cleanup.questionId = question.body.data.question.id;

  const now = new Date();
  const event = await query(
    `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [`QA 6ak ${suffix}`, `qa6ak-${suffix}`, jenjang.rows[0].id,
      new Date(now.getTime() - 3600e3).toISOString(), new Date(now.getTime() + 7200e3).toISOString()]
  );
  cleanup.eventId = event.rows[0].id;
  const session = await query(
    `INSERT INTO tryout_sessions
       (name, slug, session_date, start_at, end_at, is_active, event_id, mapel_id, result_visibility)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, true, $5, $6, 'score')
     RETURNING id, slug`,
    [`QA Sesi 6ak ${suffix}`, `qa6ak-${suffix}-sesi`,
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
  await query(
    `INSERT INTO tryout_session_participants (session_id, participant_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [cleanup.sessionId, cleanup.participantId]
  );

  // Honeypot pada pendaftaran publik: ditolak tanpa membuat registrasi.
  const honeypotName = `QA Honeypot ${suffix}`;
  const honeypot = await api(API_BASE, `/api/v1/public/tryout-registration/qa6ak-${suffix}`, {
    method: 'POST',
    body: JSON.stringify({
      nama: honeypotName, sekolah: 'SD QA', wa_orang_tua: '081200000000',
      website: 'http://spam.invalid', form_started_at: String(Date.now() - 10000)
    })
  });
  assert.equal(honeypot.status, 400, JSON.stringify(honeypot.body));
  const honeypotRows = await query(
    'SELECT count(*)::int AS total FROM tryout_registrations WHERE nama = $1', [honeypotName]
  );
  assert.equal(honeypotRows.rows[0].total, 0);

  // Login tryout pertama: flag tampil, submit ditolak gerbang password.
  const tryoutLogin = await participantLogin(cleanup.email, initialPassword, session.rows[0].slug);
  assert.equal(tryoutLogin.status, 200, JSON.stringify(await tryoutLogin.clone().json().catch(() => ({}))));
  const tryoutCookie = cookieHeader(tryoutLogin);
  const me = await api(API_BASE, '/api/v1/auth/me', { headers: { Cookie: tryoutCookie } });
  assert.equal(me.body.data.user.must_change_password, true);
  const blockedSubmit = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
    method: 'POST', headers: { Cookie: tryoutCookie },
    body: JSON.stringify({
      session_id: cleanup.sessionId,
      answers: [{ question_id: cleanup.questionId, answer: 'B', answer_text: null }]
    })
  });
  assert.equal(blockedSubmit.status, 403, JSON.stringify(blockedSubmit.body));
  assert.equal(blockedSubmit.body.error.code, 'PASSWORD_CHANGE_REQUIRED');

  // Login portal pertama: data portal tertutup gerbang yang sama.
  const parentLogin = await api(API_BASE, '/api/v1/parent/login', {
    method: 'POST',
    body: JSON.stringify({ username: parentIdentity, password: initialPassword })
  });
  assert.equal(parentLogin.status, 200, JSON.stringify(parentLogin.body));
  assert.equal(parentLogin.body.data.user.must_change_password, true);
  const parentHeaders = { Cookie: cookieHeader({ headers: parentLogin.headers }) };
  const blockedMe = await api(API_BASE, '/api/v1/parent/me', { headers: parentHeaders });
  assert.equal(blockedMe.status, 403, JSON.stringify(blockedMe.body));
  assert.equal(blockedMe.body.error.code, 'PASSWORD_CHANGE_REQUIRED');

  // Password lama salah ditolak; yang benar mengganti dan menghapus plain.
  const wrongChange = await api(API_BASE, '/api/v1/participant-account/change-password', {
    method: 'POST', headers: parentHeaders,
    body: JSON.stringify({
      current_password: 'bukan-password-ini', new_password: 'PasswordBaru6ak!',
      confirm_password: 'PasswordBaru6ak!'
    })
  });
  assert.equal(wrongChange.status, 401, JSON.stringify(wrongChange.body));

  const changed = await api(API_BASE, '/api/v1/participant-account/change-password', {
    method: 'POST', headers: parentHeaders,
    body: JSON.stringify({
      current_password: initialPassword, new_password: 'PasswordBaru6ak!',
      confirm_password: 'PasswordBaru6ak!'
    })
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  const afterChange = (await query(
    'SELECT password_plain, must_change_password FROM siswa WHERE id = $1',
    [cleanup.participantId]
  )).rows[0];
  assert.equal(afterChange.password_plain, null);
  assert.equal(afterChange.must_change_password, false);

  // Portal terbuka; submit tryout dengan password baru berhasil.
  const portalMe = await api(API_BASE, '/api/v1/parent/me', { headers: parentHeaders });
  assert.equal(portalMe.status, 200, JSON.stringify(portalMe.body));
  const freshLogin = await participantLogin(cleanup.email, 'PasswordBaru6ak!', session.rows[0].slug);
  assert.equal(freshLogin.status, 200);
  const submitted = await api(PRESENTATION_BASE, '/api/v1/presentation/attempts/submit-all', {
    method: 'POST', headers: { Cookie: cookieHeader(freshLogin) },
    body: JSON.stringify({
      session_id: cleanup.sessionId,
      answers: [{ question_id: cleanup.questionId, answer: 'B', answer_text: null }]
    })
  });
  assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
});
