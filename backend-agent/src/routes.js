import express, { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { query, withTransaction } from './db.js';
import { config } from './config.js';
import { ApiError, asyncHandler } from './errors.js';
import { insertQuestion, replaceStatements, fetchStatements, resolveJenjangId, QUESTION_SELECT } from './questions.js';
import { parseQuestions } from './importer.js';
import {
  validateQuestionCreate,
  validateQuestionUpdate,
  validateAnswerKey,
  parseId,
  QUESTION_TYPES,
  requireJenjangCode,
  requireMapelCode,
  STATUSES
} from './validate.js';
import { authenticate, authorize, authorizeAny } from './authMiddleware.js';
import { roleRouter } from './roleRoutes.js';
import { tryoutReportRouter } from './tryoutReportRoutes.js';
import { tryoutGradingRouter } from './tryoutGradingRoutes.js';
import { auditRouter } from './auditRoutes.js';
import { logAudit } from './audit.js';
import { notificationRouter } from './notificationRoutes.js';
import { tryoutRouter } from './tryoutRoutes.js';
import { participantRouter } from './participantRoutes.js';
import { mapelRouter } from './mapelRoutes.js';
import { questionSheetRouter, attachQuestionSheets } from './questionSheetRoutes.js';
import { researchSubmissionRouter } from './researchSubmissionRoutes.js';
import { researchQueryConfigRouter } from './researchQueryConfigRoutes.js';
import { programBelajarRouter } from './programBelajarRoutes.js';
import { settingsRouter, publicBrandingRouter } from './settingsRoutes.js';
import { bimbelRouter } from './bimbelRoutes.js';
import { docsRouter } from './docsRoutes.js';

export const router = Router();

const IMAGE_MIME_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif'
};

router.use('/uploads', express.static(config.uploadDir, {
  dotfiles: 'deny',
  index: false,
  maxAge: '1d'
}));
router.use(publicBrandingRouter);
router.use(authenticate);
router.use(docsRouter);
router.use(roleRouter);
router.use(mapelRouter);
router.use(settingsRouter);
router.use(questionSheetRouter);
router.use(researchSubmissionRouter);
router.use(researchQueryConfigRouter);
router.use(programBelajarRouter);
router.use(bimbelRouter);
router.use(participantRouter);
router.use(tryoutReportRouter);
router.use(tryoutGradingRouter);
router.use(auditRouter);
router.use(notificationRouter);
router.use(tryoutRouter);

const IMPORT_MIME_BY_EXTENSION = {
  '.csv': new Set(['text/csv', 'application/csv', 'application/vnd.ms-excel', 'text/plain']),
  '.xlsx': new Set(['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
};

const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname ?? '').toLowerCase();
    const mime = String(file.mimetype ?? '').toLowerCase();
    if (!IMPORT_MIME_BY_EXTENSION[extension]?.has(mime)) {
      return callback(new ApiError('VALIDATION_ERROR', 'Impor soal hanya menerima file CSV atau XLSX'));
    }
    callback(null, true);
  }
});

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!IMAGE_MIME_EXTENSIONS[file.mimetype]) {
      return callback(new ApiError('VALIDATION_ERROR', 'Gambar harus PNG, JPEG, WebP, atau GIF'));
    }
    callback(null, true);
  }
});

function parseQuestionBody(req) {
  const payload = req.body?.payload;
  if (payload === undefined) return req.body;
  if (typeof payload !== 'string') {
    throw new ApiError('VALIDATION_ERROR', 'Payload soal harus berupa JSON string');
  }
  try {
    return JSON.parse(payload);
  } catch {
    throw new ApiError('VALIDATION_ERROR', 'Payload soal tidak valid');
  }
}

async function storeQuestionImage(file) {
  const filename = `${Date.now()}-${crypto.randomUUID()}.${IMAGE_MIME_EXTENSIONS[file.mimetype]}`;
  await fs.mkdir(config.uploadDir, { recursive: true });
  await fs.writeFile(path.join(config.uploadDir, filename), file.buffer);
  return { filename, url: `/api/v1/uploads/${filename}` };
}

