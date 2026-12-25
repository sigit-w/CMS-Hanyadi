import crypto from 'node:crypto';
import { Router } from 'express';
import { pool, databaseIsUp } from './db.js';
import { ApiError, asyncHandler, parseId } from './errors.js';
import { requireTryoutSession } from './auth.js';
import { gradeAnswer, gradeStatements } from './grading.js';

export const router = Router();

const SUBMISSION_VERSION = 'v1';
const nowMeta = () => ({ ts: new Date().toISOString() });

function assignmentOwnerId(auth) {
  return auth.accountType === 'participant' ? auth.participantId : auth.userId;
}

function requestedSessionId(req) {
  const values = [req.query?.session_id, req.body?.session_id]
    .filter((value) => value !== undefined && value !== null && value !== '');
  if (!values.length) return null;
  const ids = values.map((value) => parseId(value));
  if (new Set(ids).size > 1) {
    throw new ApiError('VALIDATION_ERROR', 'session_id tidak konsisten');
  }
  return ids[0];
}

function timestamp(value) {
  if (value === null || value === undefined) return null;
  const time = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function minDeadline(...values) {
  const times = values.map(timestamp).filter((value) => value !== null);
  return times.length ? new Date(Math.min(...times)).toISOString() : null;
}

function effectiveDeadlineAt(attempt, session) {
  return minDeadline(attempt?.deadline_at, session?.event_ends_at);
}

function assertEventOpen(session) {
  if (session?.event_open === false) {
    throw new ApiError('GONE', 'Batas akhir tryout telah terlampaui', 410);
  }
}

async function assertPasswordChanged(auth) {
  if (auth.accountType !== 'participant') return;
  const { rows } = await pool.query(
    'SELECT must_change_password FROM tryout_participants WHERE id = $1 LIMIT 1',
    [auth.participantId]
  );
  if (rows[0]?.must_change_password) {
    throw new ApiError('PASSWORD_CHANGE_REQUIRED', 'Password harus diganti terlebih dahulu', 403);
  }
}

async function resolvePresentationSession(auth, requestedId = null, client = pool) {
  if (auth.accountType === 'participant') {
    if (!auth.tryoutEventId) {
      throw new ApiError('FORBIDDEN', 'Tryout tidak terikat pada akun ini', 403);
    }
    const sessionId = auth.tryoutSessionId;
    if (!sessionId) {
      throw new ApiError('FORBIDDEN', 'Sesi tidak terikat pada tryout tertentu', 403);
    }
    if (requestedId && Number(requestedId) !== Number(sessionId)) {
      throw new ApiError('FORBIDDEN', 'Tautan tryout hanya membuka sesi yang dituju', 403);
    }
    const { rows } = await client.query(
      `SELECT s.id, s.name, s.slug, s.event_id, s.start_at, s.end_at, s.is_active,
              s.cbt_enabled, s.cbt_duration_minutes, s.cbt_shuffle_questions,
              s.cbt_shuffle_options, s.cbt_require_fullscreen, s.cbt_max_violations,
              s.result_visibility, s.result_release_at,
              e.name AS event_name, e.slug AS event_slug,
              e.starts_at AS event_starts_at, e.ends_at AS event_ends_at,
              public.tryout_event_is_open(e.id) AS event_open,
              public.tryout_event_status(e.id) AS event_status
         FROM tryout_sessions s
         JOIN tryout_events e ON e.id = s.event_id
         JOIN tryout_session_participants p
           ON p.session_id = s.id AND p.participant_id = $2
        WHERE s.id = $1 AND s.event_id = $3
        LIMIT 1`,
      [sessionId, auth.participantId, auth.tryoutEventId]
    );
    const session = rows[0];
    if (!session) {
      if (requestedId) throw new ApiError('FORBIDDEN', 'Sesi tidak tersedia untuk akun ini', 403);
      throw new ApiError('FORBIDDEN', 'Tryout yang terikat tidak ditemukan', 403);
    }
    return session;
  }

  const { rows } = await client.query(
    `SELECT s.id, s.name, s.slug, s.event_id, s.start_at, s.end_at, s.is_active,
            s.cbt_enabled, s.cbt_duration_minutes, s.cbt_shuffle_questions,
            s.cbt_shuffle_options, s.cbt_require_fullscreen, s.cbt_max_violations,
            s.result_visibility, s.result_release_at,
            e.name AS event_name, e.slug AS event_slug,
            e.starts_at AS event_starts_at, e.ends_at AS event_ends_at,
            public.tryout_event_is_open(e.id) AS event_open,
            public.tryout_event_status(e.id) AS event_status,
            EXISTS (SELECT 1 FROM tryout_session_participants p
                    WHERE p.session_id = s.id) AS has_participants,
            EXISTS (SELECT 1 FROM tryout_session_participants p
                    WHERE p.session_id = s.id AND p.participant_id = $2) AS is_participant
       FROM tryout_sessions s
       LEFT JOIN tryout_events e ON e.id = s.event_id
      WHERE ($1::bigint IS NOT NULL AND s.id = $1)
         OR ($1::bigint IS NULL AND s.is_active)
      ORDER BY s.id DESC
      LIMIT 1`,
    [requestedId, assignmentOwnerId(auth)]
  );
  const session = rows[0];
  if (!session) throw new ApiError('FORBIDDEN', 'Tidak ada sesi tryout aktif', 403);
  if (session.has_participants && !session.is_participant) {
    throw new ApiError('FORBIDDEN', 'Akun tidak terdaftar sebagai peserta tryout aktif', 403);
  }
  return session;
}

async function assertQuestionAssigned(session, questionId, client = pool) {
  const { rows } = await client.query(
    `SELECT
       EXISTS (SELECT 1 FROM tryout_session_questions tq
               WHERE tq.session_id = s.id) AS has_questions,
       EXISTS (SELECT 1 FROM tryout_session_questions tq
               WHERE tq.session_id = s.id AND tq.question_id = $2) AS has_question
      FROM tryout_sessions s
     WHERE s.id = $1`,
    [session.id, questionId]
  );
  if (rows[0]?.has_questions && !rows[0].has_question) {
    throw new ApiError('FORBIDDEN', 'Soal tidak termasuk daftar tryout aktif', 403);
  }
}

async function resolveQuestionSession(auth, requestedId) {
  if (auth.accountType !== 'user' || requestedId !== null) {
    return resolvePresentationSession(auth, requestedId);
  }
  try {
    return await resolvePresentationSession(auth, null);
  } catch (error) {
    if (error.code === 'FORBIDDEN' && error.message === 'Tidak ada sesi tryout aktif') {
      return { id: null, cbt_enabled: false, event_open: null };
    }
    throw error;
  }
}

async function approvedQuestion(id, client = pool) {
  const { rows } = await client.query(
    `SELECT q.id, q.stem, q.image_url, q.question_type, q.difficulty, q.stimulus,
            ak.answer_text, ak.explanation,
            (SELECT o.option_key FROM question_options o WHERE o.id = ak.correct_option_id) AS correct_option_key,
             (SELECT coalesce(jsonb_agg(o.option_key ORDER BY o.position) FILTER (WHERE o.is_correct), '[]'::jsonb)
              FROM question_options o WHERE o.question_id = q.id) AS correct_keys,
             (SELECT coalesce(jsonb_agg(jsonb_build_object(
                'id', s.id, 'position', s.position,
                'statement_text', s.statement_text,
                'is_correct', s.is_correct, 'explanation', s.explanation
              ) ORDER BY s.position), '[]'::jsonb)
              FROM question_statements s WHERE s.question_id = q.id) AS statements
      FROM questions q

     LEFT JOIN answer_keys ak ON ak.question_id = q.id
     WHERE q.id = $1 AND q.status = 'approved'`,
    [id]
  );
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Soal approved tidak ditemukan', 404);
  return rows[0];
}

async function questionOptions(id, seed = null, shuffle = false, client = pool) {
  const { rows } = await client.query(
    `SELECT option_key, content FROM question_options WHERE question_id = $1 ORDER BY position`,
    [id]
  );
  const ordered = shuffle && seed ? seededItems(rows, seed, `options:${id}`) : rows;
  return ordered.map((option, index) => ({
    key: option.option_key,
    label: String.fromCharCode(65 + index),
    content: option.content
  }));
}

function publicStatements(question, seed = null, shuffle = false) {
  if (question.question_type !== 'true_false') return [];
  const source = question.statements ?? [];
  const ordered = shuffle && seed ? seededItems(source, seed, `statements:${question.id}`) : source;
  return ordered.map((statement, index) => ({
    id: statement.id,
    position: shuffle && seed ? index + 1 : statement.position,
    text: statement.statement_text
  }));
}

function hashSeed(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededItems(items, seed, salt) {
  const ordered = [...items];
  let state = hashSeed(`${seed}:${salt}`);
  const random = () => {
    state += 0x6d2b79f5;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  for (let index = ordered.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [ordered[index], ordered[swap]] = [ordered[swap], ordered[index]];
  }
  return ordered;
}

function deadlineFrom(startedAt, durationMinutes) {
  return new Date(Date.parse(startedAt) + durationMinutes * 60000).toISOString();
}

function cbtSettings(session) {
  return {
    cbt_enabled: session.cbt_enabled,
    cbt_duration_minutes: session.cbt_duration_minutes,
    cbt_shuffle_questions: session.cbt_shuffle_questions,
    cbt_shuffle_options: session.cbt_shuffle_options,
    cbt_require_fullscreen: session.cbt_require_fullscreen,
    cbt_max_violations: session.cbt_max_violations
  };
}

async function loadCbtSession(auth, requestedId = null, client = pool) {
  const session = await resolvePresentationSession(auth, requestedId, client);
  if (!session.cbt_enabled) throw new ApiError('CONFLICT', 'Tryout ini tidak menggunakan mode CBT', 409);
  return session;
}

async function findAttempt(auth, sessionId, client = pool) {
  const { rows } = await client.query(
    `SELECT * FROM tryout_attempts WHERE session_id = $1 AND participant_id = $2`,
    [sessionId, auth.participantId]
  );
  return rows[0] ?? null;
}

async function assertAttemptOpen(attempt, session) {
  if (attempt.status !== 'in_progress') {
    throw new ApiError('CONFLICT', 'Attempt sudah ditutup', 409);
  }
  const deadline = effectiveDeadlineAt(attempt, session);
  if (deadline && Date.now() > Date.parse(deadline)) {
    const storedDeadline = timestamp(attempt.deadline_at);
    if (storedDeadline !== null && Date.now() > storedDeadline) {
      await pool.query(
        `UPDATE tryout_attempts SET status = 'expired', updated_at = now() WHERE id = $1`,
        [attempt.id]
      );
      attempt.status = 'expired';
    }
    throw new ApiError('GONE', 'Waktu pengerjaan habis', 410);
  }
}

async function sessionQuestions(sessionId, client = pool) {
  const { rows } = await client.query(
    `SELECT tq.question_id
       FROM tryout_session_questions tq
       JOIN questions q ON q.id = tq.question_id
      WHERE tq.session_id = $1 AND q.status = 'approved'
      ORDER BY tq.position, tq.question_id`,
    [sessionId]
  );
  return rows;
}

function validateDraft(question, payload) {
  if (question.question_type === 'true_false') {
    const answers = payload?.answers;
    if (!Array.isArray(answers)) {
      throw new ApiError('VALIDATION_ERROR', 'answers wajib berupa array pernyataan');
    }
    const statements = new Map((question.statements ?? []).map((item) => [String(item.id), item]));
    const seen = new Set();
    return answers.map((answer) => {
      const id = String(answer?.statement_id ?? answer?.id ?? '');
      const statement = statements.get(id);
      if (!statement || seen.has(id)) {
        throw new ApiError('VALIDATION_ERROR', 'Jawaban pernyataan tidak valid');
      }
      seen.add(id);
      const raw = answer.value;
      let value;
      if (typeof raw === 'boolean') value = raw;
      else if (typeof raw === 'string' && ['true', 'false'].includes(raw.toLowerCase())) {
        value = raw.toLowerCase() === 'true';
      } else {
        throw new ApiError('VALIDATION_ERROR', 'Nilai pernyataan harus Benar atau Salah');
      }
      return { statement_id: statement.id, value };
    });
  }
  const rawAnswer = payload?.answer;
  const answer = (Array.isArray(rawAnswer) ? rawAnswer : String(rawAnswer ?? '').split(','))
    .map((key) => String(key).trim().toUpperCase())
    .filter(Boolean);
  return { answer, answer_text: String(payload?.answer_text ?? '').trim() };
}

function gradeDraft(question, draft) {
  if (question.question_type === 'true_false') {
    const byId = new Map((question.statements ?? []).map((item) => [String(item.id), item]));
    const details = (draft ?? []).map((item) => ({
      statement_id: item.statement_id,
      value: item.value,
      is_correct: item.value === byId.get(String(item.statement_id))?.is_correct
    }));
    const correct = details.length === (question.statements ?? []).length
      && details.every((item) => item.is_correct);
    const explanations = details
      .filter((item) => !item.is_correct)
      .map((item) => byId.get(String(item.statement_id))?.explanation)
      .filter(Boolean);
    return {
      correct,
      answerValue: JSON.stringify(details.map((item) => ({ statement_id: item.statement_id, value: item.value }))),
      explanation: explanations.length ? explanations.join(' ') : question.explanation ?? null,
      statementGrades: details,
      gradingStatus: 'auto'
    };
  }
  const answer = Array.isArray(draft?.answer) ? draft.answer : [];
  const answerText = String(draft?.answer_text ?? '').trim();
  return {
    correct: gradeAnswer(
      { correct_keys: question.correct_keys?.length ? question.correct_keys
          : (question.correct_option_key ? [question.correct_option_key] : []),
        answer_text: question.answer_text },
      { answer, answer_text: answerText }
    ),
    answerValue: answer.length ? answer.join(',') : answerText || null,
    explanation: question.explanation ?? null,
    statementGrades: null,
    gradingStatus: question.question_type === 'essay' ? 'pending' : 'auto'
  };
}

function gradeSubmissionPayload(question, payload) {
  if (question.question_type === 'true_false') {
    const graded = gradeStatements(question.statements ?? [], payload?.answers);
    if (!graded) throw new ApiError('VALIDATION_ERROR', 'Jawaban pernyataan tidak valid');
    const statementGrades = graded.details;
    const wrongExplanations = statementGrades
      .map((detail) => {
        const statement = (question.statements ?? []).find((item) => String(item.id) === String(detail.statement_id));
        return detail.is_correct ? null : statement?.explanation;
      })
      .filter(Boolean);
    return {
      correct: graded.correct,
      answerValue: JSON.stringify(statementGrades.map((detail) => ({
        statement_id: detail.statement_id,
        value: detail.value
      }))),
      explanation: wrongExplanations.length
        ? wrongExplanations.join(' ')
        : question.explanation ?? null,
      statementGrades,
      gradingStatus: 'auto'
    };
  }
  const rawAnswer = payload?.answer;
  const answers = (Array.isArray(rawAnswer) ? rawAnswer : String(rawAnswer ?? '').split(','))
    .map((key) => String(key).trim().toUpperCase())
    .filter(Boolean);
  const answerText = String(payload?.answer_text ?? '').trim();
  const correctKeys = question.correct_keys?.length
    ? question.correct_keys
    : (question.correct_option_key ? [question.correct_option_key] : []);
  return {
    correct: gradeAnswer(
      { correct_keys: correctKeys, answer_text: question.answer_text },
      { answer: answers, answer_text: answerText }
    ),
    answerValue: answers.length ? answers.join(',') : answerText || null,
    explanation: question.explanation ?? null,
    statementGrades: null,
    gradingStatus: question.question_type === 'essay' ? 'pending' : 'auto'
  };
}

async function writeSubmission(client, ownerId, isParticipant, sessionId, questionId, graded) {
  const submitted = await client.query(
    `INSERT INTO tryout_submissions (${isParticipant ? 'participant_id' : 'user_id'},
                                     question_id, session_id, version, answer, is_correct, explanation, grading_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (${isParticipant ? 'participant_id' : 'user_id'}, question_id, version)
     ${isParticipant ? 'WHERE participant_id IS NOT NULL' : ''} DO UPDATE SET
       session_id = EXCLUDED.session_id,
       answer = EXCLUDED.answer,
       is_correct = EXCLUDED.is_correct,
       explanation = EXCLUDED.explanation,
       grading_status = EXCLUDED.grading_status,
       graded_by = NULL,
       graded_at = NULL,
       grade_note = NULL,
       updated_at = now()
     RETURNING id, question_id, updated_at`,
    [ownerId, questionId, sessionId, SUBMISSION_VERSION, graded.answerValue, graded.correct, graded.explanation, graded.gradingStatus ?? 'auto']
  );
  if (graded.statementGrades) {
    const submissionId = submitted.rows[0].id;
    await client.query('DELETE FROM submission_statement_answers WHERE submission_id = $1', [submissionId]);
    for (const detail of graded.statementGrades) {
      await client.query(
        `INSERT INTO submission_statement_answers (submission_id, statement_id, answer, is_correct)
         VALUES ($1, $2, $3, $4)`,
        [submissionId, detail.statement_id, detail.value, detail.is_correct]
      );
    }
  }
  return submitted.rows[0];
}

async function attemptPayload(attempt, session) {
  const rows = await sessionQuestions(session.id);
  let questionIds = rows.map((row) => Number(row.question_id));
  if (session.cbt_shuffle_questions) {
    questionIds = seededItems(questionIds, attempt.seed, 'questions');
  }
  const questions = await Promise.all(questionIds.map(async (questionId, index) => {
    const question = await approvedQuestion(questionId);
    return {
      position: index + 1,
      question_id: questionId,
      stem: question.stem,
      stimulus: question.stimulus,
      image_url: question.image_url,
      question_type: question.question_type,
      difficulty: question.difficulty,
      options: await questionOptions(questionId, attempt.seed, session.cbt_shuffle_options),
      statements: publicStatements(question, attempt.seed, session.cbt_shuffle_options)
    };
  }));
  const [drafts, flags] = await Promise.all([
    pool.query('SELECT question_id, answer FROM tryout_cbt_drafts WHERE attempt_id = $1', [attempt.id]),
    pool.query('SELECT question_id FROM tryout_cbt_flags WHERE attempt_id = $1 AND flagged = true', [attempt.id])
  ]);
  const answers = {};
  for (const draft of drafts.rows) answers[String(draft.question_id)] = draft.answer;
  const deadlineAt = effectiveDeadlineAt(attempt, session);
  return {
    attempt: {
      id: attempt.id,
      session_id: attempt.session_id,
      status: attempt.status,
      started_at: attempt.started_at,
      deadline_at: deadlineAt ?? attempt.deadline_at,
      effective_deadline_at: deadlineAt,
      submitted_at: attempt.submitted_at,
      violation_count: attempt.violation_count,
      ...cbtSettings(session)
    },
    questions,
    answers,
    flags: flags.rows.map((flag) => String(flag.question_id))
  };
}

async function beginAttempt(auth, requestedId = null) {
  await assertPasswordChanged(auth);
  const session = await loadCbtSession(auth, requestedId);
  assertEventOpen(session);
  let attempt = await findAttempt(auth, session.id);
  if (!attempt) {
    const baseDeadline = deadlineFrom(new Date().toISOString(), session.cbt_duration_minutes);
    const deadlineAt = minDeadline(baseDeadline, session.event_ends_at) ?? baseDeadline;
    const inserted = await pool.query(
      `INSERT INTO tryout_attempts (session_id, participant_id, seed, started_at, deadline_at)
       VALUES ($1, $2, $3, now(), $4)
       RETURNING *`,
      [session.id, auth.participantId, crypto.randomUUID(), deadlineAt]
    );
    attempt = inserted.rows[0];
  } else if (attempt.status === 'in_progress') {
    await assertAttemptOpen(attempt, session);
  }
  return { attempt, session };
}

async function activeAttempt(auth, requestedId = null) {
  const session = await loadCbtSession(auth, requestedId);
  assertEventOpen(session);
  const attempt = await findAttempt(auth, session.id);
  if (!attempt) throw new ApiError('NOT_FOUND', 'Attempt CBT tidak ditemukan', 404);
  await assertAttemptOpen(attempt, session);
  return { attempt, session };
}

async function finalizeAttempt(attempt, session) {
  await assertAttemptOpen(attempt, session);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const freshResult = await client.query(
      'SELECT * FROM tryout_attempts WHERE id = $1 FOR UPDATE',
      [attempt.id]
    );
    const fresh = freshResult.rows[0];
    if (!fresh) throw new ApiError('NOT_FOUND', 'Attempt CBT tidak ditemukan', 404);
    if (fresh.status !== 'in_progress') {
      await client.query('COMMIT');
      return fresh;
    }
    const freshDeadline = effectiveDeadlineAt(fresh, session);
    if (freshDeadline && Date.now() > Date.parse(freshDeadline)) {
      const storedDeadline = timestamp(fresh.deadline_at);
      if (storedDeadline !== null && Date.now() > storedDeadline) {
        await client.query(
          `UPDATE tryout_attempts SET status = 'expired', updated_at = now() WHERE id = $1`,
          [fresh.id]
        );
      }
      await client.query('COMMIT');
      throw new ApiError('GONE', 'Waktu pengerjaan habis', 410);
    }
    const [draftRows, questionRows] = await Promise.all([
      client.query('SELECT question_id, answer FROM tryout_cbt_drafts WHERE attempt_id = $1', [fresh.id]),
      sessionQuestions(fresh.session_id, client)
    ]);
    const drafts = new Map(draftRows.rows.map((row) => [Number(row.question_id), row.answer]));
    for (const row of questionRows) {
      const questionId = Number(row.question_id);
      const question = await approvedQuestion(questionId, client);
      const draft = drafts.get(questionId)
        ?? (question.question_type === 'true_false' ? [] : { answer: [], answer_text: '' });
      await writeSubmission(client, fresh.participant_id, true, fresh.session_id, questionId, gradeDraft(question, draft));
    }
    const updated = await client.query(
      `UPDATE tryout_attempts
          SET status = 'submitted', submitted_at = now(), updated_at = now()
        WHERE id = $1 RETURNING *`,
      [fresh.id]
    );
    await client.query('COMMIT');
    return updated.rows[0];
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

router.get('/health', asyncHandler(async (req, res) => {
  const up = await databaseIsUp();
  res.status(up ? 200 : 503).json({
    ok: up,
    service: 'presentation',
    database: up ? 'up' : 'down',
    meta: nowMeta()
  });
}));

router.get('/api/v1/presentation/sessions', requireTryoutSession(), asyncHandler(async (req, res) => {
  if (req.auth.accountType !== 'participant' || !req.auth.tryoutEventId) {
    throw new ApiError('FORBIDDEN', 'Daftar sesi hanya untuk peserta tryout', 403);
  }
  const { rows } = await pool.query(
    `SELECT s.id, s.name, s.slug, s.event_id, s.start_at, s.end_at,
            s.cbt_enabled, s.cbt_duration_minutes, s.cbt_shuffle_questions,
            s.cbt_shuffle_options, s.cbt_require_fullscreen, s.cbt_max_violations,
            public.tryout_event_status($1::bigint) AS status,
            coalesce(
              (SELECT m.code FROM tryout_session_mapels tsm
                JOIN mapels m ON m.id = tsm.mapel_id
               WHERE tsm.session_id = s.id ORDER BY m.code LIMIT 1),
              (SELECT m.code FROM mapels m WHERE m.id = s.mapel_id)
            ) AS mapel_code,
            CASE
              WHEN s.cbt_enabled THEN EXISTS (
                SELECT 1 FROM tryout_attempts a
                WHERE a.session_id = s.id AND a.participant_id = $2
                  AND a.status = 'submitted'
              )
              ELSE EXISTS (
                SELECT 1 FROM tryout_session_questions tq
                WHERE tq.session_id = s.id
              ) AND NOT EXISTS (
                SELECT 1 FROM tryout_session_questions tq
                WHERE tq.session_id = s.id
                  AND NOT EXISTS (
                    SELECT 1 FROM tryout_submissions sub
                    WHERE sub.session_id = s.id AND sub.participant_id = $2
                      AND sub.version = 'v1' AND sub.question_id = tq.question_id
                  )
              )
            END AS completed
       FROM tryout_sessions s
       WHERE s.event_id = $1
         AND s.id = $3
         AND EXISTS (
           SELECT 1 FROM tryout_session_participants p
           WHERE p.session_id = s.id AND p.participant_id = $2
         )
       ORDER BY s.start_at, s.id`,
    [req.auth.tryoutEventId, req.auth.participantId, req.auth.tryoutSessionId]
  );
  res.json({
    ok: true,
    data: {
      sessions: rows.map((session) => ({
        id: Number(session.id),
        tryout_event_id: Number(session.event_id),
        name: session.name,
        slug: session.slug,
        mapel_code: session.mapel_code,
        status: session.status,
        start_at: session.start_at,
        end_at: session.end_at,
        cbt_enabled: session.cbt_enabled,
        cbt_duration_minutes: session.cbt_duration_minutes,
        cbt_shuffle_questions: session.cbt_shuffle_questions,
        cbt_shuffle_options: session.cbt_shuffle_options,
        cbt_require_fullscreen: session.cbt_require_fullscreen,
        cbt_max_violations: session.cbt_max_violations,
        completed: Boolean(session.completed),
        submitted: Boolean(session.completed)
      }))
    },
    meta: nowMeta()
  });
}));

router.get('/api/v1/presentation/questions', requireTryoutSession(), asyncHandler(async (req, res) => {
  const session = await resolvePresentationSession(req.auth, requestedSessionId(req));
  assertEventOpen(session);
  const assigned = await sessionQuestions(session.id);
  const questions = await Promise.all(assigned.map(async (row) => {
    const questionId = Number(row.question_id);
    const question = await approvedQuestion(questionId);
    return {
      id: questionId,
      question_id: questionId,
      stem: question.stem,
      stimulus: question.stimulus,
      image_url: question.image_url,
      question_type: question.question_type,
      difficulty: question.difficulty,
      options: await questionOptions(questionId),
      statements: publicStatements(question)
    };
  }));
  res.json({ ok: true, data: { questions }, meta: nowMeta() });
}));

router.post('/api/v1/presentation/attempts/submit-all', requireTryoutSession(), asyncHandler(async (req, res) => {
  const rawAnswers = req.body?.answers;
  if (!Array.isArray(rawAnswers) || rawAnswers.length > 200) {
    throw new ApiError('VALIDATION_ERROR', 'answers wajib berupa array maksimal 200 entri');
  }
  const seen = new Set();
  const answers = rawAnswers.map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new ApiError('VALIDATION_ERROR', 'Setiap jawaban wajib berupa objek');
    }
    const questionId = parseId(entry.question_id);
    if (seen.has(questionId)) {
      throw new ApiError('VALIDATION_ERROR', 'question_id tidak boleh duplikat');
    }
    seen.add(questionId);
    return { questionId, payload: entry };
  });

  await assertPasswordChanged(req.auth);
  const session = await resolvePresentationSession(req.auth, requestedSessionId(req));
  assertEventOpen(session);
  if (session.cbt_enabled) {
    throw new ApiError('CONFLICT', 'Submit-all tidak tersedia untuk sesi CBT; gunakan finalize attempt', 409);
  }

  const isParticipant = req.auth.accountType === 'participant';
  const ownerId = assignmentOwnerId(req.auth);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const { questionId, payload } of answers) {
      const assigned = await client.query(
        'SELECT 1 FROM tryout_session_questions WHERE session_id = $1 AND question_id = $2',
        [session.id, questionId]
      );
      if (!assigned.rowCount) {
        throw new ApiError('FORBIDDEN', 'Soal tidak termasuk daftar tryout aktif', 403);
      }
      const question = await approvedQuestion(questionId, client);
      await writeSubmission(
        client, ownerId, isParticipant, session.id, questionId,
        gradeSubmissionPayload(question, payload)
      );
    }
    // Draft server sesi ini tidak lagi diperlukan setelah submit resmi (ADR-046).
    await client.query(
      'DELETE FROM tryout_answer_drafts WHERE owner_id = $1 AND session_id = $2',
      [ownerId, session.id]
    );
    await client.query('COMMIT');
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
  }

  res.json({
    ok: true,
    data: { submitted_count: answers.length, submitted_at: new Date().toISOString() },
    meta: nowMeta()
  });
}));

