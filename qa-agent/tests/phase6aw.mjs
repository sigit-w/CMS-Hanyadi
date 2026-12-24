import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { adminHeaders, API_BASE } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AW-01 backend membatasi daftar siswa ke 25', () => {
  const routes = read('backend-agent/src/tryoutReportRoutes.js');
  const section = routes.slice(routes.indexOf("'/reports/student-progress/students'"));
  assert.match(section.slice(0, 1500), /LIMIT 25/);
});

test('Q6AW-02 picker: onQueryChange diteruskan ke pencarian server + opsi terpilih disematkan', () => {
  const combobox = read('frontend-agent/src/components/ui/combobox.jsx');
  assert.match(combobox, /onQueryChange/);
  const page = read('frontend-agent/src/pages/StudentProgressReport.jsx');
  assert.match(page, /onQueryChange=\{setSearch\}/);
  assert.match(page, /pickerOptions/);
  assert.match(page, /25 hasil pertama/);
});

const suffix = crypto.randomBytes(4).toString('hex');
const seededIds = [];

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
    if (seededIds.length) {
      await query('DELETE FROM tryout_submissions WHERE participant_id = ANY($1::bigint[])', [seededIds]).catch(() => {});
      await query('DELETE FROM siswa WHERE id = ANY($1::bigint[])', [seededIds]).catch(() => {});
    }
  } finally {
    await pool.end();
  }
});

test('Q6AW-03 integrasi: 30 siswa fixture -> daftar maks 25, pencarian menemukan yang di luar 25', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const admin = await adminHeaders();
  const jenjang = await query("SELECT id FROM jenjang WHERE kode = 'SD'");
  const question = (await query(
    "SELECT id FROM questions WHERE status = 'approved' ORDER BY id LIMIT 1"
  )).rows[0];
  assert.ok(question, 'fixture memerlukan satu soal approved');

  for (let index = 1; index <= 30; index += 1) {
    const label = String(index).padStart(2, '0');
    const inserted = await query(
      `INSERT INTO siswa (nama, jenis, email, password_hash, kelas, sekolah, jenjang_id, is_active)
       VALUES ($1, 'siswa', $2, 'qa-seed-not-loginable', 6, 'SD QA 6AW', $3, true)
       RETURNING id`,
      [`QA6AW Siswa ${label} ${suffix}`, `qa6aw_${suffix}_${label}@qa.test`, jenjang.rows[0].id]
    );
    const participantId = Number(inserted.rows[0].id);
    seededIds.push(participantId);
    await query(
      `INSERT INTO tryout_submissions (participant_id, question_id, version, answer, is_correct)
       VALUES ($1, $2, 'v1', 'B', true)`,
      [participantId, question.id]
    );
  }

  const all = await api('/api/v1/reports/student-progress/students', { headers: admin });
  assert.equal(all.status, 200, JSON.stringify(all.body));
  assert.equal(all.body.data.students.length, 25);

  const target = seededIds[29];
  const found = await api(
    `/api/v1/reports/student-progress/students?search=${encodeURIComponent(`QA6AW Siswa 30 ${suffix}`)}`,
    { headers: admin }
  );
  assert.equal(found.status, 200, JSON.stringify(found.body));
  assert.ok(found.body.data.students.some((row) => Number(row.id) === Number(target)),
    'pencarian nama harus menemukan siswa di luar 25 pertama');
});