async function removeQuestionImage(image) {
  if (!image) return;
  await fs.unlink(path.join(config.uploadDir, image.filename)).catch(() => {});
}

async function removeQuestionImageByUrl(url) {
  if (!url) return;
  await fs.unlink(path.join(config.uploadDir, path.basename(url))).catch(() => {});
}

const nowMeta = () => ({ ts: new Date().toISOString() });

const TRYOUT_QUESTION_SELECT = `
  SELECT q.id, q.stem, q.image_url, q.question_type, q.difficulty,
         m.code AS mapel_code, m.name AS mapel_name
  FROM questions q
  JOIN mapels m ON m.id = q.mapel_id
`;

async function resolveQuestionSession(req) {
  if (req.query.session_id === undefined || req.query.session_id === null || req.query.session_id === '') {
    return req.auth.tryoutSessionId ?? null;
  }
  const sessionId = parseId(req.query.session_id, 'session_id');
  if (!req.auth.tryoutEventId || !req.auth.user?.id) {
    throw new ApiError('FORBIDDEN', 'Sesi tidak tersedia untuk akun ini', 403);
  }
  const allowed = await query(
    `SELECT 1
       FROM tryout_sessions s
       JOIN tryout_session_participants tp ON tp.session_id = s.id
      WHERE s.id = $1 AND s.event_id = $2 AND tp.participant_id = $3`,
    [sessionId, req.auth.tryoutEventId, req.auth.user.id]
  );
  if (!allowed.rows[0]) throw new ApiError('NOT_FOUND', 'Sesi tidak ditemukan', 404);
  return sessionId;
}

router.get('/tryout/questions', authorize('tryout.access'), asyncHandler(async (req, res) => {
  const mapel = req.query.mapel ? requireMapelCode(req.query.mapel) : null;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const offset = (page - 1) * limit;
  const boundSessionId = await resolveQuestionSession(req);
  const where = `
    WHERE ($1::text IS NULL OR m.code = $1)
      AND q.status = 'approved'
      AND (
        (
          $4::bigint IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM tryout_session_questions tq
            WHERE tq.session_id = $4 AND tq.question_id = q.id
          )
        )
        OR (
          $4::bigint IS NULL
          AND (
            NOT EXISTS (
              SELECT 1 FROM tryout_session_questions tq
              JOIN tryout_sessions ts ON ts.id = tq.session_id
              WHERE ts.is_active
            )
            OR EXISTS (
              SELECT 1 FROM tryout_session_questions tq
              JOIN tryout_sessions ts ON ts.id = tq.session_id
              WHERE ts.is_active AND tq.question_id = q.id
            )
          )
        )
      )
  `;
  const params = [mapel, limit, offset, boundSessionId];
  const countWhere = where.replaceAll('$4', '$2');
  const [list, total] = await Promise.all([
    query(`${TRYOUT_QUESTION_SELECT} ${where} ORDER BY q.id DESC LIMIT $2 OFFSET $3`, params),
    query(`SELECT count(*)::int AS total FROM questions q JOIN mapels m ON m.id = q.mapel_id ${countWhere}`,
      [mapel, boundSessionId])
  ]);
  res.json({
    ok: true,
    data: {
      questions: list.rows,
      pagination: { page, limit, total: total.rows[0].total }
    },
    meta: nowMeta()
  });
}));

