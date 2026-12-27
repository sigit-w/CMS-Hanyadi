import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { adminHeaders, API_BASE } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const FRONTEND_SRC = `${ROOT}/frontend-agent/src`;
const TRYOUT_DIR = `${ROOT}/tryout-agent`;
const N8N_WORKFLOW = `${ROOT}/n8n/research-agent.workflow.json`;
const TEMPLATE_CSV = `${ROOT}/frontend-agent/public/templates/template-soal.csv`;
const suffix = crypto.randomBytes(8).toString('hex');
const prefix = `QA6AC-${suffix}`;

let mapelCode;
let activeSheetCode;
const questionIds = [];
const sheetIds = [];
const sourceIds = [];
const submissionIds = [];

async function api(pathname, options = {}) {
  const response = await fetch(`${API_BASE}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(await adminHeaders()),
      ...(options.headers ?? {})
    }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

async function importCsv(content, filename) {
  const form = new FormData();
  form.append('file', new Blob([content], { type: 'text/csv' }), filename);
  const response = await fetch(`${API_BASE}/api/v1/import`, {
    method: 'POST',
    headers: await adminHeaders(),
    body: form
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

function csvRow(values) {
  return values.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',');
}

function templateHeader() {
  return readFileSync(TEMPLATE_CSV, 'utf8').trim().split(/\r?\n/)[0];
}

function trueFalseSinglePayload(stem, correctKeys = ['B']) {
  return {
    stem,
    jenjang: 'SD',
    mapel: mapelCode,
    question_type: 'true_false_single',
    difficulty: 'easy',
    options: [
      { key: 'A', content: 'Benar' },
      { key: 'B', content: 'Salah' }
    ],
    correct_keys: correctKeys
  };
}

function manualDraftPayload(stem, externalRef) {
  return {
    stem,
    jenjang: 'SD',
    mapel: mapelCode,
    question_type: 'multiple_choice',
    difficulty: 'medium',
    options: [
      { key: 'A', content: 'Jakarta', is_correct: true },
      { key: 'B', content: 'Bandung' }
    ],
    correct_keys: ['A'],
    explanation: 'Ibukota Indonesia adalah Jakarta.',
    external_ref: externalRef,
    source_url: 'https://example.test/qa6ac',
    metadata: { run_id: `qa6ac-${suffix}`, model: 'qa' }
  };
}

async function createQuestion(stem) {
  const created = await api('/api/v1/questions', {
    method: 'POST',
    body: JSON.stringify({
      stem,
      jenjang: 'SD',
      mapel: mapelCode,
      question_type: 'essay',
      difficulty: 'easy',
      answer_text: 'Jawaban uji QA6AC'
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = Number(created.body.data.question.id);
  questionIds.push(id);
  return id;
}

async function createSheet(name, code, questionIdsParam) {
  const created = await api('/api/v1/question-sheets', {
    method: 'POST',
    body: JSON.stringify({
      name,
      code,
      jenjang: 'SD',
      mapel_code: mapelCode,
      description: `Lembar uji Fase 6ac ${suffix}`,
      duration_minutes: 30,
      question_ids: questionIdsParam
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = Number(created.body.data.sheet.id);
  sheetIds.push(id);
  return id;
}

function assertSingleAnswer(detail, expectedKey) {
  assert.equal(detail.question_type, 'true_false_single');
  assert.equal(Number(detail.option_count), 2);
  assert.equal(Number(detail.statement_count), 0);
  assert.equal(detail.has_answer_key, true);
  assert.deepEqual(detail.options.map((option) => option.option_key), ['A', 'B']);
  assert.deepEqual(detail.options.map((option) => option.content), ['Benar', 'Salah']);
  assert.deepEqual(detail.options.filter((option) => option.is_correct).map((option) => option.option_key), [expectedKey]);
  const correctOption = detail.options.find((option) => option.option_key === expectedKey);
  assert.ok(correctOption);
  assert.equal(detail.answer_key?.correct_option_id, correctOption.id);
}

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(jsx|js)$/.test(entry.name) ? [path] : [];
  });
}

before(async () => {
  const health = await fetch(`${API_BASE}/health`);
  assert.equal(health.status, 200);
  const { rows } = await query('SELECT code FROM mapels WHERE is_active = true ORDER BY id LIMIT 1');
  assert.ok(rows[0], 'harus ada mapel aktif');
  mapelCode = rows[0].code;
});

after(async () => {
  if (submissionIds.length) {
    await query('DELETE FROM research_submissions WHERE id = ANY($1::bigint[])', [submissionIds]);
  }
  if (sheetIds.length) {
    await query('DELETE FROM question_sheets WHERE id = ANY($1::bigint[])', [sheetIds]);
  }
  const ids = [...new Set(questionIds.map(Number))];
  if (ids.length) {
    await query('DELETE FROM questions WHERE id = ANY($1::bigint[])', [ids]);
  }
  if (sourceIds.length) {
    await query('DELETE FROM question_sources WHERE id = ANY($1::bigint[])', [sourceIds]);
  }
  await pool.end();
});

test('Q6AC-01 create/update/import true_false_single dengan tepat satu kunci', async () => {
  const stem = `${prefix} tunggal ${suffix}`;
  const created = await api('/api/v1/questions', {
    method: 'POST',
    body: JSON.stringify(trueFalseSinglePayload(stem, ['B']))
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const questionId = Number(created.body.data.question.id);
  questionIds.push(questionId);

  let detail = await api(`/api/v1/questions/${questionId}`);
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assertSingleAnswer(detail.body.data, 'B');

  const twoKeys = await api('/api/v1/questions', {
    method: 'POST',
    body: JSON.stringify(trueFalseSinglePayload(`${prefix} dua kunci ${suffix}`, ['A', 'B']))
  });
  assert.equal(twoKeys.status, 400, JSON.stringify(twoKeys.body));
  assert.equal(twoKeys.body.error.code, 'VALIDATION_ERROR');

  const updated = await api(`/api/v1/questions/${questionId}`, {
    method: 'PUT',
    body: JSON.stringify({
      jenjang: 'SD',
      question_type: 'true_false_single',
      options: [{ key: 'A', content: 'benar' }, { key: 'B', content: 'salah' }],
      correct_keys: ['A']
    })
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  detail = await api(`/api/v1/questions/${questionId}`);
  assertSingleAnswer(detail.body.data, 'A');

  const badUpdate = await api(`/api/v1/questions/${questionId}`, {
    method: 'PUT',
    body: JSON.stringify({
      jenjang: 'SD',
      question_type: 'true_false_single',
      options: [{ key: 'A', content: 'Benar' }, { key: 'B', content: 'Salah' }],
      correct_keys: ['A', 'B']
    })
  });
  assert.equal(badUpdate.status, 400, JSON.stringify(badUpdate.body));
  assert.equal(badUpdate.body.error.code, 'VALIDATION_ERROR');

  const importStem = `${prefix} impor Salah ${suffix}`;
  const row = csvRow([
    importStem, mapelCode, 'SD', 'true_false_single', 'easy',
    'Benar', 'Salah', '', '', '', 'Salah', '', 'Kunci Salah harus menjadi B',
    '', '', '', '', '', ''
  ]);
  const imported = await importCsv(`${templateHeader()}\n${row}`, `qa6ac-single-${suffix}.csv`);
  assert.equal(imported.status, 201, JSON.stringify(imported.body));
  assert.equal(imported.body.data.created, 1);
  sourceIds.push(Number(imported.body.data.source_id));
  const importedId = Number(imported.body.data.question_ids[0]);
  questionIds.push(importedId);

  const importedDetail = await api(`/api/v1/questions/${importedId}`);
  assert.equal(importedDetail.status, 200, JSON.stringify(importedDetail.body));
  assert.equal(importedDetail.body.data.stem, importStem);
  assertSingleAnswer(importedDetail.body.data, 'B');

  const dbKeys = await query(
    `SELECT o.option_key FROM question_options o
       JOIN answer_keys ak ON ak.correct_option_id = o.id
      WHERE o.question_id = $1`,
    [importedId]
  );
  assert.deepEqual(dbKeys.rows.map((rowItem) => rowItem.option_key), ['B']);
});

test('Q6AC-02 true_false multi pernyataan tetap memakai statements', async () => {
  const stem = `${prefix} multi ${suffix}`;
  const created = await api('/api/v1/questions', {
    method: 'POST',
    body: JSON.stringify({
      stem,
      jenjang: 'SD',
      mapel: mapelCode,
      question_type: 'true_false',
      difficulty: 'easy',
      statements: [
        { text: `Air membeku ${suffix}`, is_correct: true },
        { text: `Air mendidih pada 0 derajat ${suffix}`, is_correct: false }
      ]
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const questionId = Number(created.body.data.question.id);
  questionIds.push(questionId);

  const detail = await api(`/api/v1/questions/${questionId}`);
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.equal(detail.body.data.question_type, 'true_false');
  assert.equal(Number(detail.body.data.option_count), 0);
  assert.equal(Number(detail.body.data.statement_count), 2);
  assert.equal(Number(detail.body.data.correct_statement_count), 1);
  assert.equal(detail.body.data.statements.length, 2);
  assert.deepEqual(detail.body.data.statements.map((statement) => statement.is_correct), [true, false]);
  assert.equal(detail.body.data.answer_key, null);

  const wrongShape = await api('/api/v1/questions', {
    method: 'POST',
    body: JSON.stringify({
      stem: `${prefix} multi salah bentuk ${suffix}`,
      jenjang: 'SD',
      mapel: mapelCode,
      question_type: 'true_false',
      options: [{ key: 'A', content: 'Benar' }, { key: 'B', content: 'Salah' }],
      correct_keys: ['A']
    })
  });
  assert.equal(wrongShape.status, 400, JSON.stringify(wrongShape.body));
  assert.equal(wrongShape.body.error.code, 'VALIDATION_ERROR');

  const importStem = `${prefix} impor multi ${suffix}`;
  const row = csvRow([
    importStem, mapelCode, 'SD', 'true_false', 'easy',
    '', '', '', '', '', '', '', '',
    `Air membeku ${suffix}`, 'true', 'Titik beku',
    `Air mendidih pada 0 derajat ${suffix}`, 'false', 'Titik didih'
  ]);
  const imported = await importCsv(`${templateHeader()}\n${row}`, `qa6ac-multi-${suffix}.csv`);
  assert.equal(imported.status, 201, JSON.stringify(imported.body));
  assert.equal(imported.body.data.created, 1);
  sourceIds.push(Number(imported.body.data.source_id));
  const importedId = Number(imported.body.data.question_ids[0]);
  questionIds.push(importedId);

  const importedDetail = await api(`/api/v1/questions/${importedId}`);
  assert.equal(importedDetail.body.data.question_type, 'true_false');
  assert.equal(importedDetail.body.data.statements.length, 2);
  assert.deepEqual(importedDetail.body.data.statements.map((statement) => statement.is_correct), [true, false]);
  assert.equal(Number(importedDetail.body.data.option_count), 0);

  const importer = readFileSync(`${ROOT}/backend-agent/src/importer.js`, 'utf8');
  const validate = readFileSync(`${ROOT}/backend-agent/src/validate.js`, 'utf8');
  assert.match(importer, /if \(questionType === 'true_false'\) \{[\s\S]*result\.statements = statements/);
  assert.match(validate, /normalizeStatements\(body\.statements, questionType\)/);
  assert.match(validate, /Soal Benar\/Salah memakai field statements, bukan options\/correct_key/);
});

test('Q6AC-03 rute #/questions/new ke tab Buat dan #/questions ke Daftar tanpa unmount panel', () => {
  const app = readFileSync(`${FRONTEND_SRC}/App.jsx`, 'utf8');
  const dashboard = readFileSync(`${FRONTEND_SRC}/pages/Dashboard.jsx`, 'utf8');
  const tabs = readFileSync(`${FRONTEND_SRC}/components/ui/tabs.jsx`, 'utf8');

  assert.match(app, /path: '\/questions'/);
  assert.match(app, /hash: '#\/questions'/);
  assert.match(app, /'\/questions\/new': '\/questions'/);
  assert.match(app, /tab=\{route === '\/questions\/new' \? 'create' : 'list'\}/);
  assert.match(app, /#\/questions\/new/);
  assert.match(app, /#\/questions'/);
  assert.match(dashboard, /label: 'Buat Soal'/);
  assert.match(dashboard, /label: 'Daftar Soal'/);
  assert.match(dashboard, /content: <QuestionInput/);
  assert.match(dashboard, /content: listContent/);
  assert.match(tabs, /role="tabpanel"/);
  assert.match(tabs, /hidden=\{!isActive\}/);
  assert.match(tabs, /\{tab\.content\}/);
  assert.doesNotMatch(tabs, /isActive\s*\?\s*tab\.content/);
});

test('Q6AC-04 filter usage server-side dan lembar arsip tidak dihitung', async () => {
  const search = `${prefix} usage ${suffix}`;
  const usedId = await createQuestion(`${search} dipakai`);
  const archivedId = await createQuestion(`${search} arsip`);
  const unusedId = await createQuestion(`${search} bebas`);

  activeSheetCode = `LS-${mapelCode}-SD-${String(crypto.randomInt(0, 10000)).padStart(4, '0')}`;
  const archivedCode = `LS-${mapelCode}-SD-${String(crypto.randomInt(0, 10000)).padStart(4, '0')}`;
  assert.notEqual(activeSheetCode, archivedCode);
  await createSheet(`QA6AC Lembar ${suffix}`, activeSheetCode, [usedId]);
  const archivedSheet = await createSheet(`QA6AC Lembar ${suffix} Arsip`, archivedCode, [archivedId]);
  const archived = await api(`/api/v1/question-sheets/${archivedSheet}`, { method: 'DELETE' });
  assert.equal(archived.status, 200, JSON.stringify(archived.body));
  assert.equal(archived.body.data.sheet.archived, true);

  const queryString = `search=${encodeURIComponent(search)}&limit=100`;
  const all = await api(`/api/v1/questions?${queryString}`);
  const used = await api(`/api/v1/questions?${queryString}&usage=used`);
  const unused = await api(`/api/v1/questions?${queryString}&usage=unused`);
  for (const result of [all, used, unused]) {
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.body.data.pagination.total, result.body.data.questions.length);
  }

  const usedIds = new Set(used.body.data.questions.map((question) => Number(question.id)));
  const unusedIds = new Set(unused.body.data.questions.map((question) => Number(question.id)));
  const allIds = new Set(all.body.data.questions.map((question) => Number(question.id)));
  assert.equal(used.body.data.pagination.total + unused.body.data.pagination.total, all.body.data.pagination.total);
  assert.deepEqual([...usedIds, ...unusedIds].sort(), [...allIds].sort());
  assert.ok(usedIds.has(usedId), 'soal pada lembar aktif harus masuk used');
  assert.ok(unusedIds.has(archivedId), 'soal hanya pada lembar arsip harus masuk unused');
  assert.ok(unusedIds.has(unusedId), 'soal tanpa lembar harus masuk unused');
  assert.equal(unusedIds.has(usedId), false);
  assert.equal(usedIds.has(archivedId), false);

  const archivedDetail = await api(`/api/v1/questions/${archivedId}`);
  assert.equal(archivedDetail.body.data.usage_count, 0);
  assert.equal(archivedDetail.body.data.sheets.length, 0);
  const usedDetail = await api(`/api/v1/questions/${usedId}`);
  assert.equal(usedDetail.body.data.usage_count, 1);
  assert.equal(usedDetail.body.data.sheets[0].code, activeSheetCode);

  const invalid = await api('/api/v1/questions?usage=invalid');
  assert.equal(invalid.status, 400, JSON.stringify(invalid.body));
  assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
});

test('Q6AC-05 draft manual need_review, approve masuk daftar, reject tidak, gambar diterima', async () => {
  const approveStem = `${prefix} draft approve ${suffix}`;
  const rejectStem = `${prefix} draft reject ${suffix}`;
  const approveRef = `qa6ac-approve-${suffix}`;
  const rejectRef = `qa6ac-reject-${suffix}`;
  const imageRef = `qa6ac-image-${suffix}`;

  const approveDraft = await api('/api/v1/question-drafts', {
    method: 'POST',
    body: JSON.stringify(manualDraftPayload(approveStem, approveRef))
  });
  assert.equal(approveDraft.status, 201, JSON.stringify(approveDraft.body));
  const approveId = Number(approveDraft.body.data.submission.id);
  submissionIds.push(approveId);
  assert.equal(approveDraft.body.data.submission.status, 'need_review');
  assert.equal(approveDraft.body.data.submission.source_system, 'manual');
  assert.equal(approveDraft.body.data.submission.question_id, null);

  const stored = await query(
    'SELECT source_system, status FROM research_submissions WHERE id = $1', [approveId]
  );
  assert.equal(stored.rows[0].source_system, 'manual');
  assert.equal(stored.rows[0].status, 'need_review');

  const approved = await api(`/api/v1/research-submissions/${approveId}/approve`, {
    method: 'POST',
    body: JSON.stringify({ decision_note: 'QA setuju' })
  });
  assert.equal(approved.status, 200, JSON.stringify(approved.body));
  const approvedQuestionId = Number(approved.body.data.question.id);
  questionIds.push(approvedQuestionId);
  assert.equal(approved.body.data.question.status, 'approved');
  assert.equal(approved.body.data.submission.status, 'approved');

  const approvedList = await api(`/api/v1/questions?search=${encodeURIComponent(approveStem)}&status=approved`);
  assert.equal(approvedList.status, 200, JSON.stringify(approvedList.body));
  assert.ok(approvedList.body.data.questions.some((question) => Number(question.id) === approvedQuestionId));

  const rejectDraft = await api('/api/v1/question-drafts', {
    method: 'POST',
    body: JSON.stringify(manualDraftPayload(rejectStem, rejectRef))
  });
  assert.equal(rejectDraft.status, 201, JSON.stringify(rejectDraft.body));
  const rejectId = Number(rejectDraft.body.data.submission.id);
  submissionIds.push(rejectId);
  assert.equal(rejectDraft.body.data.submission.source_system, 'manual');

  const rejected = await api(`/api/v1/research-submissions/${rejectId}/reject`, {
    method: 'POST',
    body: JSON.stringify({ decision_note: 'Tidak relevan' })
  });
  assert.equal(rejected.status, 200, JSON.stringify(rejected.body));
  assert.equal(rejected.body.data.submission.status, 'rejected');
  assert.equal(rejected.body.data.submission.question_id, null);

  const rejectedList = await api(`/api/v1/questions?search=${encodeURIComponent(rejectStem)}`);
  assert.equal(rejectedList.body.data.pagination.total, 0);
  const rejectedQuestion = await query('SELECT id FROM questions WHERE stem = $1', [rejectStem]);
  assert.equal(rejectedQuestion.rows.length, 0);

  const imagePayload = manualDraftPayload(`${prefix} gambar ${suffix}`, imageRef);
  const form = new FormData();
  form.append('payload', JSON.stringify(imagePayload));
  form.append('image', new Blob(['png-bytes'], { type: 'image/png' }), `qa6ac-${suffix}.png`);
  const imageResponse = await fetch(`${API_BASE}/api/v1/question-drafts`, {
    method: 'POST',
    headers: await adminHeaders(),
    body: form
  });
  const imageBody = await imageResponse.json().catch(() => ({}));
  assert.equal(imageResponse.status, 201, JSON.stringify(imageBody));
  const imageDraftId = Number(imageBody.data.submission.id);
  submissionIds.push(imageDraftId);
  assert.equal(imageBody.data.submission.status, 'need_review');
  assert.ok(String(imageBody.data.submission.payload?.image_url ?? '').startsWith('/api/v1/uploads/'));
  // image_url mentah lewat JSON tetap ditolak untuk draft manual
  const urlPayload = { ...manualDraftPayload(`${prefix} gambar url ${suffix}`, `${imageRef}-url`), image_url: '/api/v1/uploads/x.png' };
  const urlResponse = await api('/api/v1/question-drafts', {
    method: 'POST',
    body: JSON.stringify(urlPayload)
  });
  assert.equal(urlResponse.status, 400, JSON.stringify(urlResponse.body));
  assert.equal(urlResponse.body.error.code, 'IMAGE_UPLOAD_NOT_SUPPORTED');
});

test('Q6AC-06 filter name/jenjang/mapel lembar soal konsisten pada count dan list', async () => {
  const name = `QA6AC Lembar ${suffix}`;
  const base = `name=${encodeURIComponent(name)}&limit=100`;
  const results = {
    activeMapel: await api(`/api/v1/question-sheets?${base}&jenjang=SD&mapel=${mapelCode}`),
    archived: await api(`/api/v1/question-sheets?${base}&status=archived&jenjang=SD&mapel=${mapelCode}`),
    wrongJenjang: await api(`/api/v1/question-sheets?${base}&jenjang=SMA&mapel=${mapelCode}`),
    wrongMapel: await api(`/api/v1/question-sheets?${base}&jenjang=SD&mapel=ZZZZ`)
  };
  for (const [label, result] of Object.entries(results)) {
    assert.equal(result.status, 200, `${label}: ${JSON.stringify(result.body)}`);
    assert.equal(result.body.data.pagination.total, result.body.data.sheets.length, label);
  }
  assert.equal(results.activeMapel.body.data.sheets.length, 1);
  assert.equal(results.activeMapel.body.data.sheets[0].code, activeSheetCode);
  assert.equal(results.archived.body.data.sheets.length, 1);
  assert.notEqual(results.archived.body.data.sheets[0].code, activeSheetCode);
  assert.equal(results.wrongJenjang.body.data.sheets.length, 0);
  assert.equal(results.wrongMapel.body.data.sheets.length, 0);
});

test('Q6AC-07 pemilih 10/20/50/100 tersimpan per halaman dengan default 20', () => {
  const pagination = readFileSync(`${FRONTEND_SRC}/components/ui/pagination.jsx`, 'utf8');
  assert.match(pagination, /PAGE_SIZE_OPTIONS = \[10, 20, 50, 100\]/);
  assert.match(pagination, /DEFAULT_PAGE_SIZE = 20/);
  assert.match(pagination, /localStorage\.getItem\(storageKey\)/);
  assert.match(pagination, /localStorage\.setItem\(storageKey, String\(value\)\)/);
  assert.match(pagination, /PAGE_SIZE_OPTIONS\.map\(\(option\)/);

  const pages = [
    ['Dashboard.jsx', 'vobs:page-size:questions-dashboard'],
    ['NeedReview.jsx', 'vobs:page-size:need-review'],
    ['QuestionSheets.jsx', 'vobs:page-size:question-sheets']
  ];
  const keys = [];
  for (const [filename, key] of pages) {
    const source = readFileSync(`${FRONTEND_SRC}/pages/${filename}`, 'utf8');
    assert.ok(source.includes(`'${key}'`), `${filename} tidak memakai kunci pagination sendiri`);
    assert.match(source, /usePageSize\(PAGE_SIZE_STORAGE_KEY\)/);
    assert.match(source, /<Pagination[\s\S]*?onPageSizeChange=\{handlePageSizeChange\}/);
    keys.push(key);
  }
  assert.equal(new Set(keys).size, keys.length, 'kunci localStorage harus berbeda per halaman');
});

test('Q6AC-08 tidak ada confirm/alert hasil aksi di CMS dan toast/konfirmasi dipakai', () => {
  const files = sourceFiles(FRONTEND_SRC);
  assert.ok(files.length > 0);
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /window\.confirm\s*\(/, `${file} masih memakai window.confirm`);
    assert.doesNotMatch(source, /\balert\s*\(/, `${file} masih memakai alert()`);
    for (const match of source.matchAll(/<Alert\b[\s\S]*?<\/Alert>/g)) {
      assert.doesNotMatch(match[0], /berhasil|gagal|sukses|error|notice/i,
        `${file} masih menampilkan hasil aksi sebagai Alert inline`);
    }
  }

  const toast = readFileSync(`${FRONTEND_SRC}/components/ui/toast.jsx`, 'utf8');
  const confirmDialog = readFileSync(`${FRONTEND_SRC}/components/ui/confirm-dialog.jsx`, 'utf8');
  const dialog = readFileSync(`${FRONTEND_SRC}/components/ui/dialog.jsx`, 'utf8');
  const main = readFileSync(`${FRONTEND_SRC}/main.jsx`, 'utf8');
  assert.match(toast, /export function ToastProvider/);
  assert.match(toast, /role=\{isError \? 'alert' : 'status'\}/);
  assert.match(toast, /aria-live=\{isError \? 'assertive' : 'polite'\}/);
  assert.match(confirmDialog, /export function useConfirm/);
  assert.match(confirmDialog, /<Dialog open=\{open\}/);
  assert.match(dialog, /role="dialog" aria-modal="true"/);
  assert.match(main, /<ToastProvider>/);

  for (const filename of ['Dashboard.jsx', 'NeedReview.jsx', 'QuestionInput.jsx', 'QuestionSheets.jsx']) {
    const source = readFileSync(`${FRONTEND_SRC}/pages/${filename}`, 'utf8');
    assert.match(source, /useToastedState\('error'\)/, `${filename} belum memakai toast error`);
    assert.match(source, /useToastedState\('success'\)/, `${filename} belum memakai toast sukses`);
  }
  for (const filename of ['Dashboard.jsx', 'NeedReview.jsx', 'QuestionSheets.jsx']) {
    const source = readFileSync(`${FRONTEND_SRC}/pages/${filename}`, 'utf8');
    assert.match(source, /useConfirm\(\)/, `${filename} belum memakai useConfirm`);
    assert.match(source, /\{confirmDialog\}/, `${filename} belum merender dialog konfirmasi`);
  }
});

test('Q6AC-09 tryout memakai modal konfirmasi, cabang true_false_single, dan versi aset baru', () => {
  const js = readFileSync(`${TRYOUT_DIR}/app.js`, 'utf8');
  const html = readFileSync(`${TRYOUT_DIR}/index.html`, 'utf8');

  assert.doesNotMatch(js, /window\.confirm\s*\(/);
  assert.match(js, /async function askConfirmation\(message\)/);
  assert.match(js, /elements\.confirmOverlay\.hidden = false/);
  assert.match(js, /elements\.confirmAccept\.addEventListener/);
  assert.match(js, /elements\.confirmCancel\.addEventListener/);
  assert.match(js, /await askConfirmation\(/);
  assert.match(html, /id="confirmOverlay"/);
  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="true"/);
  assert.match(html, /id="confirmAccept"/);
  assert.match(html, /id="confirmCancel"/);

  assert.match(js, /const isTrueFalseSingle = detail\.question_type === 'true_false_single'/);
  assert.match(js, /if \(isTrueFalse && !isTrueFalseSingle && statements\.length\)/);
  assert.match(js, /\} else if \(options\.length\) \{/);
  assert.match(js, /input\.type = isMultipleAnswer \? 'checkbox' : 'radio'/);
  assert.match(js, /input\.name = 'answer'/);
  assert.match(js, /detail\.question_type === 'true_false' && statements\.length/);
  assert.match(html, /styles\.css\?v=\d+/);
  assert.match(html, /app\.js\?v=\d+/);
});

test('Q6AC-10 workflow n8n tetap source n8n, prompt enam tipe, tanpa secret literal', () => {
  const raw = readFileSync(N8N_WORKFLOW, 'utf8');
  const workflow = JSON.parse(raw);
  const codes = (workflow.nodes ?? [])
    .map((node) => node.parameters?.jsCode)
    .filter((code) => typeof code === 'string');
  assert.ok(codes.length > 0, 'workflow harus memuat node kode');
  const code = codes.join('\n');

  assert.match(code, /source_system:\s*'n8n'/);
  assert.match(code, /source_system n8n/);
  assert.match(code, /\/api\/v1\/research-submissions/);
  assert.match(code, /need_review/);
  assert.match(code, /Benar\/Salah \(1 Jawaban\)/);
  assert.match(code, /Daftar 6 tipe yang dikenal/);
  for (const questionType of [
    'multiple_choice', 'true_false', 'multiple_answer', 'true_false_single', 'short_answer', 'essay'
  ]) {
    assert.ok(code.includes(`'${questionType}'`), `prompt tidak memuat tipe ${questionType}`);
  }

  const envText = readFileSync(`${ROOT}/backend-agent/.env`, 'utf8');
  const envValues = new Map(envText.split(/\r?\n/).map((line) => {
    const separator = line.indexOf('=');
    return separator < 0 ? ['', ''] : [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
  }));
  const artifacts = [
    raw,
    readFileSync(`${ROOT}/pm-agent/decisions/ADR-024-flow-manajemen-soal-dan-notifikasi.md`, 'utf8'),
    readFileSync(`${ROOT}/pm-agent/tasks/handoff-N8N02.md`, 'utf8')
  ].join('\n');
  for (const key of ['DB_PASSWORD', 'AUTH_JWT_SECRET', 'BOOTSTRAP_ADMIN_PASSWORD']) {
    const value = (envValues.get(key) ?? '').replace(/^["']|["']$/g, '');
    if (value.length < 6) continue;
    assert.equal(artifacts.includes(value), false, `Artifact memuat nilai secret ${key}`);
  }
  assert.doesNotMatch(raw, /sk-[A-Za-z0-9]{16,}|tvly-[A-Za-z0-9]{16,}/);
  assert.doesNotMatch(raw, /(api[_-]?key|secret|password)\s*[:=]\s*['"][A-Za-z0-9_-]{8,}['"]/i);
});
