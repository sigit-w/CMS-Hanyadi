import crypto from 'node:crypto';
import { query, withTransaction } from './db.js';
import { ApiError } from './errors.js';
import { generateTryoutSlug } from './auth.js';
import { config } from './config.js';

const MAX_TOPICS = 3;
const MAX_PER_TOPIC = 10;

export async function loadWeakTopics(participantId) {
  const { rows } = await query(
    `SELECT q.topic, m.id AS mapel_id, m.code AS mapel_code, m.name AS mapel_name,
            count(*)::int AS attempts,
            count(*) FILTER (WHERE ts.is_correct)::int AS correct,
            round(100.0 * count(*) FILTER (WHERE ts.is_correct) / nullif(count(*), 0), 1) AS accuracy_pct
       FROM tryout_submissions ts
       JOIN questions q ON q.id = ts.question_id
       JOIN mapels m ON m.id = q.mapel_id
      WHERE ts.participant_id = $1 AND ts.version = 'v1'
        AND ts.grading_status <> 'pending'
        AND q.topic IS NOT NULL AND q.topic <> ''
      GROUP BY q.topic, m.id, m.code, m.name
      ORDER BY accuracy_pct ASC, attempts DESC, q.topic ASC`,
    [participantId]
  );
  const topics = rows.map((row) => ({
    topic: row.topic,
    mapel_id: Number(row.mapel_id),
    mapel_code: row.mapel_code,
    mapel_name: row.mapel_name,
    attempts: Number(row.attempts ?? 0),
    correct: Number(row.correct ?? 0),
    accuracy_pct: row.accuracy_pct === null ? null : Number(row.accuracy_pct)
  }));
  const weak = topics.filter((row) => row.accuracy_pct !== null && row.accuracy_pct < 60 && row.attempts >= 2);
  if (weak.length) return weak.slice(0, MAX_TOPICS);
  return topics.slice(0, 1);
}

export async function recommendRemedialQuestions(participantId) {
  const weakTopics = await loadWeakTopics(participantId);
  if (!weakTopics.length) return { weak_topics: [], questions: [] };
  const seen = await query(
    `SELECT DISTINCT question_id FROM tryout_submissions
      WHERE participant_id = $1 AND version = 'v1'`,
    [participantId]
  );
  const seenIds = seen.rows.map((row) => row.question_id);
  const questions = [];
  for (const weak of weakTopics) {
    const { rows } = await query(
      `SELECT q.id, q.stem, q.topic, q.difficulty, q.question_type,
              m.id AS mapel_id, m.code AS mapel_code, m.name AS mapel_name,
              (SELECT count(DISTINCT qsq.sheet_id)::int
                 FROM question_sheet_questions qsq
                 JOIN question_sheets sh ON sh.id = qsq.sheet_id AND sh.archived = false
                WHERE qsq.question_id = q.id) AS usage_sheets
         FROM questions q
         JOIN mapels m ON m.id = q.mapel_id
        WHERE q.status = 'approved' AND q.topic = $1
          AND NOT (q.id = ANY($2::bigint[]))
        ORDER BY (q.difficulty = 'easy') ASC, usage_sheets ASC, q.id DESC
        LIMIT $3`,
      [weak.topic, seenIds, MAX_PER_TOPIC]
    );
    questions.push(...rows.map((row) => ({
      ...row,
      id: Number(row.id),
      mapel_id: Number(row.mapel_id)
    })));
  }
  return { weak_topics: weakTopics, questions };
}