router.get('/questions', authorize('questions.read'), asyncHandler(async (req, res) => {
  const mapel = req.query.mapel ? requireMapelCode(req.query.mapel) : null;
  const jenjang = req.query.jenjang ? requireJenjangCode(req.query.jenjang) : null;
  const status = req.query.status || null;
  const search = req.query.search || null;
  const questionType = req.query.question_type || null;
  const usage = req.query.usage || null;
  if (status && !STATUSES.includes(status)) {
    throw new ApiError('VALIDATION_ERROR', `status tidak valid: ${status}`);
  }
  if (questionType && !QUESTION_TYPES.includes(questionType)) {
    throw new ApiError('VALIDATION_ERROR', `tipe soal tidak valid: ${questionType}`);
  }
  if (usage && !['unused', 'used'].includes(usage)) {
    throw new ApiError('VALIDATION_ERROR', `usage tidak valid: ${usage}`);
  }
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const offset = (page - 1) * limit;

  const where = `
    WHERE ($1::text IS NULL OR m.code = $1)
      AND ($2::text IS NOT NULL OR q.status <> 'archived')
      AND ($2::text IS NULL OR q.status = $2)
      AND ($3::text IS NULL OR q.stem ILIKE '%' || $3 || '%')
      AND ($4::text IS NULL OR q.question_type = $4)
      AND ($5::text IS NULL OR j.kode = $5)
      AND ($8::text IS NULL OR (
        ($8 = 'used' AND EXISTS (
          SELECT 1 FROM question_sheet_questions qsq
          JOIN question_sheets sh ON sh.id = qsq.sheet_id AND sh.archived = false
          WHERE qsq.question_id = q.id
        )) OR ($8 = 'unused' AND NOT EXISTS (
          SELECT 1 FROM question_sheet_questions qsq
          JOIN question_sheets sh ON sh.id = qsq.sheet_id AND sh.archived = false
          WHERE qsq.question_id = q.id
        ))
      ))
  `;
  const countWhere = where.replaceAll('$8', '$6');
  const [list, total] = await Promise.all([
    query(`${QUESTION_SELECT} ${where} ORDER BY q.id DESC LIMIT $6 OFFSET $7`,
      [mapel, status, search, questionType, jenjang, limit, offset, usage]),
    query(`SELECT count(*)::int AS total FROM questions q
           JOIN mapels m ON m.id = q.mapel_id
           JOIN jenjang j ON j.id = q.jenjang_id ${countWhere}`,
      [mapel, status, search, questionType, jenjang, usage])
  ]);
  const questions = await attachQuestionSheets(list.rows);

  res.json({
    ok: true,
    data: {
      questions,
      pagination: { page, limit, total: total.rows[0].total }
    },
    meta: nowMeta()
  });
}));

router.post('/questions', authorizeAny('questions.create', 'questions.write'), imageUpload.single('image'), asyncHandler(async (req, res) => {
  const data = validateQuestionCreate(parseQuestionBody(req), Boolean(req.file));
  const image = req.file ? await storeQuestionImage(req.file) : null;
  try {
    const question = await withTransaction(async (client) => {
      const source = await client.query(
        `INSERT INTO question_sources (type_id, label, metadata)
         SELECT id, 'Input Manual', '{}'::jsonb FROM source_types WHERE code = 'manual'
         RETURNING id`
      );
      return insertQuestion(client, data, source.rows[0].id, image?.url ?? null);
    });
    await logAudit(req, 'question.create', 'question', question.id, {});
    res.status(201).json({ ok: true, data: { question }, meta: nowMeta() });
  } catch (error) {
    await removeQuestionImage(image);
    throw error;
  }
}));

router.get('/questions/:id', authorize('questions.read'), asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await query(`${QUESTION_SELECT} WHERE q.id = $1`, [id]);
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Soal tidak ditemukan', 404);
  const question = (await attachQuestionSheets(rows))[0];

  const [options, answerKey, statements] = await Promise.all([
    query(`SELECT id, option_key, content, is_correct, position
           FROM question_options WHERE question_id = $1 ORDER BY position`, [id]),
    query(`SELECT id, correct_option_id, answer_text, explanation
           FROM answer_keys WHERE question_id = $1`, [id]),
    fetchStatements(query, id, true)
  ]);

  res.json({
    ok: true,
    data: {
      ...question,
      options: options.rows,
      statements,
      answer_key: answerKey.rows[0] ?? null
    },
    meta: nowMeta()
  });
}));

