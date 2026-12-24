import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import zlib from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { adminHeaders, API_BASE, cookieHeader } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';
import { config } from '../../backend-agent/src/config.js';
import { questionSheetPdfFilename, exportHelpers } from '../../backend-agent/src/tryoutExport.js';

const ROOT = '/opt/bo-bimbel';
const FRONTEND_SRC = `${ROOT}/frontend-agent/src`;
const FRONTEND_DIST = `${ROOT}/frontend-agent/dist`;
const BACKEND_SRC = `${ROOT}/backend-agent/src`;
const OPENAPI = `${ROOT}/backend-agent/openapi/openapi.yaml`;
const suffix = crypto.randomBytes(8).toString('hex');
const prefix = `QA6AD-${suffix}`;
const roleCode = `qa6adrole_${suffix}`;
const exportUsername = `qa6ad_${suffix}`;
const exportPassword = crypto.randomBytes(18).toString('base64url');
const sheetName = `${prefix} Lembar: Uji / PDF? "wrap"`;
const longWord = `QA6ADWRAP${suffix}${'Z'.repeat(120)}`;
const longChoiceStem = `Soal pilihan panjang ${longWord} ${'kata pilihan '.repeat(26)}`;
const longChoiceOptions = Array.from({ length: 6 }, (_, index) =>
  `Opsi ${String.fromCharCode(65 + index)} ${'isi opsi panjang '.repeat(18)}`);
const longChoiceExplanation = `Penjelasan pilihan ${'kalimat panjang '.repeat(18)}`;
const longTrueFalseStem = `Soal benar salah panjang ${'pernyataan uji '.repeat(22)}`;
const longStatements = Array.from({ length: 5 }, (_, index) =>
  `Pernyataan ${index + 1} ${'teks pernyataan panjang '.repeat(13)}`);
const longStatementExplanations = Array.from({ length: 5 }, (_, index) =>
  `Penjelasan pernyataan ${index + 1} ${'uraian tambahan '.repeat(12)}`);
