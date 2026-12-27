import { Router } from 'express';
import { query } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import { authorize } from './authMiddleware.js';
import { parseId } from './validate.js';
import { logAudit } from './audit.js';

export const tryoutGradingRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });
const gradingManage = authorize('tryout_grading.manage');
const MANUAL_TYPES = new Set(['essay', 'short_answer']);

tryoutGradingRouter.get('/tryout-gradings', gradingManage, asyncHandler(async (req, res) => {
  const sessionId = req.query.session_id ? parseId(req.query.session_id, 'session_id') : null;
  const search = String(req.query.search ?? '').trim();
  const includeGraded = req.query.include_graded === '1' || req.query.include_graded === 'true';
  const rows = await query(
    `SELECT ts.id AS submission_id, ts.session_id, s.name AS session_name,
            coalesce(tp.id, u.id) AS participant_id,
            coalesce(tp.nama, nullif(u.display_name, ''), u.username) AS participant,
            tp.kelas, tp.sekolah,
            q.id AS question_id, q.question_type, q.stem, q.image_url, q.difficulty,
            m.name AS mapel,
            ts.answer AS user_answer, ak.answer_text AS answer_key_text,
            coalesce(ts.explanation, ak.explanation) AS explanation,
            ts.is_correct, ts.grading_status, ts.grade_note, ts.graded_at,
            ts.updated_at AS submitted_at
       FROM tryout_submissions ts
       JOIN tryout_sessions s ON s.id = ts.session_id
       LEFT JOIN tryout_participants tp ON tp.id = ts.participant_id
       LEFT JOIN contributors u ON u.id = ts.user_id
       JOIN questions q ON q.id = ts.question_id
       JOIN mapels m ON m.id = q.mapel_id
       LEFT JOIN answer_keys ak ON ak.question_id = q.id
      WHERE q.question_type = ANY($1::text[])
        AND ($2::bigint IS NULL OR ts.session_id = $2)
        AND ($3::boolean OR ts.grading_status = 'pending')
        AND ($4::text = '' OR coalesce(tp.nama, '') ILIKE '%' || $4 || '%'
             OR coalesce(tp.sekolah, '') ILIKE '%' || $4 || '%')
      ORDER BY ts.updated_at DESC, ts.id DESC
      LIMIT 100`,
    [[...MANUAL_TYPES], sessionId, includeGraded, search]
  );
  const pendingCount = rows.rows.filter((row) => row.grading_status === 'pending').length;
  res.json({
    ok: true,
    data: {
      gradings: rows.rows.map((row) => ({
        ...row,
        submission_id: Number(row.submission_id),
        session_id: row.session_id === null ? null : Number(row.session_id),
        participant_id: row.participant_id === null ? null : Number(row.participant_id),
        question_id: Number(row.question_id)
      })),
      pending_count: pendingCount
    },
    meta: nowMeta()
  });
}));

tryoutGradingRouter.put('/tryout-gradings/:submissionId', gradingManage, asyncHandler(async (req, res) => {
  const submissionId = parseId(req.params.submissionId, 'submissionId');
  if (typeof req.body?.is_correct !== 'boolean') {
    throw new ApiError('VALIDATION_ERROR', 'is_correct wajib berupa boolean');
  }
  const gradeNote = String(req.body?.grade_note ?? '').trim();
  if (gradeNote.length > 1000) {
    throw new ApiError('VALIDATION_ERROR', 'grade_note maksimal 1000 karakter');
  }
  const found = await query(
    `SELECT ts.id, q.question_type
       FROM tryout_submissions ts
       JOIN questions q ON q.id = ts.question_id
      WHERE ts.id = $1`,
    [submissionId]
  );
  if (!found.rows[0]) throw new ApiError('NOT_FOUND', 'Jawaban tidak ditemukan', 404);
  if (!MANUAL_TYPES.has(found.rows[0].question_type)) {
    throw new ApiError('VALIDATION_ERROR', 'Hanya soal esai atau jawaban singkat yang dapat dinilai manual');
  }
  const updated = await query(
    `UPDATE tryout_submissions
        SET is_correct = $2, grading_status = 'manual', graded_by = $3,
            graded_at = now(), grade_note = $4, updated_at = now()
      WHERE id = $1
      RETURNING id, is_correct, grading_status, graded_by, graded_at, grade_note, updated_at`,
    [submissionId, req.body.is_correct, req.auth.user.id, gradeNote || null]
  );
  await logAudit(req, 'tryout.grading.manual', 'tryout_submission', submissionId, { is_correct: req.body.is_correct });
  res.json({
    ok: true,
    data: {
      grading: {
        ...updated.rows[0],
        id: Number(updated.rows[0].id),
        graded_by: updated.rows[0].graded_by === null ? null : Number(updated.rows[0].graded_by)
      }
    },
    meta: nowMeta()
  });
}));