router.get('/api/v1/presentation/questions/:id', requireTryoutSession(), asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const session = await resolveQuestionSession(req.auth, requestedSessionId(req));
  assertEventOpen(session);
  await assertQuestionAssigned(session, id);
  const question = await approvedQuestion(id);
  const options = await questionOptions(id);

  res.json({
    ok: true,
    data: {
      question_id: id,
      stem: question.stem,
      stimulus: question.stimulus,
      image_url: question.image_url,
      question_type: question.question_type,
      difficulty: question.difficulty,
      options,
      statements: publicStatements(question),
      rendered_at: new Date().toISOString()
    },
    meta: nowMeta()
  });
}));

router.post('/api/v1/presentation/questions/:id/submit', requireTryoutSession(), asyncHandler(async (req, res) => {
  await assertPasswordChanged(req.auth);
  const id = parseId(req.params.id);
  const session = await resolveQuestionSession(req.auth, requestedSessionId(req));
  assertEventOpen(session);
  await assertQuestionAssigned(session, id);
  const question = await approvedQuestion(id);

  const graded = gradeSubmissionPayload(question, req.body);
  const { correct, answerValue, explanation, statementGrades, gradingStatus } = graded;

  const isParticipant = req.auth.accountType === 'participant';
  const sessionId = session.id;

  const submitted = await pool.query(
    `INSERT INTO tryout_submissions (${isParticipant ? 'participant_id' : 'user_id'},
                                     question_id, session_id, version, answer, is_correct, explanation, grading_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (${isParticipant ? 'participant_id' : 'user_id'}, question_id, version)
     ${isParticipant ? 'WHERE participant_id IS NOT NULL' : ''} DO UPDATE SET
       session_id = EXCLUDED.session_id,
       answer = EXCLUDED.answer,
       is_correct = EXCLUDED.is_correct,
       explanation = EXCLUDED.explanation,
       grading_status = EXCLUDED.grading_status,
       graded_by = NULL,
       graded_at = NULL,
       grade_note = NULL,
       updated_at = now()
     RETURNING id, question_id, updated_at`,
    [assignmentOwnerId(req.auth), id, sessionId, SUBMISSION_VERSION, answerValue, correct, explanation, gradingStatus ?? 'auto']
  );

  if (statementGrades) {
    const submissionId = submitted.rows[0].id;
    await pool.query('DELETE FROM submission_statement_answers WHERE submission_id = $1', [submissionId]);
    for (const detail of statementGrades) {
      await pool.query(
        `INSERT INTO submission_statement_answers (submission_id, statement_id, answer, is_correct)
         VALUES ($1, $2, $3, $4)`,
        [submissionId, detail.statement_id, detail.value, detail.is_correct]
      );
    }
  }

  res.json({
    ok: true,
    data: {
      submission: {
        id: submitted.rows[0].id,
        question_id: submitted.rows[0].question_id,
        submitted_at: submitted.rows[0].updated_at
      },
      submitted_at: new Date().toISOString()
    },
    meta: nowMeta()
  });
}));