router.put('/questions/:id', authorizeAny('questions.update', 'questions.write'), imageUpload.single('image'), asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const currentResult = await query('SELECT question_type, image_url, mapel_id FROM questions WHERE id = $1', [id]);
  if (!currentResult.rows[0]) throw new ApiError('NOT_FOUND', 'Soal tidak ditemukan', 404);
  const current = currentResult.rows[0];
  const changes = validateQuestionUpdate(parseQuestionBody(req), current.question_type);
  const image = req.file ? await storeQuestionImage(req.file) : null;

  try {
    const question = await withTransaction(async (client) => {
      const jenjangId = await resolveJenjangId(client, changes.jenjang);
      let mapelId = null;
      if (changes.mapel) {
        const mapel = await client.query(
          'SELECT id FROM mapels WHERE code = $1 AND is_active = true', [changes.mapel]
        );
        if (!mapel.rows[0]) throw new ApiError('VALIDATION_ERROR', 'Mapel tidak ditemukan atau tidak aktif');
        mapelId = mapel.rows[0].id;
      }

      await client.query(
        `UPDATE questions SET
           jenjang_id = $8::bigint,
           mapel_id = COALESCE($2::bigint, mapel_id),
           stem = COALESCE($3, stem),
           question_type = COALESCE($4, question_type),
           difficulty = COALESCE($5, difficulty),
           status = COALESCE($6, status),
           image_url = COALESCE($7, image_url),
           topic = CASE WHEN $9::boolean THEN $10 ELSE topic END,
           stimulus = CASE WHEN $11::boolean THEN $12 ELSE stimulus END
         WHERE id = $1`,
        [id, mapelId, changes.stem ?? null, changes.question_type ?? null,
          changes.difficulty ?? null, changes.status ?? null, image?.url ?? null, jenjangId,
          changes.topic !== undefined, changes.topic ?? null,
          changes.stimulus !== undefined, changes.stimulus ?? null]
      );

      if (mapelId !== null && Number(mapelId) !== Number(current.mapel_id)) {
        const previousSessions = await client.query(
          `SELECT s.id
           FROM tryout_sessions s
           JOIN tryout_session_questions tq ON tq.session_id = s.id
           WHERE s.is_active AND tq.question_id = $1`,
          [id]
        );
        for (const session of previousSessions.rows) {
          const stillMatches = await client.query(
            `SELECT 1 FROM tryout_session_mapels tsm
             WHERE tsm.session_id = $1 AND tsm.mapel_id = $2`,
            [session.id, mapelId]
          );
          if (!stillMatches.rows[0]) {
            await client.query(
              'DELETE FROM tryout_session_questions WHERE session_id = $1 AND question_id = $2',
              [session.id, id]
            );
          }
        }
        const targetSession = await client.query(
          `SELECT s.id
           FROM tryout_sessions s
           JOIN tryout_session_mapels tsm ON tsm.session_id = s.id
           WHERE s.is_active AND tsm.mapel_id = $1
           ORDER BY s.id DESC LIMIT 1`,
          [mapelId]
        );
        if (targetSession.rows[0]) {
          const sessionId = targetSession.rows[0].id;
          const membership = await client.query(
            'SELECT 1 FROM tryout_session_questions WHERE session_id = $1 AND question_id = $2',
            [sessionId, id]
          );
          if (!membership.rows[0]) {
            await client.query(
              `INSERT INTO tryout_session_questions (session_id, question_id, position)
               SELECT $1, $2, coalesce(max(position) + 1, 0)
               FROM tryout_session_questions WHERE session_id = $1`,
              [sessionId, id]
            );
          }
        }
      }

      const effectiveQuestionType = changes.question_type ?? current.question_type;
      if (effectiveQuestionType === 'true_false') {
        if (current.question_type === 'true_false_single') {
          await client.query('DELETE FROM answer_keys WHERE question_id = $1', [id]);
          await client.query('DELETE FROM question_options WHERE question_id = $1', [id]);
        }
        if (changes.statements !== undefined) {
          await replaceStatements(client, id, changes.statements);
        }
      } else if (current.question_type === 'true_false') {
        await client.query('DELETE FROM question_statements WHERE question_id = $1', [id]);
      }

      if (effectiveQuestionType !== 'true_false'
        && (changes.options !== undefined || changes.correct_keys !== undefined
          || changes.answer_text !== undefined || changes.explanation !== undefined)) {
        const previousKey = await client.query(
          'SELECT correct_option_id, answer_text, explanation FROM answer_keys WHERE question_id = $1', [id]
        );

        if (changes.options !== undefined) {
          await client.query('DELETE FROM answer_keys WHERE question_id = $1', [id]);
          await client.query('DELETE FROM question_options WHERE question_id = $1', [id]);
          for (const option of changes.options) {
            await client.query(
              `INSERT INTO question_options (question_id, option_key, content, is_correct, position)
               VALUES ($1, $2, $3, $4, $5)`,
              [id, option.key, option.content, option.is_correct, option.position]
            );
          }
        }

        let correctOptionId = changes.correct_keys !== undefined
          ? null
          : previousKey.rows[0]?.correct_option_id ?? null;
        if (changes.correct_keys !== undefined) {
          const keys = changes.correct_keys;
          if (keys.length) {
            const optionsResult = await client.query(
              `SELECT id, option_key FROM question_options
               WHERE question_id = $1 AND option_key = ANY($2::text[])`,
              [id, keys]
            );
            const foundKeys = optionsResult.rows.map((option) => option.option_key);
            for (const key of keys) {
              if (!foundKeys.includes(key)) {
                throw new ApiError('VALIDATION_ERROR', `Opsi jawaban ${key} tidak ditemukan`);
              }
            }
            correctOptionId = optionsResult.rows.find((option) => option.option_key === keys[0])?.id ?? null;
          }
          await client.query(
            'UPDATE question_options SET is_correct = option_key = ANY($2::text[]) WHERE question_id = $1',
            [id, keys]
          );
        }

        const answerText = changes.answer_text !== undefined
          ? changes.answer_text
          : previousKey.rows[0]?.answer_text ?? null;
        const explanation = changes.explanation !== undefined
          ? changes.explanation
          : previousKey.rows[0]?.explanation ?? null;
        await client.query(
          `INSERT INTO answer_keys (question_id, correct_option_id, answer_text, explanation)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (question_id) DO UPDATE SET
             correct_option_id = EXCLUDED.correct_option_id,
             answer_text = EXCLUDED.answer_text,
             explanation = EXCLUDED.explanation,
             updated_at = now()`,
          [id, correctOptionId, answerText, explanation]
        );
      }

      const fresh = await client.query(`${QUESTION_SELECT} WHERE q.id = $1`, [id]);
      if (!fresh.rows[0]) throw new ApiError('NOT_FOUND', 'Soal tidak ditemukan', 404);
      return fresh.rows[0];
    });

    if (image && current.image_url && current.image_url !== image.url) {
      await removeQuestionImageByUrl(current.image_url);
    }
    await logAudit(req, 'question.update', 'question', question.id, {});
    res.json({ ok: true, data: { question }, meta: nowMeta() });
  } catch (error) {
    if (image) await removeQuestionImage(image);
    throw error;
  }
}));

