import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { query, withTransaction } from './db.js';
import { config } from './config.js';
import { ApiError, asyncHandler } from './errors.js';
import { authorize, authorizeAny } from './authMiddleware.js';
import { parseId, requireJenjangCode, requireMapelCode, validateQuestionCreate } from './validate.js';
import { insertQuestion } from './questions.js';
import { logAudit } from './audit.js';

export const researchSubmissionRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });
const canReview = authorize('questions.review');
const canCreate = authorize('research_submissions.create');
const canCreateDraft = authorize('questions.create');
const canEditDraft = authorizeAny('questions.update', 'questions.review', 'questions.create');

const IMAGE_MIME_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif'
};

const draftImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!IMAGE_MIME_EXTENSIONS[file.mimetype]) {
      return callback(new ApiError('VALIDATION_ERROR', 'Gambar harus PNG, JPEG, WebP, atau GIF'));
    }
    callback(null, true);
  }
});

function draftImageSingle(req, res, next) {
  draftImageUpload.single('image')(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran gambar melebihi batas maksimum'
        : 'Unggahan gambar tidak valid; gunakan field image berisi satu berkas gambar';
      return next(new ApiError('VALIDATION_ERROR', message));
    }
    return next(error);
  });
}

async function storeDraftImage(file) {
  const filename = `${Date.now()}-${crypto.randomUUID()}.${IMAGE_MIME_EXTENSIONS[file.mimetype]}`;
  await fs.mkdir(config.uploadDir, { recursive: true });
  await fs.writeFile(path.join(config.uploadDir, filename), file.buffer);
  return { filename, url: `/api/v1/uploads/${filename}` };
}

async function removeStoredDraftImage(image) {
  if (!image) return;
  await fs.unlink(path.join(config.uploadDir, image.filename)).catch(() => {});
}
const RESEARCH_STATUSES = ['need_review', 'approved', 'rejected'];
const IMAGE_FIELD_NAMES = ['image', 'image_url', 'imageUrl', 'file', 'files'];

const SUBMISSION_SELECT = `
  SELECT rs.id, rs.status, rs.source_system, rs.external_ref, rs.source_url, rs.stem,
         rs.question_type, rs.payload, rs.metadata, rs.question_id, rs.decision_note,
         rs.created_by, rs.reviewed_by, rs.reviewed_at, rs.created_at, rs.updated_at,
         m.code AS mapel_code, m.name AS mapel_name,
         j.kode AS jenjang_kode, j.nama AS jenjang_nama
  FROM research_submissions rs
  JOIN mapels m ON m.id = rs.mapel_id
  JOIN jenjang j ON j.id = rs.jenjang_id
`;

function optionalText(value, field, max) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new ApiError('VALIDATION_ERROR', `${field} harus berupa teks`);
  }
  const text = value.trim();
  if (text.length > max) {
    throw new ApiError('VALIDATION_ERROR', `${field} terlalu panjang (maksimal ${max} karakter)`);
  }
  return text || null;
}

function optionalObject(value, field) {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError('VALIDATION_ERROR', `${field} harus berupa objek`);
  }
  return value;
}

const DRAFT_SOURCE_SYSTEMS = ['manual', 'fabricated', 'import'];

function resolveDraftSourceSystem(body) {
  const value = body?.source_system ?? 'manual';
  if (!DRAFT_SOURCE_SYSTEMS.includes(value)) {
    throw new ApiError('VALIDATION_ERROR', `source_system tidak valid: ${value}; gunakan manual, fabricated, atau import`);
  }
  return value;
}

function rejectImagePayload(req, parsedBody = null, { allowImageUrl = false } = {}) {
  const isMultipart = typeof req.is === 'function' && req.is('multipart/form-data');
  if (isMultipart || req.file || req.files) {
    throw new ApiError(
      'IMAGE_UPLOAD_NOT_SUPPORTED',
      'Draft tidak menerima upload file gambar; untuk soal bergambar kirim JSON dengan image_url berupa path /api/v1/uploads/<nama-file>',
      400
    );
  }
  const blockedFields = allowImageUrl
    ? IMAGE_FIELD_NAMES.filter((field) => field !== 'image_url')
    : IMAGE_FIELD_NAMES;
  for (const source of [req.body, parsedBody]) {
    if (source && typeof source === 'object'
      && blockedFields.some((field) => source[field] !== undefined)) {
      throw new ApiError(
        'IMAGE_UPLOAD_NOT_SUPPORTED',
        'Draft manual tidak menerima gambar/file; kirim JSON tanpa payload gambar',
        400
      );
    }
  }
}

function parseDraftBody(body) {
  const source = body ?? {};
  if (typeof source.payload !== 'string') return source;
  let parsed;
  try {
    parsed = JSON.parse(source.payload);
  } catch {
    throw new ApiError('VALIDATION_ERROR', 'Payload draft tidak valid');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ApiError('VALIDATION_ERROR', 'Payload draft harus berupa objek');
  }
  return { ...source, ...parsed };
}