router.post('/api/v1/presentation/cbt/attempt/start', requireTryoutSession(), asyncHandler(async (req, res) => {
  const { attempt, session } = await beginAttempt(req.auth, requestedSessionId(req));
  res.json({ ok: true, data: await attemptPayload(attempt, session), meta: nowMeta() });
}));

router.get('/api/v1/presentation/cbt/attempt', requireTryoutSession(), asyncHandler(async (req, res) => {
  const { attempt, session } = await activeAttempt(req.auth, requestedSessionId(req));
  res.json({ ok: true, data: await attemptPayload(attempt, session), meta: nowMeta() });
}));

router.post('/api/v1/presentation/cbt/attempt/autosave', requireTryoutSession(), asyncHandler(async (req, res) => {
  const { attempt, session } = await activeAttempt(req.auth, requestedSessionId(req));
  const questionId = parseId(req.body?.question_id);
  const assigned = await sessionQuestions(session.id);
  if (!assigned.some((row) => Number(row.question_id) === questionId)) {
    throw new ApiError('FORBIDDEN', 'Soal tidak termasuk daftar tryout ini', 403);
  }
  const question = await approvedQuestion(questionId);
  const draft = validateDraft(question, req.body);
  await pool.query(
    `INSERT INTO tryout_cbt_drafts (attempt_id, question_id, answer, updated_at)
     VALUES ($1, $2, $3::jsonb, now())
     ON CONFLICT (attempt_id, question_id)
     DO UPDATE SET answer = EXCLUDED.answer, updated_at = now()`,
    [attempt.id, questionId, JSON.stringify(draft)]
  );
  res.json({
    ok: true,
    data: { question_id: questionId, saved_at: new Date().toISOString() },
    meta: nowMeta()
  });
}));