export async function createRemedialForParticipant(participantId) {
  const { rows: participantRows } = await query(
    `SELECT id, nama, jenjang_id FROM tryout_participants WHERE id = $1 LIMIT 1`,
    [participantId]
  );
  const participant = participantRows[0];
  if (!participant) throw new ApiError('NOT_FOUND', 'Peserta tidak ditemukan', 404);

  const recommendation = await recommendRemedialQuestions(participantId);
  if (!recommendation.questions.length) {
    throw new ApiError(
      'VALIDATION_ERROR',
      'Tidak ada soal remedial tersedia dari bank soal untuk topik lemah peserta ini (belum ada soal lain pada topik yang belum dikerjakan).',
      400
    );
  }

  let jenjangId = participant.jenjang_id;
  if (!jenjangId) {
    const fallback = await query(
      `SELECT e.jenjang_id
         FROM tryout_sessions s
         JOIN tryout_events e ON e.id = s.event_id
         JOIN tryout_session_participants p ON p.session_id = s.id
        WHERE p.participant_id = $1 AND e.jenjang_id IS NOT NULL
        ORDER BY s.created_at DESC
        LIMIT 1`,
      [participantId]
    );
    jenjangId = fallback.rows[0]?.jenjang_id ?? null;
  }
  if (!jenjangId) {
    throw new ApiError('VALIDATION_ERROR', 'Peserta tidak memiliki jenjang untuk membuat paket remedial', 400);
  }

  const byMapel = new Map();
  for (const question of recommendation.questions) {
    const key = String(question.mapel_id);
    if (!byMapel.has(key)) byMapel.set(key, []);
    byMapel.get(key).push(question);
  }

  const topicLabel = recommendation.weak_topics.map((row) => row.topic).join(', ');
  const eventName = `Remedial ${participant.nama} - ${topicLabel}`.slice(0, 128);
  const startsAt = new Date().toISOString();
  const endsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const created = await withTransaction(async (client) => {
    const insertedEvent = await client.query(
      `INSERT INTO tryout_events (name, slug, jenjang_id, starts_at, ends_at, fee_amount)
       VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
      [eventName, `remedial-${crypto.randomBytes(8).toString('hex')}`, jenjangId, startsAt, endsAt]
    );
    const eventId = Number(insertedEvent.rows[0].id);
    const eventSlug = generateTryoutSlug(eventName, eventId);
    await client.query('UPDATE tryout_events SET slug = $2 WHERE id = $1', [eventId, eventSlug]);

    const sessions = [];
    for (const [mapelIdKey, mapelQuestions] of byMapel) {
      const first = mapelQuestions[0];
      const sessionName = `Remedial - ${first.mapel_name}`.slice(0, 128);
      const insertedSession = await client.query(
        `INSERT INTO tryout_sessions
           (name, slug, session_date, start_at, end_at, mapel_id, is_active, event_id, result_visibility)
         VALUES ($1, $2, CURRENT_DATE, $3, $4, $5, true, $6, 'score_explanation')
         RETURNING id`,
        [sessionName, `remedial-${crypto.randomBytes(8).toString('hex')}`, startsAt, endsAt, Number(mapelIdKey), eventId]
      );
      const sessionId = Number(insertedSession.rows[0].id);
      const sessionSlug = generateTryoutSlug(sessionName, sessionId);
      await client.query('UPDATE tryout_sessions SET slug = $2 WHERE id = $1', [sessionId, sessionSlug]);
      await client.query(
        `INSERT INTO tryout_session_mapels (session_id, mapel_id) VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [sessionId, Number(mapelIdKey)]
      );
      await client.query(
        `INSERT INTO tryout_session_questions (session_id, question_id, position)
         SELECT $1, item, ordinal - 1
           FROM unnest($2::bigint[]) WITH ORDINALITY AS t(item, ordinal)`,
        [sessionId, mapelQuestions.map((question) => question.id)]
      );
      await client.query(
        `INSERT INTO tryout_session_participants (session_id, participant_id) VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [sessionId, participantId]
      );
      sessions.push({
        session_id: sessionId,
        slug: sessionSlug,
        url: `${config.publicTryoutBaseUrl}/${sessionSlug}`,
        mapel_code: first.mapel_code,
        question_count: mapelQuestions.length
      });
    }
    return { eventId, sessions };
  });

  return {
    event_id: created.eventId,
    event_name: eventName,
    sessions: created.sessions,
    weak_topics: recommendation.weak_topics,
    question_count: recommendation.questions.length
  };
}