async function resolveRefs(client, data) {
  const run = client?.query ? client.query.bind(client) : query;
  const [mapel, jenjang] = await Promise.all([
    run('SELECT id FROM mapels WHERE code = $1 AND is_active = true', [data.mapel]),
    run('SELECT id FROM jenjang WHERE kode = $1 AND is_active = true', [data.jenjang])
  ]);
  if (!mapel.rows[0]) {
    throw new ApiError('VALIDATION_ERROR', 'Mapel tidak ditemukan atau tidak aktif');
  }
  if (!jenjang.rows[0]) {
    throw new ApiError('VALIDATION_ERROR', 'Jenjang tidak ditemukan atau tidak aktif');
  }
  return { mapelId: mapel.rows[0].id, jenjangId: jenjang.rows[0].id };
}

async function insertDraft({ sourceSystem, externalRef, sourceUrl, data, metadata, userId }) {
  const refs = await resolveRefs(null, data);
  try {
    const inserted = await query(
      `INSERT INTO research_submissions
         (source_system, status, external_ref, source_url, stem, mapel_id, jenjang_id,
          question_type, payload, metadata, created_by)
       VALUES ($1, 'need_review', $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [sourceSystem, externalRef, sourceUrl, data.stem, refs.mapelId, refs.jenjangId,
        data.question_type, JSON.stringify(data), JSON.stringify(metadata), userId]
    );
    return inserted.rows[0].id;
  } catch (error) {
    if (error.code === '23505') {
      throw new ApiError('CONFLICT', 'Draft dengan external_ref ini sudah ada', 409);
    }
    throw error;
  }
}

async function getSubmission(id, client = null) {
  const run = client?.query ? client.query.bind(client) : query;
  const { rows } = await run(`${SUBMISSION_SELECT} WHERE rs.id = $1`, [id]);
  return rows[0] ?? null;
}

function requirePending(submission) {
  if (!submission) {
    throw new ApiError('NOT_FOUND', 'Draft tidak ditemukan', 404);
  }
  if (submission.status !== 'need_review') {
    throw new ApiError('CONFLICT', `Draft sudah diproses (${submission.status})`, 409);
  }
}

researchSubmissionRouter.get('/research-submissions', canReview, asyncHandler(async (req, res) => {
  const status = req.query.status || 'need_review';
  if (!RESEARCH_STATUSES.includes(status)) {
    throw new ApiError('VALIDATION_ERROR', `status tidak valid: ${status}`);
  }
  const mapel = req.query.mapel ? requireMapelCode(req.query.mapel) : null;
  const jenjang = req.query.jenjang ? requireJenjangCode(req.query.jenjang) : null;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const offset = (page - 1) * limit;

  const where = `
    WHERE ($1::text IS NULL OR rs.status = $1)
      AND ($2::text IS NULL OR m.code = $2)
      AND ($3::text IS NULL OR j.kode = $3)
  `;
  const params = [status, mapel, jenjang];
  const [list, total] = await Promise.all([
    query(`${SUBMISSION_SELECT} ${where} ORDER BY rs.id DESC LIMIT $4 OFFSET $5`,
      [...params, limit, offset]),
    query(`SELECT count(*)::int AS total FROM research_submissions rs
           JOIN mapels m ON m.id = rs.mapel_id
           JOIN jenjang j ON j.id = rs.jenjang_id ${where}`, params)
  ]);

  res.json({
    ok: true,
    data: {
      submissions: list.rows,
      pagination: { page, limit, total: total.rows[0].total }
    },
    meta: nowMeta()
  });
}));

researchSubmissionRouter.post('/research-submissions', canCreate, asyncHandler(async (req, res) => {
  const body = req.body ?? {};
  const data = validateQuestionCreate(body);
  const externalRef = optionalText(body.external_ref, 'external_ref', 255);
  const sourceUrl = optionalText(body.source_url, 'source_url', 2000);
  const metadata = optionalObject(body.metadata, 'metadata');
  const id = await insertDraft({
    sourceSystem: 'n8n', externalRef, sourceUrl, data, metadata, userId: req.auth.user.id
  });

  res.status(201).json({
    ok: true,
    data: { submission: await getSubmission(id) },
    meta: nowMeta()
  });
}));

researchSubmissionRouter.post('/question-drafts', canCreateDraft, draftImageSingle, asyncHandler(async (req, res) => {
  const body = parseDraftBody(req.body);
  const sourceSystem = resolveDraftSourceSystem(body);
  if (!req.file) {
    rejectImagePayload(req, body, { allowImageUrl: sourceSystem === 'fabricated' || sourceSystem === 'import' });
  }
  const data = validateQuestionCreate(body);
  const externalRef = optionalText(body.external_ref, 'external_ref', 255);
  const sourceUrl = optionalText(body.source_url, 'source_url', 2000);
  const metadata = optionalObject(body.metadata, 'metadata');
  let storedImage = null;
  let id;
  try {
    if (req.file) {
      storedImage = await storeDraftImage(req.file);
      data.image_url = storedImage.url;
    }
    id = await insertDraft({
      sourceSystem, externalRef, sourceUrl, data, metadata, userId: req.auth.user.id
    });
  } catch (error) {
    await removeStoredDraftImage(storedImage);
    throw error;
  }

  res.status(201).json({
    ok: true,
    data: { submission: await getSubmission(id) },
    meta: nowMeta()
  });
}));

researchSubmissionRouter.get('/research-submissions/:id', canReview, asyncHandler(async (req, res) => {
  const submission = await getSubmission(parseId(req.params.id));
  if (!submission) {
    throw new ApiError('NOT_FOUND', 'Draft tidak ditemukan', 404);
  }
  res.json({ ok: true, data: { submission }, meta: nowMeta() });
}));

researchSubmissionRouter.put('/research-submissions/:id', canEditDraft, draftImageSingle, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const body = parseDraftBody(req.body);
  const data = validateQuestionCreate(body);
  let storedImage = null;
  let submission;
  try {
    if (req.file) {
      storedImage = await storeDraftImage(req.file);
      data.image_url = storedImage.url;
    }
    submission = await withTransaction(async (client) => {
      const locked = await client.query(
        `${SUBMISSION_SELECT} WHERE rs.id = $1 FOR UPDATE OF rs`, [id]
      );
      requirePending(locked.rows[0]);
      const refs = await resolveRefs(client, data);
      const externalRef = body.external_ref !== undefined
        ? optionalText(body.external_ref, 'external_ref', 255)
        : locked.rows[0].external_ref;
      const sourceUrl = body.source_url !== undefined
        ? optionalText(body.source_url, 'source_url', 2000)
        : locked.rows[0].source_url;
      const metadata = body.metadata !== undefined
        ? optionalObject(body.metadata, 'metadata')
        : locked.rows[0].metadata;
      await client.query(
        `UPDATE research_submissions
            SET stem = $2, mapel_id = $3, jenjang_id = $4, question_type = $5,
                payload = $6, metadata = $7, external_ref = $8, source_url = $9,
                updated_at = now()
          WHERE id = $1`,
        [id, data.stem, refs.mapelId, refs.jenjangId, data.question_type,
          JSON.stringify(data), JSON.stringify(metadata), externalRef, sourceUrl]
      );
      return getSubmission(id, client);
    });
  } catch (error) {
    await removeStoredDraftImage(storedImage);
    if (error.code === '23505') {
      throw new ApiError('CONFLICT', 'Draft dengan external_ref ini sudah ada', 409);
    }
    throw error;
  }
  res.json({ ok: true, data: { submission }, meta: nowMeta() });
}));

researchSubmissionRouter.post('/research-submissions/:id/approve', canReview, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const note = optionalText(req.body?.decision_note, 'decision_note', 2000);

  const result = await withTransaction(async (client) => {
    const locked = await client.query(
      `${SUBMISSION_SELECT} WHERE rs.id = $1 FOR UPDATE OF rs`, [id]
    );
    requirePending(locked.rows[0]);
    const data = validateQuestionCreate(locked.rows[0].payload);
    const question = await insertQuestion(client, data, null, data.image_url ?? null);
    await client.query(
      `UPDATE research_submissions
          SET status = 'approved', question_id = $2, reviewed_by = $3,
              reviewed_at = now(), decision_note = $4
        WHERE id = $1`,
      [id, question.id, req.auth.user.id, note]
    );
    return { submission: await getSubmission(id, client), question };
  });

  await logAudit(req, 'question.approve', 'research_submission', id, { question_id: result.question?.id ?? null });
  res.json({ ok: true, data: result, meta: nowMeta() });
}));

researchSubmissionRouter.post('/research-submissions/:id/reject', canReview, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const note = optionalText(req.body?.decision_note, 'decision_note', 2000);

  const submission = await withTransaction(async (client) => {
    const locked = await client.query(
      `${SUBMISSION_SELECT} WHERE rs.id = $1 FOR UPDATE OF rs`, [id]
    );
    requirePending(locked.rows[0]);
    await client.query(
      `UPDATE research_submissions
          SET status = 'rejected', reviewed_by = $2,
              reviewed_at = now(), decision_note = $3
        WHERE id = $1`,
      [id, req.auth.user.id, note]
    );
    return getSubmission(id, client);
  });

  await logAudit(req, 'question.reject', 'research_submission', id, { decision_note: note || null });
  res.json({ ok: true, data: { submission }, meta: nowMeta() });
}));