// Draft jawaban server untuk sesi non-CBT (Fase 6bd, ADR-046).
router.get('/api/v1/presentation/drafts', requireTryoutSession(), asyncHandler(async (req, res) => {
  await assertPasswordChanged(req.auth);
  const session = await resolvePresentationSession(req.auth, requestedSessionId(req));
  assertEventOpen(session);
  const { rows } = await pool.query(
    `SELECT question_id, answer, saved_value, updated_at
       FROM tryout_answer_drafts
      WHERE owner_id = $1 AND session_id = $2
      ORDER BY question_id`,
    [assignmentOwnerId(req.auth), session.id]
  );
  res.json({
    ok: true,
    data: {
      drafts: rows.map((row) => ({
        question_id: Number(row.question_id),
        payload: row.answer,
        saved_value: row.saved_value,
        updated_at: row.updated_at
      }))
    },
    meta: nowMeta()
  });
}));

router.post('/api/v1/presentation/drafts', requireTryoutSession(), asyncHandler(async (req, res) => {
  await assertPasswordChanged(req.auth);
  const session = await resolvePresentationSession(req.auth, requestedSessionId(req));
  assertEventOpen(session);
  if (session.cbt_enabled) {
    throw new ApiError('CONFLICT', 'Draft non-CBT tidak tersedia untuk sesi CBT; gunakan autosave attempt', 409);
  }
  const entries = req.body?.answers;
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > 100) {
    throw new ApiError('VALIDATION_ERROR', 'answers wajib berupa array 1 sampai 100 entri');
  }
  const assigned = await sessionQuestions(session.id);
  const assignedIds = new Set(assigned.map((row) => Number(row.question_id)));
  const ownerId = assignmentOwnerId(req.auth);
  const seen = new Set();
  let saved = 0;
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new ApiError('VALIDATION_ERROR', 'Setiap draft wajib berupa objek');
    }
    const questionId = parseId(entry.question_id);
    if (seen.has(questionId)) {
      throw new ApiError('VALIDATION_ERROR', 'question_id tidak boleh duplikat');
    }
    seen.add(questionId);
    if (!assignedIds.has(questionId)) {
      throw new ApiError('FORBIDDEN', 'Soal tidak termasuk daftar tryout ini', 403);
    }
    const question = await approvedQuestion(questionId);
    const draft = validateDraft(question, entry);
    const storedPayload = question.question_type === 'true_false' ? { answers: draft } : draft;
    await pool.query(
      `INSERT INTO tryout_answer_drafts (owner_id, session_id, question_id, answer, saved_value, updated_at)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, now())
       ON CONFLICT (owner_id, session_id, question_id)
       DO UPDATE SET answer = EXCLUDED.answer, saved_value = EXCLUDED.saved_value, updated_at = now()`,
      [ownerId, session.id, questionId, JSON.stringify(storedPayload),
       entry.saved_value === undefined ? null : JSON.stringify(entry.saved_value)]
    );
    saved += 1;
  }
  res.json({ ok: true, data: { saved }, meta: nowMeta() });
}));