router.delete('/questions/:id', authorizeAny('questions.delete', 'questions.write'), asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await query(
    `UPDATE questions SET status = 'archived' WHERE id = $1 RETURNING id, status`, [id]
  );
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Soal tidak ditemukan', 404);
  await logAudit(req, 'question.archive', 'question', id, {});
  res.json({ ok: true, data: { question: rows[0] }, meta: nowMeta() });
}));

router.put('/questions/:id/answer-key', authorize('questions.review'), asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const found = await query('SELECT question_type FROM questions WHERE id = $1', [id]);
  if (!found.rows[0]) throw new ApiError('NOT_FOUND', 'Soal tidak ditemukan', 404);
  const questionType = found.rows[0].question_type;
  if (questionType === 'true_false') {
    throw new ApiError('VALIDATION_ERROR', 'Kunci soal Benar/Salah diubah lewat field statements pada endpoint questions');
  }
  const data = validateAnswerKey(req.body, questionType);

  const answerKey = await withTransaction(async (client) => {
    if (questionType === 'multiple_choice' && data.correct_keys.length
      && data.correct_keys.length !== 1) {
      throw new ApiError('VALIDATION_ERROR', 'Harus tepat satu opsi yang benar');
    }
    const options = await client.query(
      `SELECT id, option_key FROM question_options
       WHERE question_id = $1 AND option_key = ANY($2::text[])`,
      [id, data.correct_keys]
    );
    const foundKeys = options.rows.map((option) => option.option_key);
    for (const key of data.correct_keys) {
      if (!foundKeys.includes(key)) {
        throw new ApiError('VALIDATION_ERROR', `Opsi jawaban ${key} tidak ditemukan`);
      }
    }
    const correctOptionId = options.rows.find((option) => option.option_key === data.correct_key)?.id ?? null;

    await client.query(
      'UPDATE question_options SET is_correct = option_key = ANY($2::text[]) WHERE question_id = $1',
      [id, data.correct_keys]
    );

    const { rows } = await client.query(
      `INSERT INTO answer_keys (question_id, correct_option_id, answer_text, explanation)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (question_id) DO UPDATE SET
         correct_option_id = EXCLUDED.correct_option_id,
         answer_text = EXCLUDED.answer_text,
         explanation = EXCLUDED.explanation,
         updated_at = now()
       RETURNING id, question_id, correct_option_id, answer_text, explanation`,
      [id, correctOptionId, data.answer_text, data.explanation]
    );
    return { ...rows[0], correct_keys: data.correct_keys };
  });

  res.json({ ok: true, data: { answer_key: answerKey }, meta: nowMeta() });
}));


