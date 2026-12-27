import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AZ-01 backend: weak_topics_by_mapel + endpoint portal progress', () => {
  const reports = read('backend-agent/src/tryoutReportRoutes.js');
  assert.match(reports, /export async function loadStudentProgress/);
  assert.match(reports, /weak_topics_by_mapel/);
  assert.match(reports, /row\.pct < 60 && row\.total >= 2/);
  assert.match(reports, /TOPIK PERLU DITINGKATKAN PER MAPEL/);
  const parent = read('backend-agent/src/parentRoutes.js');
  assert.match(parent, /parentRouter\.get\('\/progress'/);
  assert.match(parent, /'terdaftar'/);
  assert.match(parent, /'tryout_saja'/);
  assert.match(parent, /loadStudentProgress/);
});

test('Q6AZ-02 frontend: catatan per mapel + panel portal', () => {
  const progress = read('frontend-agent/src/pages/StudentProgressReport.jsx');
  assert.match(progress, /weak_topics_by_mapel/);
  assert.match(progress, /topik yang perlu ditingkatkan/);
  assert.match(progress, /Topik perlu ditingkatkan per mapel/);
  const html = read('parent-agent/index.html');
  assert.match(html, /id="progressBody"/);
  assert.match(html, /Progres Belajar/);
  const js = read('parent-agent/app.js');
  assert.match(js, /renderProgress/);
  assert.match(js, /api\('\/progress'\)/);
  assert.match(js, /Siswa Terdaftar — laporan lengkap/);
  assert.match(js, /Siswa Tryout Saja — laporan tryout/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const topics = {
  weak1: `Pecahan 6az ${suffix}`,
  weak2: `Geometri 6az ${suffix}`,
  strong: `Bilangan 6az ${suffix}`,
  weakOtherMapel: `Kosakata 6az ${suffix}`
};
const cleanup = {
  questionIds: [], participantIds: [], enrollmentIds: [], programIds: []
};

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body, response };
}

function portalCookieHeader(response) {
  const values = response.headers.getSetCookie ? response.headers.getSetCookie() : [response.headers.get('set-cookie') ?? ''];
  for (const raw of values) {
    const pair = String(raw).split(';')[0];
    const cookieName = pair.split('=')[0];
    if (cookieName === 'portal_access_token' || cookieName.endsWith('_portal_access_token')) return pair;
  }
  return '';
}

async function createQuestion(admin, { topic, mapel = 'MTKA' }) {
  const created = await api('/api/v1/questions', {
    method: 'POST', headers: admin,
    body: JSON.stringify({
      stem: `QA 6az ${topic}`, jenjang: 'SD', mapel, topic,
      question_type: 'multiple_choice', difficulty: 'medium',
      options: [
        { key: 'A', content: 'Salah' }, { key: 'B', content: 'Tepat' },
        { key: 'C', content: 'Salah' }, { key: 'D', content: 'Salah' }
      ],
      correct_keys: ['B'], explanation: 'Pembahasan QA 6az'
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.data.question.id;
  cleanup.questionIds.push(id);
  return id;
}

async function createStudent(admin, label) {
  const password = crypto.randomBytes(18).toString('base64url');
  const email = `qa6az_${label}_${suffix}@qa.test`;
  const created = await api('/api/v1/participants', {
    method: 'POST', headers: admin,
    body: JSON.stringify({ nama: `QA Anak 6az ${label}`, email, kelas: 6, sekolah: 'SD QA 6az', password })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.data.participant.id;
  cleanup.participantIds.push(id);
  await query('UPDATE siswa SET must_change_password = false WHERE id = $1', [id]);
  const identity = (await query('SELECT username FROM siswa WHERE id = $1', [id])).rows[0];
  return { id, password, identity: identity?.username || email };
}

after(async () => {
  try {
    for (const id of cleanup.participantIds) {
      await query('DELETE FROM tryout_submissions WHERE participant_id = $1', [id]).catch(() => {});
      await query('DELETE FROM auth_sessions WHERE participant_id = $1', [id]).catch(() => {});
    }
    for (const id of cleanup.enrollmentIds) {
      await query('DELETE FROM bimbel_enrollments WHERE id = $1', [id]).catch(() => {});
    }
    for (const id of cleanup.participantIds) {
      await query('DELETE FROM siswa WHERE id = $1', [id]).catch(() => {});
    }
    for (const id of cleanup.questionIds) {
      await query('DELETE FROM questions WHERE id = $1', [id]).catch(() => {});
    }
    for (const id of cleanup.programIds) {
      await query('DELETE FROM program_belajar WHERE id = $1', [id]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AZ-03 integrasi: topik lemah multi-mapel + progres portal dua kind', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();

  const otherMapel = (await query("SELECT code FROM mapels WHERE code <> 'MTKA' ORDER BY id LIMIT 1")).rows[0];
  assert.ok(otherMapel?.code, 'butuh mapel kedua di DB');

  const weak1a = await createQuestion(admin, { topic: topics.weak1 });
  const weak1b = await createQuestion(admin, { topic: topics.weak1 });
  const weak2a = await createQuestion(admin, { topic: topics.weak2 });
  const weak2b = await createQuestion(admin, { topic: topics.weak2 });
  const strongA = await createQuestion(admin, { topic: topics.strong });
  const strongB = await createQuestion(admin, { topic: topics.strong });
  const otherA = await createQuestion(admin, { topic: topics.weakOtherMapel, mapel: otherMapel.code });
  const otherB = await createQuestion(admin, { topic: topics.weakOtherMapel, mapel: otherMapel.code });

  const childA = await createStudent(admin, 'a');
  const childB = await createStudent(admin, 'b');

  // Jawaban: topik lemah salah semua, topik kuat benar semua (kedua anak sama)
  const plan = [
    [weak1a, false], [weak1b, false],
    [weak2a, false], [weak2b, false],
    [strongA, true], [strongB, true],
    [otherA, false], [otherB, false]
  ];
  for (const child of [childA, childB]) {
    for (const [questionId, correct] of plan) {
      await query(
        `INSERT INTO tryout_submissions (participant_id, question_id, version, answer, is_correct, grading_status)
         VALUES ($1, $2, 'v1', $3, $4, 'auto')`,
        [child.id, questionId, correct ? 'B' : 'A', correct]
      );
    }
  }

  // BO: semua topik lemah per mapel terdaftar, topik kuat tidak ikut
  const boProgress = await api(`/api/v1/reports/student-progress?participant_id=${childA.id}`, { headers: admin });
  assert.equal(boProgress.status, 200, JSON.stringify(boProgress.body));
  const groups = boProgress.body.data.progress.weak_topics_by_mapel ?? [];
  const mtka = groups.find((group) => (group.topics ?? []).some((row) => row.topic === topics.weak1));
  assert.ok(mtka, `grup MTKA harus ada: ${JSON.stringify(groups)}`);
  const mtkaTopics = mtka.topics.map((row) => row.topic);
  assert.ok(mtkaTopics.includes(topics.weak2), 'dua topik lemah dalam satu mapel harus disebut');
  assert.ok(!mtkaTopics.includes(topics.strong), 'topik kuat tidak boleh disebut lemah');
  assert.ok(groups.length >= 2, 'mapel kedua juga harus punya grup topik lemah');

  // Kind terdaftar: enrollment aktif -> extras tersedia
  let program = (await query('SELECT id FROM program_belajar ORDER BY id LIMIT 1')).rows[0];
  if (!program?.id) {
    const jenjang = (await query("SELECT id FROM jenjang WHERE kode = 'SD'")).rows[0];
    assert.ok(jenjang?.id, 'butuh jenjang SD di DB');
    program = (await query(
      `INSERT INTO program_belajar (name, kelas, biaya, jenjang_id) VALUES ($1, 6, 0, $2) RETURNING id`,
      [`QA Program 6az ${suffix}`, jenjang.id]
    )).rows[0];
    cleanup.programIds.push(program.id);
  }
  const enrollment = await query(
    `INSERT INTO bimbel_enrollments (siswa_id, program_id, status) VALUES ($1, $2, 'active') RETURNING id`,
    [childA.id, program.id]
  );
  cleanup.enrollmentIds.push(enrollment.rows[0].id);

  async function portalProgress(child) {
    const login = await api('/api/v1/parent/login', {
      method: 'POST',
      body: JSON.stringify({ username: child.identity, password: child.password })
    });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    const cookie = portalCookieHeader(login.response);
    assert.ok(cookie.includes('portal_access_token='));
    return api('/api/v1/parent/progress', { headers: { Cookie: cookie } });
  }

  const progressA = await portalProgress(childA);
  assert.equal(progressA.status, 200, JSON.stringify(progressA.body));
  assert.equal(progressA.body.data.kind, 'terdaftar');
  assert.ok(Array.isArray(progressA.body.data.extras?.programs) && progressA.body.data.extras.programs.length >= 1);
  assert.ok((progressA.body.data.progress.weak_topics_by_mapel ?? []).length >= 2);

  const progressB = await portalProgress(childB);
  assert.equal(progressB.status, 200, JSON.stringify(progressB.body));
  assert.equal(progressB.body.data.kind, 'tryout_saja');
  assert.equal(progressB.body.data.extras, null);
  assert.ok((progressB.body.data.progress.mastery_mapel ?? []).length >= 1, 'progres tryout tetap tersedia untuk tryout saja');
});