router.post('/api/v1/presentation/cbt/attempt/flag', requireTryoutSession(), asyncHandler(async (req, res) => {
  const { attempt, session } = await activeAttempt(req.auth, requestedSessionId(req));
  const questionId = parseId(req.body?.question_id);
  const assigned = await sessionQuestions(session.id);
  if (!assigned.some((row) => Number(row.question_id) === questionId)) {
    throw new ApiError('FORBIDDEN', 'Soal tidak termasuk daftar tryout ini', 403);
  }
  const flagged = req.body?.flagged === undefined ? true : Boolean(req.body.flagged);
  if (flagged) {
    await pool.query(
      `INSERT INTO tryout_cbt_flags (attempt_id, question_id, flagged, updated_at)
       VALUES ($1, $2, true, now())
       ON CONFLICT (attempt_id, question_id)
       DO UPDATE SET flagged = true, updated_at = now()`,
      [attempt.id, questionId]
    );
  } else {
    await pool.query(
      'DELETE FROM tryout_cbt_flags WHERE attempt_id = $1 AND question_id = $2',
      [attempt.id, questionId]
    );
  }
  res.json({ ok: true, data: { question_id: questionId, flagged }, meta: nowMeta() });
}));

router.post('/api/v1/presentation/cbt/attempt/violation', requireTryoutSession(), asyncHandler(async (req, res) => {
  const allowedTypes = new Set(['tab_hidden', 'window_blur', 'fullscreen_exit', 'paste']);
  const violationType = String(req.body?.violation_type ?? req.body?.type ?? '');
  if (!allowedTypes.has(violationType)) {
    throw new ApiError('VALIDATION_ERROR', 'Jenis pelanggaran tidak dikenal');
  }
  const { attempt, session } = await activeAttempt(req.auth, requestedSessionId(req));
  const detail = req.body?.detail && typeof req.body.detail === 'object' ? req.body.detail : {};
  await pool.query(
    `INSERT INTO tryout_cbt_violations (attempt_id, violation_type, detail)
     VALUES ($1, $2, $3::jsonb)`,
    [attempt.id, violationType, JSON.stringify(detail)]
  );
  const counted = await pool.query(
    `UPDATE tryout_attempts SET violation_count = violation_count + 1, updated_at = now()
      WHERE id = $1 RETURNING violation_count`,
    [attempt.id]
  );
  const violationCount = counted.rows[0].violation_count;
  let status = attempt.status;
  if (session.cbt_max_violations > 0 && violationCount > session.cbt_max_violations) {
    attempt.violation_count = violationCount;
    const finalized = await finalizeAttempt(attempt, session);
    status = finalized.status;
  }
  res.json({
    ok: true,
    data: {
      type: violationType,
      violation_count: violationCount,
      max_violations: session.cbt_max_violations,
      status,
      limit: session.cbt_max_violations
    },
    meta: nowMeta()
  });
}));