router.get('/sources', authorize('questions.read'), asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT qs.id, st.code AS type, qs.label, qs.original_filename, qs.mime_type,
            qs.external_ref, qs.collected_at, qs.created_at,
            (SELECT count(*) FROM questions q WHERE q.source_id = qs.id) AS question_count
     FROM question_sources qs
     JOIN source_types st ON st.id = qs.type_id
     ORDER BY qs.id DESC LIMIT 100`
  );
  res.json({ ok: true, data: { sources: rows }, meta: nowMeta() });
}));

router.post('/import', authorizeAny('questions.create', 'questions.write'), importUpload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError('VALIDATION_ERROR', 'Impor soal wajib berupa file CSV atau XLSX');
  }
  const forbiddenFields = ['content', 'questions', 'format', 'filename', 'mime_type'];
  if (forbiddenFields.some((field) => req.body?.[field] !== undefined)) {
    throw new ApiError('VALIDATION_ERROR', 'Payload impor tidak diterima; gunakan file CSV atau XLSX');
  }

  const sourceInput = req.body?.source ?? {
    label: req.body?.label,
    external_ref: req.body?.external_ref,
    collected_from: req.body?.collected_from,
    metadata: req.body?.metadata
  };
  const filename = req.file.originalname;
  const mimeType = req.file.mimetype;
  const questions = await parseQuestions(req.file.buffer, filename);

  const result = await withTransaction(async (client) => {
    const source = await client.query(
      `INSERT INTO question_sources
         (type_id, label, original_filename, mime_type, external_ref, collected_from, collected_at, metadata)
       VALUES ((SELECT id FROM source_types WHERE code = $1), $2, $3, $4, $5, $6, NULL, $7::jsonb)
       RETURNING id`,
      ['file_upload',
        sourceInput.label ?? filename,
        filename,
        mimeType,
        sourceInput.external_ref ?? null,
        sourceInput.collected_from ?? null,
        JSON.stringify(sourceInput.metadata ?? {})]
    );

    const sourceId = source.rows[0].id;
    const ids = [];
    for (const question of questions) {
      const inserted = await insertQuestion(client, question, sourceId);
      ids.push(inserted.id);
    }
    return { sourceId, ids };
  });

  await logAudit(req, 'question.import', 'question_source', result.sourceId, { created: result.ids.length });
  res.status(201).json({
    ok: true,
    data: { source_id: result.sourceId, created: result.ids.length, question_ids: result.ids },
    meta: nowMeta()
  });
}));