const longEssayStem = `Soal esai panjang ${'uraian esai '.repeat(22)}`;
const longEssayAnswer = `Jawaban esai ${'isi jawaban '.repeat(18)}`;
const longEssayExplanation = `Penjelasan esai ${'narasi panjang '.repeat(18)}`;
function createPng(width, height) {
  const chunk = (type, data) => {
    const typeBuffer = Buffer.from(type, 'latin1');
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE(exportHelpers.crc32(Buffer.concat([typeBuffer, data])) >>> 0);
    return Buffer.concat([length, typeBuffer, data, checksum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const scanlines = Buffer.alloc(height * (1 + width * 4));
  for (let row = 0; row < height; row += 1) {
    const offset = row * (1 + width * 4);
    scanlines[offset] = 0;
    for (let column = 0; column < width; column += 1) {
      const pixel = offset + 1 + column * 4;
      scanlines[pixel] = 220;
      scanlines[pixel + 1] = column * 80;
      scanlines[pixel + 2] = row * 80;
      scanlines[pixel + 3] = row === 0 && column === 0 ? 128 : 255;
    }
  }
  return Buffer.concat([
    Buffer.from([137, 78, 71, 13, 10, 26, 10, 31]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(scanlines)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

const png = createPng(2, 2);

let mapelCode;
let sheetId;
let sheetCode;
let longSheetCode;
let secondSheetId;
let secondSheetCode;
let archivedSheetId;
let archivedSheetCode;
let pickerUsedId;
let pickerArchivedId;
let pickerFreeId;
let longChoiceId;
let longTrueFalseId;
let longEssayId;
let imageQuestionId;
let imageFilename;
let tryoutId;
let tryoutSlug;
let roleId;
let exportCookie;

const questionIds = [];
const sheetIds = [];
const usedCodes = new Set();

async function api(pathname, options = {}, headers = null, raw = false) {
  const response = await fetch(`${API_BASE}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(headers ?? (await adminHeaders())),
      ...(options.headers ?? {})
    }
  });
  if (raw) return { status: response.status, body: null, response };
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body, response };
}

async function login(username, password) {
  const response = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  assert.equal(response.status, 200, `login status ${response.status}`);
  return cookieHeader(response);
}

async function uniqueSheetCode() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = `LS-${mapelCode}-SD-${String(crypto.randomInt(0, 10000)).padStart(4, '0')}`;
    if (usedCodes.has(code)) continue;
    const { rows } = await query('SELECT 1 FROM question_sheets WHERE code = $1', [code]);
    if (rows.length === 0) {
      usedCodes.add(code);
      return code;
    }
  }
  throw new Error('Tidak ada kode lembar soal uji yang unik');
}

async function createQuestion(payload) {
  const created = await api('/api/v1/questions', {
    method: 'POST',
    body: JSON.stringify({ jenjang: 'SD', mapel: mapelCode, ...payload })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = Number(created.body.data.question.id);
  questionIds.push(id);
  return id;
}

async function createImageQuestion() {
  const payload = {
    jenjang: 'SD',
    mapel: mapelCode,
    stem: `${prefix} soal bergambar`,
    question_type: 'multiple_choice',
    difficulty: 'medium',
    options: [
      { key: 'A', content: 'Benar', is_correct: true },
      { key: 'B', content: 'Salah' }
    ],
    correct_keys: ['A']
  };
  const form = new FormData();
  form.append('payload', JSON.stringify(payload));
  form.append('image', new Blob([png], { type: 'image/png' }), `qa6ad-${suffix}.png`);
  const response = await fetch(`${API_BASE}/api/v1/questions`, {
    method: 'POST',
    headers: await adminHeaders(),
    body: form
  });
  const body = await response.json().catch(() => ({}));
  assert.equal(response.status, 201, JSON.stringify(body));
  const id = Number(body.data.question.id);
  questionIds.push(id);
  imageFilename = String(body.data.question.image_url).split('/').pop();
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
      description: `Fixture ${prefix}`,
      duration_minutes: 30,
      question_ids: questionIdsParam
    })
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = Number(created.body.data.sheet.id);
  sheetIds.push(id);
  return id;
}

function parseZip(buffer) {
  const entries = [];
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const method = buffer.readUInt16LE(offset + 8);
    const size = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 30, offset + 30 + nameLength).toString('latin1');
    const dataStart = offset + 30 + nameLength + extraLength;
    assert.equal(method, 0, `metode kompresi ${name} bukan stored`);
    entries.push({ name, data: buffer.subarray(dataStart, dataStart + size) });
    offset = dataStart + size;
  }
  return entries;
}

function decodePdfText(value) {
  return value.replace(/\\([\\()])/g, '$1');
}

function decodePdfArray(value) {
  const tokens = value.match(/\((?:\\.|[^\\()])*\)|-?\d+/g) ?? [];
  return tokens
    .filter((token) => token.startsWith('('))
    .map((token) => decodePdfText(token.slice(1, -1)))
    .join('');
}

function pdfContentStreams(buffer) {
  const raw = buffer.toString('latin1');
  const streamsById = new Map();
  for (const match of raw.matchAll(/(\d+) 0 obj\n/g)) {
    const id = Number(match[1]);
    const start = match.index + match[0].length;
    const end = raw.indexOf('\nendobj\n', start);
    const body = raw.slice(start, end < 0 ? raw.length : end);
    const streamMatch = />>\nstream\n/.exec(body);
    if (!streamMatch) continue;
    const lengthMatch = /\/Length (\d+)/.exec(body.slice(0, streamMatch.index));
    if (!lengthMatch) continue;
    const streamStart = start + streamMatch.index + streamMatch[0].length;
    streamsById.set(id, raw.slice(streamStart, streamStart + Number(lengthMatch[1])));
  }
  const contentIds = [...raw.matchAll(/<< \/Type \/Page\b[\s\S]*?\/Contents (\d+) 0 R/g)]
    .map((match) => Number(match[1]));
  return contentIds.map((id) => streamsById.get(id));
}

function readPdf(buffer) {
  assert.equal(buffer.subarray(0, 8).toString('latin1'), '%PDF-1.4');
  const raw = buffer.toString('latin1');
  const countMatch = /\/Type \/Pages[\s\S]*?\/Count (\d+)/.exec(raw);
  assert.ok(countMatch, 'PDF tidak memuat /Count halaman');
  const pageCount = Number(countMatch[1]);
  const streams = pdfContentStreams(buffer);
  assert.equal(streams.length, pageCount);
  assert.match(raw, /\/MediaBox \[0 0 595 842\]/);
  assert.ok(pageCount >= 2, 'fixture panjang harus menghasilkan lebih dari satu halaman');

  const pages = [];
  const pageStarts = new Set();
  let offset = 0;
  for (const stream of streams) {
    assert.match(stream, /^(BT\n\/F1 10 Tf\n14 TL\n48 794 Td\n|q\n)/);
    assert.match(stream, /\n(ET|Q)$/);
    const commands = stream.split('\n');
    const lines = [];
    for (let index = 0; index < commands.length; index += 1) {
      if (commands[index].endsWith(' Tj')) {
        const match = /^\((.*)\) Tj$/.exec(commands[index]);
        assert.ok(match, `perintah Tj tidak dikenali: ${commands[index]}`);
        assert.equal(commands[index + 1], 'T*');
        lines.push(decodePdfText(match[1]));
        continue;
      }
      if (commands[index].endsWith(' TJ')) {
        const match = /^\[(.*)\] TJ$/.exec(commands[index]);
        assert.ok(match, `perintah TJ tidak dikenali: ${commands[index]}`);
        assert.match(match[1], /-\d+/);
        assert.equal(commands[index + 1], 'T*');
        lines.push(decodePdfArray(match[1]));
      }
    }
    assert.ok(lines.length > 0 && lines.length <= 53, `jumlah baris halaman ${lines.length} di luar batas`);
    assert.notEqual(lines[0], '', 'halaman tidak boleh diawali baris kosong');
    assert.notEqual(lines[lines.length - 1], '', 'halaman tidak boleh diakhiri baris kosong');
    pageStarts.add(offset);
    offset += lines.length;
    pages.push(lines);
  }
  const lines = pages.flat();
  for (const line of lines) {
    assert.ok(line.length <= 88, `baris melebihi lebar maksimum: ${line.length}`);
    const indent = line.length - line.trimStart().length;
    assert.ok(indent <= 6, `indentasi ${indent} di luar batas`);
    assert.equal(indent % 3, 0, `indentasi ${indent} tidak konsisten`);
  }
  return { pages, lines, pageStarts, pageCount };
}

function assertLayout(buffer, { includeKeys, contents }) {
  const { lines, pageStarts } = readPdf(buffer);
  const normalized = lines.map((line) => line.replace(/^ +/, ''));
  const joinedWords = normalized.join(' ');
  const joinedChars = normalized.join('');

  assert.ok(joinedChars.includes(longWord), 'kata panjang terpotong saat wrap');
  assert.ok(joinedWords.includes('kata pilihan kata pilihan'), 'ekor soal panjang hilang saat wrap');
  for (const content of contents) {
    assert.ok(joinedWords.includes(content.trimEnd()), `teks panjang hilang saat wrap: ${content.slice(0, 32)}`);
  }

  const optionLines = lines.filter((line) => /^ {3}[A-F]\. /.test(line));
  assert.ok(optionLines.length >= 6, 'opsi tidak memakai indentasi konsisten');
  const statementLines = lines.filter((line) => /^ {3}[1-5]\. /.test(line));
  assert.ok(statementLines.length >= 5, 'pernyataan tidak memakai indentasi konsisten');

  const questionIndexes = lines.flatMap((line, index) =>
    /^Soal [1-4]\. /.test(line) ? [index] : []);
  assert.equal(questionIndexes.length, 4);
  assert.ok(questionIndexes[0] > 0);
  assert.equal(lines[questionIndexes[0] - 1], '', 'blok header menempel pada soal pertama');
  for (const questionIndex of questionIndexes.slice(1)) {
    const hasBlank = lines.slice(0, questionIndex).lastIndexOf('') > questionIndexes[questionIndexes.indexOf(questionIndex) - 1];
    assert.ok(hasBlank || pageStarts.has(questionIndex), 'blok soal menempel tanpa pemisah atau page break');
  }

  const keyIndexes = lines.flatMap((line, index) =>
    line.startsWith('Kunci jawaban:') ? [index] : []);
  const explanationIndexes = lines.flatMap((line, index) =>
    line.startsWith('Pembahasan:') ? [index] : []);
  if (includeKeys) {
    assert.ok(keyIndexes.length >= 2, 'kunci tidak dirender pada ekspor soal + kunci');
    assert.ok(explanationIndexes.length >= 1, 'pembahasan tidak dirender pada ekspor soal + kunci');
    for (const index of [...keyIndexes, ...explanationIndexes]) {
      assert.equal(lines[index].length - lines[index].trimStart().length, 0,
        'blok kunci/pembahasan tidak sejajar dengan margin');
    }
    for (const keyIndex of keyIndexes) {
      const nextQuestion = questionIndexes.find((index) => index > keyIndex);
      if (nextQuestion !== undefined) {
        assert.ok(lines.slice(keyIndex + 1, nextQuestion).includes('') || pageStarts.has(nextQuestion),
          'blok kunci menempel pada soal berikutnya');
      }
    }
  } else {
    assert.equal(keyIndexes.length, 0, 'PDF tanpa kunci membocorkan Kunci jawaban:');
    assert.equal(explanationIndexes.length, 0, 'PDF tanpa kunci membocorkan Pembahasan:');
  }
}

function bundlePath() {
  const html = readFileSync(`${FRONTEND_DIST}/index.html`, 'utf8');
  const match = /src="\/(assets\/index-[A-Za-z0-9_-]+\.js)"/.exec(html);
  assert.ok(match, 'bundle frontend tidak ditemukan di dist/index.html');
  return `${FRONTEND_DIST}/${match[1]}`;
}

before(async () => {
  const health = await fetch(`${API_BASE}/health`);
  assert.equal(health.status, 200);

  const { rows } = await query(
    `SELECT code FROM mapels
      WHERE is_active = true AND code ~ '^[A-Z0-9]{4}$'
      ORDER BY id LIMIT 1`
  );
  assert.ok(rows[0], 'harus ada mapel aktif dengan kode empat karakter');
  mapelCode = rows[0].code;

  pickerUsedId = await createQuestion({
    stem: `${prefix} dipakai aktif`,
    question_type: 'essay',
    difficulty: 'medium',
    answer_text: 'Jawaban uji QA6AD'
  });
  pickerArchivedId = await createQuestion({
    stem: `${prefix} hanya arsip`,
    question_type: 'multiple_choice',
    difficulty: 'easy',
    options: [
      { key: 'A', content: 'Benar', is_correct: true },
      { key: 'B', content: 'Salah' }
    ],
    correct_keys: ['A']
  });
  pickerFreeId = await createQuestion({
    stem: `${prefix} belum dipakai`,
    question_type: 'true_false',
    difficulty: 'hard',
    statements: [
      { text: `${prefix} pernyataan benar`, is_correct: true },
      { text: `${prefix} pernyataan salah`, is_correct: false }
    ]
  });

  sheetCode = await uniqueSheetCode();
  sheetId = await createSheet(`${prefix} Utama`, sheetCode, [pickerUsedId]);
  secondSheetCode = await uniqueSheetCode();
  secondSheetId = await createSheet(`${prefix} Kedua`, secondSheetCode, [pickerUsedId]);
  archivedSheetCode = await uniqueSheetCode();
  archivedSheetId = await createSheet(`${prefix} Arsip`, archivedSheetCode, [pickerArchivedId]);
  const archived = await api(`/api/v1/question-sheets/${archivedSheetId}`, { method: 'DELETE' });
  assert.equal(archived.status, 200, JSON.stringify(archived.body));
  assert.equal(archived.body.data.sheet.archived, true);

  longChoiceId = await createQuestion({
    stem: longChoiceStem,
    question_type: 'multiple_choice',
    difficulty: 'medium',
    options: longChoiceOptions.map((content, index) => ({
      key: String.fromCharCode(65 + index),
      content,
      is_correct: index === 0
    })),
    correct_keys: ['A'],
    explanation: longChoiceExplanation
  });
  longTrueFalseId = await createQuestion({
    stem: longTrueFalseStem,
    question_type: 'true_false',
    difficulty: 'easy',
    statements: longStatements.map((text, index) => ({
      text,
      is_correct: index === 0,
      explanation: longStatementExplanations[index]
    }))
  });
  longEssayId = await createQuestion({
    stem: longEssayStem,
    question_type: 'essay',
    difficulty: 'hard',
    answer_text: longEssayAnswer,
    explanation: longEssayExplanation
  });
  imageQuestionId = await createImageQuestion();
  longSheetCode = await uniqueSheetCode();
  sheetId = await createSheet(
    sheetName,
    longSheetCode,
    [longChoiceId, longTrueFalseId, longEssayId, imageQuestionId]
  );
  assert.ok(secondSheetId && archivedSheetId);

  const createdRole = await api('/api/v1/roles', {
    method: 'POST',
    body: JSON.stringify({ code: roleCode, name: `QA 6AD ${suffix}` })
  });
  assert.equal(createdRole.status, 201, JSON.stringify(createdRole.body));
  roleId = Number(createdRole.body.data.role.id);

  const permissions = await api(`/api/v1/roles/${roleId}/permissions`, {
    method: 'PUT',
    body: JSON.stringify({ permissions: ['tryout_questions.key_export'] })
  });
  assert.equal(permissions.status, 200, JSON.stringify(permissions.body));

  const createdUser = await api('/api/v1/users', {
    method: 'POST',
    body: JSON.stringify({
      username: exportUsername,
      display_name: `QA Export ${suffix}`,
      password: exportPassword,
      roles: [roleCode]
    })
  });
  assert.equal(createdUser.status, 201, JSON.stringify(createdUser.body));
  exportCookie = await login(exportUsername, exportPassword);

  const createdTryout = await api('/api/v1/tryouts', {
    method: 'POST',
    body: JSON.stringify({
      name: `${prefix} Tryout`,
      jenjang: 'SD',
      starts_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      ends_at: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
      participant_ids: [],
      sessions: [{ name: `${prefix} Sesi`, mapel_code: mapelCode, sheet_ids: [sheetId] }]
    })
  });
  assert.equal(createdTryout.status, 201, JSON.stringify(createdTryout.body));
  tryoutId = Number(createdTryout.body.data.tryout.id);
  tryoutSlug = createdTryout.body.data.tryout.slug;
});

after(async () => {
  if (tryoutId) await query('DELETE FROM tryout_events WHERE id = $1', [tryoutId]);
  await query('DELETE FROM auth_sessions WHERE user_id IN (SELECT id FROM contributors WHERE username = $1)', [exportUsername]);
  await query('DELETE FROM contributors WHERE username = $1', [exportUsername]);
  if (roleId) await query('DELETE FROM roles WHERE id = $1', [roleId]);
  if (sheetIds.length) {
    await query('DELETE FROM question_sheets WHERE id = ANY($1::bigint[])', [sheetIds]);
  }
  const ids = [...new Set(questionIds.map(Number))];
  if (ids.length) {
    await query('DELETE FROM questions WHERE id = ANY($1::bigint[])', [ids]);
  }
  if (imageFilename) {
    await unlink(path.join(config.uploadDir, imageFilename)).catch(() => {});
  }
  await pool.end();
});

test('Q6AD-01 picker memuat detail, usage aktif, dan sheets non-arsip', async () => {
  const queryString = `jenjang=SD&mapel=${mapelCode}&search=${encodeURIComponent(prefix)}&limit=100`;
  const response = await api(`/api/v1/question-sheets/question-picker?${queryString}`);
  assert.equal(response.status, 200, JSON.stringify(response.body));
  const { questions, pagination } = response.body.data;
  assert.equal(pagination.total, questions.length);
  assert.equal(pagination.limit, 100);

  const byId = new Map(questions.map((question) => [Number(question.id), question]));
  for (const question of questions) {
    for (const field of ['difficulty', 'has_answer_key', 'source_type', 'source_label', 'usage_count', 'sheets']) {
      assert.ok(Object.prototype.hasOwnProperty.call(question, field), `field ${field} tidak ada di picker`);
    }
    assert.equal(typeof question.has_answer_key, 'boolean');
    assert.equal(typeof question.usage_count, 'number');
    assert.ok(Array.isArray(question.sheets));
    assert.ok(['easy', 'medium', 'hard'].includes(question.difficulty));
  }

  const used = byId.get(pickerUsedId);
  assert.ok(used);
  assert.equal(used.has_answer_key, true);
  assert.equal(used.usage_count, 2);
  assert.deepEqual(used.sheets.map((sheet) => sheet.code).sort(), [sheetCode, secondSheetCode].sort());
  assert.ok(used.sheets.every((sheet) => sheet.id && sheet.code && sheet.name));

  const archivedOnly = byId.get(pickerArchivedId);
  assert.ok(archivedOnly);
  assert.equal(archivedOnly.has_answer_key, true);
  assert.equal(archivedOnly.usage_count, 0);
  assert.deepEqual(archivedOnly.sheets, []);

  const free = byId.get(pickerFreeId);
  assert.ok(free);
  assert.equal(free.has_answer_key, false);
  assert.equal(free.usage_count, 0);
  assert.deepEqual(free.sheets, []);

  const pageTwoQuery = `jenjang=SD&mapel=${mapelCode}&search=${encodeURIComponent(prefix)}&page=2&limit=1`;
  const pageTwo = await api(`/api/v1/question-sheets/question-picker?${pageTwoQuery}`);
  assert.equal(pageTwo.status, 200, JSON.stringify(pageTwo.body));
  assert.equal(pageTwo.body.data.pagination.total, pagination.total);
  assert.equal(pageTwo.body.data.pagination.page, 2);
  assert.equal(pageTwo.body.data.questions.length, 1);

  const archivedList = await api(
    `/api/v1/question-sheets?status=archived&name=${encodeURIComponent(prefix)}&limit=100`);
  assert.equal(archivedList.status, 200, JSON.stringify(archivedList.body));
  assert.ok(archivedList.body.data.sheets.some((item) => Number(item.id) === archivedSheetId));
});

test('Q6AD-02 bundle UI memuat ringkasan picker dan tombol Unduh PDF', () => {
  const page = readFileSync(`${FRONTEND_SRC}/pages/QuestionSheets.jsx`, 'utf8');
  const apiSource = readFileSync(`${FRONTEND_SRC}/api.js`, 'utf8');
  const bundle = readdirSync(`${FRONTEND_DIST}/assets`).filter((file) => file.endsWith('.js'))
    .map((file) => readFileSync(`${FRONTEND_DIST}/assets/${file}`, 'utf8')).join('\n');

  assert.ok(page.includes(
    "kunci: {question.has_answer_key ? 'ada' : 'belum'} · sumber: {question.source_type ?? 'manual'} · pemakaian: {question.usage_count ?? 0} lembar aktif"),
  'ringkasan picker tidak sama dengan Daftar Soal');
  assert.match(page, /QUESTION_TYPE_LABELS\[question\.question_type\] \?\? question\.question_type/);
  assert.match(page, /\{question\.difficulty\}/);
  assert.match(page, /downloadQuestionSheetPdf\(sheet\.id\)/);
  assert.match(page, /handleDownloadPdf\(sheet\)/);
  assert.ok(page.includes("'Unduh PDF'"));
  assert.match(apiSource, /export const downloadQuestionSheetPdf = \(id\) => blobRequest\(`\/question-sheets\/\$\{id\}\/questions\.pdf`\)/);

  for (const marker of ['kunci:', 'sumber:', 'pemakaian:', 'lembar aktif', 'Unduh PDF', 'questions.pdf']) {
    assert.ok(bundle.includes(marker), `marker bundle tidak ada: ${marker}`);
  }
});

test('Q6AD-03 endpoint PDF lembar soal: 401/403/200 dan header berkas', async () => {
  const unauthenticated = await api(`/api/v1/question-sheets/${sheetId}/questions.pdf`, {}, {}, true);
  assert.equal(unauthenticated.status, 401);

  const forbidden = await api(`/api/v1/question-sheets/${sheetId}/questions.pdf`, {}, { Cookie: exportCookie }, true);
  assert.equal(forbidden.status, 403);

  const invalidId = await api('/api/v1/question-sheets/tidak-angka/questions.pdf', {}, null, true);
  assert.equal(invalidId.status, 400);
  const missing = await api('/api/v1/question-sheets/999999999/questions.pdf', {}, null, true);
  assert.equal(missing.status, 404);

  const admin = await api(`/api/v1/question-sheets/${sheetId}/questions.pdf`, {}, null, true);
  assert.equal(admin.status, 200);
  assert.equal(admin.response.headers.get('content-type'), 'application/pdf');
  const disposition = admin.response.headers.get('content-disposition') ?? '';
  assert.match(disposition, /^attachment; filename="[^"]+\.pdf"$/);
  assert.ok(disposition.includes(`${longSheetCode}.pdf`), `nama berkas tidak berbasis kode lembar: ${disposition}`);

  const buffer = Buffer.from(await admin.response.arrayBuffer());
  assert.equal(buffer.subarray(0, 4).toString('latin1'), '%PDF');
  assert.equal(buffer.subarray(0, 8).toString('latin1'), '%PDF-1.4');

  const crafted = questionSheetPdfFilename({ slug: `../${prefix}: Uji/PDF? "x" `, code: sheetCode });
  assert.ok(crafted.endsWith('.pdf'));
  assert.doesNotMatch(crafted, /[\/\\:*?"<>|\s]/);
  assert.ok(crafted.includes('Uji-PDF-x'), `slug tidak disanitasi: ${crafted}`);
});

test('Q6AD-04 PDF lembar tanpa kunci; ekspor tryout kunci tetap terlindungi', async () => {
  const sheetResponse = await api(`/api/v1/question-sheets/${sheetId}/questions.pdf`, {}, null, true);
  assert.equal(sheetResponse.status, 200);
  const sheetText = Buffer.from(await sheetResponse.response.arrayBuffer()).toString('latin1');
  assert.ok(!sheetText.includes('Kunci jawaban:'), 'PDF lembar soal membocorkan kunci');
  assert.ok(!sheetText.includes('Pembahasan:'), 'PDF lembar soal membocorkan pembahasan');

  const adminPlain = await api(`/api/v1/tryouts/${tryoutId}/questions.zip`, {}, null, true);
  assert.equal(adminPlain.status, 200);
  assert.match(adminPlain.response.headers.get('content-type') ?? '', /application\/zip/);
  assert.match(adminPlain.response.headers.get('content-disposition') ?? '', new RegExp(`${tryoutSlug}-soal\\.zip`));

  const adminKeys = await api(`/api/v1/tryouts/${tryoutId}/questions-with-keys.zip`, {}, null, true);
  assert.equal(adminKeys.status, 403, 'admin tanpa tryout_questions.key_export tidak boleh mengunduh kunci');

  const limitedPlain = await api(`/api/v1/tryouts/${tryoutId}/questions.zip`, {}, { Cookie: exportCookie }, true);
  assert.equal(limitedPlain.status, 403);

  const limitedKeys = await api(`/api/v1/tryouts/${tryoutId}/questions-with-keys.zip`, {}, { Cookie: exportCookie }, true);
  assert.equal(limitedKeys.status, 200);
  assert.match(limitedKeys.response.headers.get('content-disposition') ?? '',
    new RegExp(`${tryoutSlug}-soal-dan-kunci\\.zip`));

  const plainEntries = parseZip(Buffer.from(await adminPlain.response.arrayBuffer()));
  assert.equal(plainEntries.length, 1);
  assert.ok(plainEntries[0].name.endsWith('-soal.pdf'));
  const plainText = plainEntries[0].data.toString('latin1');
  assert.ok(!plainText.includes('Kunci jawaban:'), 'ZIP soal tryout membocorkan kunci');
  assert.ok(!plainText.includes('Pembahasan:'), 'ZIP soal tryout membocorkan pembahasan');

  const keyEntries = parseZip(Buffer.from(await limitedKeys.response.arrayBuffer()));
  assert.equal(keyEntries.length, 1);
  assert.ok(keyEntries[0].name.endsWith('-soal-dan-kunci.pdf'));
  const keyText = keyEntries[0].data.toString('latin1');
  assert.ok(keyText.includes('Varian: Soal dan Kunci Jawaban'));
  assert.ok(keyText.includes('Kunci jawaban:'), 'ekspor kunci tidak memuat Kunci jawaban:');
  assert.ok(keyText.includes('Pembahasan:'), 'ekspor kunci tidak memuat Pembahasan:');
});

test('Q6AD-05 wrap, indentasi, margin, dan page break konsisten pada tiga varian PDF', async () => {
  const exporter = readFileSync(`${BACKEND_SRC}/tryoutExport.js`, 'utf8');
  assert.match(exporter, /export async function buildQuestionSheetPdf[\s\S]*buildPdf\(lines\)/);
  assert.match(exporter, /export async function buildQuestionsZip[\s\S]*buildPdf\(lines\)/);
  assert.equal(typeof exportHelpers.buildPdf, 'function');
  assert.equal(typeof exportHelpers.wrapText, 'function');
  assert.equal(typeof exportHelpers.paginateLines, 'function');

  const sheetResponse = await api(`/api/v1/question-sheets/${sheetId}/questions.pdf`, {}, null, true);
  assert.equal(sheetResponse.status, 200);
  const sheetPdf = Buffer.from(await sheetResponse.response.arrayBuffer());

  const plainResponse = await api(`/api/v1/tryouts/${tryoutId}/questions.zip`, {}, null, true);
  assert.equal(plainResponse.status, 200);
  const plainPdf = parseZip(Buffer.from(await plainResponse.response.arrayBuffer()))[0].data;

  const keyResponse = await api(`/api/v1/tryouts/${tryoutId}/questions-with-keys.zip`, {}, { Cookie: exportCookie }, true);
  assert.equal(keyResponse.status, 200);
  const keyPdf = parseZip(Buffer.from(await keyResponse.response.arrayBuffer()))[0].data;

  const plainContents = [
    ...longChoiceOptions,
    longTrueFalseStem,
    ...longStatements,
    longEssayStem
  ];
  const keyContents = [
    ...plainContents,
    longChoiceExplanation,
    ...longStatementExplanations,
    longEssayAnswer,
    longEssayExplanation
  ];
  assertLayout(sheetPdf, { includeKeys: false, contents: plainContents });
  assertLayout(plainPdf, { includeKeys: false, contents: plainContents });
  assertLayout(keyPdf, { includeKeys: true, contents: keyContents });
});

test('Q6AD-06 Q6X-01..04 tetap ada dan tidak ada dependency PDF/ZIP baru', () => {
  const phase6x = readFileSync(new URL('./phase6x.mjs', import.meta.url), 'utf8');
  for (const id of ['Q6X-01', 'Q6X-02', 'Q6X-03', 'Q6X-04']) {
    assert.ok(phase6x.includes(`test('${id}`), `${id} tidak lagi terdaftar`);
  }

  const backendPackage = JSON.parse(readFileSync(`${ROOT}/backend-agent/package.json`, 'utf8'));
  const frontendPackage = JSON.parse(readFileSync(`${ROOT}/frontend-agent/package.json`, 'utf8'));
  for (const dependency of ['pdf-lib', 'jspdf', 'pdfkit', 'adm-zip', 'jszip']) {
    assert.ok(!backendPackage.dependencies?.[dependency]);
    assert.ok(!backendPackage.devDependencies?.[dependency]);
    assert.ok(!frontendPackage.dependencies?.[dependency]);
    assert.ok(!frontendPackage.devDependencies?.[dependency]);
  }

  const apiSource = readFileSync(`${FRONTEND_SRC}/api.js`, 'utf8');
  assert.match(apiSource, /export const downloadTryoutQuestions/);
  assert.match(apiSource, /export const downloadTryoutQuestionsWithKeys/);
  assert.match(readFileSync(`${BACKEND_SRC}/tryoutRoutes.js`, 'utf8'),
    /tryoutRouter\.get\('\/tryouts\/:id\/questions-with-keys\.zip'/);
});

test('Q6AD-07 baseline regresi, cleanup eksplisit, dan tanpa secret pada artifact', () => {
  const backendPackage = JSON.parse(readFileSync(`${ROOT}/backend-agent/package.json`, 'utf8'));
  const script = backendPackage.scripts.test;
  for (const filename of ['phase6ad.mjs', 'phase6x.mjs', 'phase6ac.mjs']) {
    assert.ok(script.includes(filename), `${filename} tidak terdaftar di test script`);
  }

  const handoff = readFileSync(`${ROOT}/pm-agent/tasks/handoff-QA46.md`, 'utf8');
  assert.match(handoff, /222\/238/);
  assert.match(handoff, /16 deviasi lama/);
  assert.match(handoff, /0 P0\/P1 baru/);

  const self = readFileSync(new URL('./phase6ad.mjs', import.meta.url), 'utf8');
  assert.match(self, /const prefix = `QA6AD-\$\{suffix\}`/);
  assert.doesNotMatch(self, /creat(?:e|ed)_at/i);
  assert.match(self, /DELETE FROM question_sheets WHERE id = ANY\(\$1::bigint\[\]\)/);
  assert.match(self, /DELETE FROM questions WHERE id = ANY\(\$1::bigint\[\]\)/);
  assert.doesNotMatch(self, /console\.log/);

  const envText = readFileSync(`${ROOT}/backend-agent/.env`, 'utf8');
  const envValues = new Map(envText.split(/\r?\n/).map((line) => {
    const separator = line.indexOf('=');
    return separator < 0 ? ['', ''] : [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
  }));
  for (const key of ['DB_PASSWORD', 'AUTH_JWT_SECRET', 'BOOTSTRAP_ADMIN_PASSWORD']) {
    const value = (envValues.get(key) ?? '').replace(/^["']|["']$/g, '');
    if (value.length < 6) continue;
    assert.equal(self.includes(value), false, `artifact memuat nilai secret ${key}`);
  }
});

test('Q6AD-08 build config, OpenAPI YAML, dan git diff --check valid', async () => {
  const frontendPackage = JSON.parse(readFileSync(`${ROOT}/frontend-agent/package.json`, 'utf8'));
  assert.match(frontendPackage.scripts.build ?? '', /vite build/);
  assert.ok(bundlePath().includes('/assets/index-'));

  const yaml = await import('../../frontend-agent/node_modules/yaml/dist/index.js');
  const document = yaml.parse(readFileSync(OPENAPI, 'utf8'));
  assert.equal(document.openapi, '3.0.3');
  assert.ok(document.paths['/api/v1/question-sheets/question-picker']);
  assert.ok(document.paths['/api/v1/question-sheets/{id}/questions.pdf']);
  const fields = document.components.schemas.QuestionPickerItem.properties;
  for (const field of ['difficulty', 'has_answer_key', 'source_type', 'source_label', 'usage_count', 'sheets']) {
    assert.ok(fields[field], `OpenAPI tidak mendokumentasikan ${field}`);
  }
  const pdfResponses = document.paths['/api/v1/question-sheets/{id}/questions.pdf'].get.responses;
  assert.ok(pdfResponses['200'].content['application/pdf']);
  assert.ok(pdfResponses['200'].headers['Content-Disposition']);

  execFileSync('git', ['diff', '--check'], { cwd: ROOT, stdio: 'pipe' });
});

test('Q6AD-09 PDF menyematkan gambar soal dan memakai alignment justify', async () => {
  function assertEmbeddedImage(buffer, label) {
    const raw = buffer.toString('latin1');
    assert.ok(!raw.includes('Gambar: /api/v1/uploads/'), `${label} masih menulis URL gambar sebagai teks`);
    assert.match(raw, /\/Subtype \/Image/, `${label} tidak memuat XObject gambar`);
    assert.match(raw, /\/Im\d+ Do/, `${label} tidak menggambar XObject`);
    assert.match(raw, /\/Filter \/FlateDecode/, `${label} tidak memakai PNG decode native`);
    assert.match(raw, /\/SMask /, `${label} tidak menyematkan alpha gambar uji`);
    assert.match(raw, /\/Width 2 \/Height 2/, `${label} tidak memiliki dimensi gambar uji`);
    const streams = pdfContentStreams(buffer);
    assert.ok(
      streams.some((stream) => /\[[\s\S]* -\d+ [\s\S]*\] TJ/.test(stream)),
      `${label} tidak memakai penyesuaian antar-kata justify`
    );
  }

  const sheetResponse = await api(`/api/v1/question-sheets/${sheetId}/questions.pdf`, {}, null, true);
  assert.equal(sheetResponse.status, 200);
  const sheetPdf = Buffer.from(await sheetResponse.response.arrayBuffer());
  assertEmbeddedImage(sheetPdf, 'PDF lembar soal');

  const zipResponse = await api(`/api/v1/tryouts/${tryoutId}/questions.zip`, {}, null, true);
  assert.equal(zipResponse.status, 200);
  const zipPdf = parseZip(Buffer.from(await zipResponse.response.arrayBuffer()))[0].data;
  assertEmbeddedImage(zipPdf, 'PDF ekspor tryout');
});