router.post('/api/v1/presentation/cbt/attempt/finalize', requireTryoutSession(), asyncHandler(async (req, res) => {
  const { attempt, session } = await activeAttempt(req.auth, requestedSessionId(req));
  const finalized = await finalizeAttempt(attempt, session);
  res.json({
    ok: true,
    data: { status: finalized.status, submitted_at: finalized.submitted_at },
    meta: nowMeta()
  });
}));

router.get('/api/v1/presentation/attempts/summary', requireTryoutSession(), asyncHandler(async (req, res) => {
  const requestedId = requestedSessionId(req);
  const session = requestedId === null ? null : await resolvePresentationSession(req.auth, requestedId);
  const { rows } = await pool.query(
    `SELECT count(*)::int AS attempted
     FROM tryout_submissions
     WHERE coalesce(participant_id, user_id) = $1
       AND ($2::bigint IS NULL OR session_id = $2)`,
    [assignmentOwnerId(req.auth), session?.id ?? null]
  );
  res.json({
    ok: true,
    data: {
      attempted: rows[0].attempted
    },
    meta: nowMeta()
  });
}));

router.get('/api/v1/presentation/result', requireTryoutSession(), asyncHandler(async (req, res) => {
  if (req.auth.accountType !== 'participant') {
    throw new ApiError('FORBIDDEN', 'Hasil hanya dapat dibuka oleh peserta tryout', 403);
  }
  const session = await resolvePresentationSession(req.auth, requestedSessionId(req));
  const visibility = session.result_visibility ?? 'admin';
  const releaseAt = session.result_release_at ?? null;
  const released = !releaseAt || Date.parse(releaseAt) <= Date.now();
  if (visibility === 'admin' || !released) {
    res.json({
      ok: true,
      data: {
        visible: false,
        level: visibility,
        ...(visibility !== 'admin' && releaseAt ? { release_at: releaseAt } : {})
      },
      meta: nowMeta()
    });
    return;
  }

  const participantId = req.auth.participantId;
  const [assigned, subsResult] = await Promise.all([
    sessionQuestions(session.id),
    pool.query(
      `SELECT ts.id, ts.question_id, ts.answer, ts.is_correct, ts.grading_status,
              ts.grade_note, ts.explanation, ts.updated_at,
              q.stem, q.image_url, q.question_type, q.difficulty, q.stimulus,
              ak.answer_text, ak.explanation AS key_explanation, tsq.position
         FROM tryout_submissions ts
         JOIN questions q ON q.id = ts.question_id
         LEFT JOIN answer_keys ak ON ak.question_id = q.id
         LEFT JOIN tryout_session_questions tsq
           ON tsq.session_id = ts.session_id AND tsq.question_id = q.id
        WHERE ts.participant_id = $1 AND ts.session_id = $2 AND ts.version = $3
        ORDER BY tsq.position NULLS LAST, ts.question_id`,
      [participantId, session.id, SUBMISSION_VERSION]
    )
  ]);
  const subs = subsResult.rows;
  let isFinal = false;
  let attemptStatus = null;
  let submittedAt = null;
  if (session.cbt_enabled) {
    const attempt = await findAttempt(req.auth, session.id);
    attemptStatus = attempt?.status ?? null;
    submittedAt = attempt?.submitted_at ?? null;
    isFinal = Boolean(attempt && attempt.status !== 'in_progress');
  } else {
    isFinal = subs.length > 0
      && (subs.length >= assigned.length || session.event_open === false);
  }
  if (!isFinal) {
    res.json({
      ok: true,
      data: { visible: false, level: visibility, reason: 'belum_selesai' },
      meta: nowMeta()
    });
    return;
  }

  const graded = subs.filter((row) => row.grading_status !== 'pending');
  const pending = subs.filter((row) => row.grading_status === 'pending');
  const correctCount = graded.filter((row) => row.is_correct).length;
  const percent = graded.length ? Math.round((correctCount / graded.length) * 1000) / 10 : null;
  if (!submittedAt && subs.length) {
    submittedAt = subs.reduce((latest, row) => {
      const time = row.updated_at ? Date.parse(row.updated_at) : NaN;
      return Number.isFinite(time) && (!latest || time > Date.parse(latest)) ? row.updated_at : latest;
    }, null);
  }
  const summary = {
    total_questions: assigned.length,
    answered: subs.length,
    graded: graded.length,
    correct: correctCount,
    wrong: graded.length - correctCount,
    pending: pending.length,
    percent
  };
  if (visibility === 'score') {
    res.json({ ok: true, data: { visible: true, level: 'score', summary, submitted_at: submittedAt }, meta: nowMeta() });
    return;
  }

  const submissionIds = subs.map((row) => row.id);
  const [statementRows, optionRows] = await Promise.all([
    submissionIds.length ? pool.query(
      `SELECT ssa.submission_id, s.statement_text, s.is_correct AS correct_value,
              ssa.answer AS user_value, ssa.is_correct
         FROM submission_statement_answers ssa
         JOIN question_statements s ON s.id = ssa.statement_id
        WHERE ssa.submission_id = ANY($1::bigint[])
        ORDER BY ssa.submission_id, s.position`,
      [submissionIds]
    ) : Promise.resolve({ rows: [] }),
    subs.length ? pool.query(
      `SELECT question_id, option_key, content
         FROM question_options
        WHERE question_id = ANY($1::bigint[]) AND is_correct = true
        ORDER BY question_id, position`,
      [subs.map((row) => row.question_id)]
    ) : Promise.resolve({ rows: [] })
  ]);
  const statementsBySubmission = new Map();
  for (const row of statementRows.rows) {
    if (!statementsBySubmission.has(String(row.submission_id))) {
      statementsBySubmission.set(String(row.submission_id), []);
    }
    statementsBySubmission.get(String(row.submission_id)).push({
      text: row.statement_text,
      your_answer: row.user_value ? 'Benar' : 'Salah',
      correct_answer: row.correct_value ? 'Benar' : 'Salah',
      is_correct: row.is_correct
    });
  }
  const correctByQuestion = new Map();
  for (const row of optionRows.rows) {
    if (!correctByQuestion.has(String(row.question_id))) correctByQuestion.set(String(row.question_id), []);
    correctByQuestion.get(String(row.question_id)).push(`${row.option_key}. ${row.content}`);
  }

  res.json({
    ok: true,
    data: {
      visible: true,
      level: 'score_explanation',
      summary,
      submitted_at: submittedAt,
      questions: subs.map((row, index) => ({
        position: row.position ?? index + 1,
        question_id: Number(row.question_id),
        question_type: row.question_type,
        difficulty: row.difficulty,
        stem: row.stem,
        stimulus: row.stimulus,
        image_url: row.image_url,
        your_answer: row.answer,
        is_correct: row.grading_status === 'pending' ? null : row.is_correct,
        grading_status: row.grading_status,
        grade_note: row.grade_note,
        correct_answer: row.question_type === 'essay' || row.question_type === 'short_answer'
          ? row.answer_text
          : ((correctByQuestion.get(String(row.question_id)) ?? []).join('; ') || row.answer_text),
        explanation: row.explanation ?? row.key_explanation,
        statement_details: statementsBySubmission.get(String(row.id)) ?? []
      }))
    },
    meta: nowMeta()
  });
}));
