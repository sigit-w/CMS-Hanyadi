import { Router } from 'express';
import { query, withTransaction } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import { authorize, authorizeAny } from './authMiddleware.js';
import { parseId, requireCalendarDate, requireJenjangCode, requireText } from './validate.js';
import { resolveJenjangId } from './questions.js';

export const programBelajarRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });
const readPrograms = authorizeAny('program_belajar.read', 'program_belajar.manage');
const createPrograms = authorizeAny('program_belajar.create', 'program_belajar.manage');
const updatePrograms = authorizeAny('program_belajar.update', 'program_belajar.manage');
const deletePrograms = authorizeAny('program_belajar.delete', 'program_belajar.manage');
const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_SCHEDULES = 30;

const PROGRAM_SELECT = `
  SELECT p.id, p.name, p.kelas, p.description, p.biaya, p.jenjang_id,
         j.kode AS jenjang_kode, j.nama AS jenjang_nama,
         p.created_at, p.updated_at,
         p.billing_mode, p.monthly_amount, p.monthly_due_day,
         to_char(p.billing_start_date, 'YYYY-MM-DD') AS billing_start_date, p.upfront_installments,
         COALESCE(
           (SELECT jsonb_agg(jsonb_build_object(
              'id', m.id, 'code', m.code, 'name', m.name, 'monthly_amount', mb.amount
            ) ORDER BY m.id)
            FROM program_belajar_mapel pm
            JOIN mapels m ON m.id = pm.mapel_id
            LEFT JOIN mapel_biaya mb ON mb.mapel_id = m.id AND mb.jenjang_id = p.jenjang_id
            WHERE pm.program_id = p.id),
           '[]'::jsonb
         ) AS mapels,
         COALESCE(
           (SELECT jsonb_agg(jsonb_build_object(
              'id', ps.id,
              'name', ps.name,
              'position', ps.position,
              'schedules', COALESCE(
                (SELECT jsonb_agg(jsonb_build_object(
                   'id', s.id,
                   'day', s.day,
                   'start_time', to_char(s.start_time, 'HH24:MI'),
                   'end_time', to_char(s.end_time, 'HH24:MI'),
                   'position', s.position,
                   'room_id', s.room_id
                 ) ORDER BY s.position, s.id)
                 FROM program_belajar_schedules s WHERE s.session_id = ps.id),
                '[]'::jsonb
              )
            ) ORDER BY ps.position, ps.id)
            FROM program_belajar_sessions ps WHERE ps.program_id = p.id),
           '[]'::jsonb
         ) AS sessions,
         COALESCE(
           (SELECT jsonb_agg(jsonb_build_object(
              'id', s.id,
              'day', s.day,
              'start_time', to_char(s.start_time, 'HH24:MI'),
              'end_time', to_char(s.end_time, 'HH24:MI'),
              'position', s.position,
              'room_id', s.room_id,
              'session_id', s.session_id
            ) ORDER BY s.position, s.id)
            FROM program_belajar_schedules s WHERE s.program_id = p.id),
           '[]'::jsonb
         ) AS schedules
  FROM program_belajar p
  JOIN jenjang j ON j.id = p.jenjang_id
`;

function optionalDescription(value) {
  if (value === undefined || value === null || value === '') return null;
  return requireText(value, 'deskripsi program', 1000);
}

function requireKelas(value) {
  const kelas = Number(value);
  if (!Number.isInteger(kelas) || kelas < 1 || kelas > 12) {
    throw new ApiError('VALIDATION_ERROR', 'Kelas harus angka bulat antara 1 sampai 12');
  }
  return kelas;
}

function requireBiaya(value) {
  const biaya = Number(value);
  if (!Number.isFinite(biaya) || biaya < 0 || biaya > 999999999999.99) {
    throw new ApiError('VALIDATION_ERROR', 'Biaya harus angka nonnegative');
  }
  return Math.round((biaya + Number.EPSILON) * 100) / 100;
}

function requireBillingMode(value) {
  if (value !== 'monthly' && value !== 'upfront') {
    throw new ApiError('VALIDATION_ERROR', 'billing_mode harus monthly atau upfront');
  }
  return value;
}

function requireDueDay(value) {
  const day = Number(value);
  if (!Number.isInteger(day) || day < 1 || day > 28) {
    throw new ApiError('VALIDATION_ERROR', 'monthly_due_day harus angka bulat 1-28');
  }
  return day;
}

function requireBillingDate(value) {
  return requireCalendarDate(value, 'billing_start_date');
}

function requireInstallments(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 360) {
    throw new ApiError('VALIDATION_ERROR', 'upfront_installments harus angka bulat >= 1');
  }
  return n;
}

function requireDay(value) {
  const day = typeof value === 'string' ? value.trim() : '';
  if (!DAYS.includes(day)) {
    throw new ApiError('VALIDATION_ERROR', 'Hari jadwal tidak valid');
  }
  return day;
}

function requireTime(value, field) {
  if (typeof value !== 'string' || !TIME_PATTERN.test(value.trim())) {
    throw new ApiError('VALIDATION_ERROR', `${field} harus berformat HH:MM (24 jam)`);
  }
  return value.trim();
}

function requireSchedules(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ApiError('VALIDATION_ERROR', 'Tambahkan minimal satu jadwal');
  }
  if (value.length > MAX_SCHEDULES) {
    throw new ApiError('VALIDATION_ERROR', `Jadwal maksimal ${MAX_SCHEDULES} baris`);
  }
  const seen = new Set();
  return value.map((item, index) => {
    const day = requireDay(item?.day);
    const startTime = requireTime(item?.start_time, `Jam mulai jadwal ${index + 1}`);
    const endTime = requireTime(item?.end_time, `Jam selesai jadwal ${index + 1}`);
    if (endTime <= startTime) {
      throw new ApiError('VALIDATION_ERROR', `Jam selesai jadwal ${index + 1} harus setelah jam mulai`);
    }
    const key = `${day}|${startTime}|${endTime}`;
    if (seen.has(key)) {
      throw new ApiError('VALIDATION_ERROR', `Jadwal duplikat: ${day} ${startTime}-${endTime}`);
    }
    seen.add(key);
    const roomId = item?.room_id === undefined || item?.room_id === null || item?.room_id === ''
      ? null
      : parseId(String(item.room_id), `room_id jadwal ${index + 1}`);
    return { day, startTime, endTime, position: index, roomId };
  });
}

function requireSessions(value, legacySchedules) {
  const rawSessions = value !== undefined
    ? value
    : [{ name: 'Sesi 1', schedules: legacySchedules }];
  if (!Array.isArray(rawSessions) || rawSessions.length === 0) {
    throw new ApiError('VALIDATION_ERROR', 'Tambahkan minimal satu sesi');
  }
  if (rawSessions.length > MAX_SCHEDULES) {
    throw new ApiError('VALIDATION_ERROR', `Sesi maksimal ${MAX_SCHEDULES}`);
  }
  return rawSessions.map((session, index) => ({
    name: requireText(session?.name ?? `Sesi ${index + 1}`, `nama sesi ${index + 1}`, 128),
    schedules: requireSchedules(session?.schedules)
  }));
}

function validatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError('VALIDATION_ERROR', 'Body harus berupa objek');
  }
  return {
    jenjang: requireJenjangCode(body.jenjang ?? body.jenjang_kode),
    name: requireText(body.name, 'nama program', 128),
    kelas: requireKelas(body.kelas),
    description: optionalDescription(body.description),
    biaya: requireBiaya(body.biaya ?? 0),
    sessions: requireSessions(body.sessions, body.schedules),
    billing_mode: requireBillingMode(body.billing_mode ?? 'monthly'),
    monthly_amount: body.monthly_amount === undefined || body.monthly_amount === null || body.monthly_amount === '' ? null : requireBiaya(body.monthly_amount),
    monthly_due_day: body.monthly_due_day === undefined || body.monthly_due_day === null || body.monthly_due_day === '' ? null : requireDueDay(body.monthly_due_day),
    billing_start_date: body.billing_start_date ? requireBillingDate(body.billing_start_date) : null,
    upfront_installments: body.upfront_installments === undefined ? 1 : requireInstallments(body.upfront_installments)
  };
}

async function loadProgram(client, id) {
  const run = client?.query ? client.query.bind(client) : query;
  const { rows } = await run(`${PROGRAM_SELECT} WHERE p.id = $1`, [id]);
  return rows[0];
}

async function replaceSessions(client, programId, sessions) {
  const schedules = sessions.flatMap((session) => session.schedules);
  const roomIds = [...new Set(schedules.map((schedule) => schedule.roomId).filter((id) => id !== null))];
  if (roomIds.length) {
    const found = await client.query('SELECT id FROM rooms WHERE id = ANY($1::bigint[])', [roomIds]);
    if (found.rows.length !== roomIds.length) {
      throw new ApiError('VALIDATION_ERROR', 'Ada ruang jadwal yang tidak ditemukan');
    }
  }
  await client.query('DELETE FROM program_belajar_sessions WHERE program_id = $1', [programId]);
  for (const [sessionIndex, session] of sessions.entries()) {
    const inserted = await client.query(
      `INSERT INTO program_belajar_sessions (program_id, name, position)
       VALUES ($1, $2, $3) RETURNING id`,
      [programId, session.name, sessionIndex]
    );
    const sessionId = inserted.rows[0].id;
    for (const schedule of session.schedules) {
      await client.query(
        `INSERT INTO program_belajar_schedules
           (program_id, session_id, day, start_time, end_time, position, room_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [programId, sessionId, schedule.day, schedule.startTime, schedule.endTime, schedule.position, schedule.roomId]
      );
    }
  }
}

programBelajarRouter.get('/program-belajar', readPrograms, asyncHandler(async (req, res) => {
  const { rows } = await query(`${PROGRAM_SELECT} ORDER BY p.id DESC`);
  res.json({ ok: true, data: { programs: rows }, meta: nowMeta() });
}));

programBelajarRouter.get('/program-belajar/:id', readPrograms, asyncHandler(async (req, res) => {
  const program = await loadProgram(null, parseId(req.params.id));
  if (!program) throw new ApiError('NOT_FOUND', 'Program belajar tidak ditemukan', 404);
  res.json({ ok: true, data: { program }, meta: nowMeta() });
}));

programBelajarRouter.post('/program-belajar', createPrograms, asyncHandler(async (req, res) => {
  const payload = validatePayload(req.body);
  const program = await withTransaction(async (client) => {
    const jenjangId = await resolveJenjangId(client, payload.jenjang);
    const { rows } = await client.query(
      `INSERT INTO program_belajar (name, kelas, description, biaya, jenjang_id,
         billing_mode, monthly_amount, monthly_due_day, billing_start_date, upfront_installments)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [payload.name, payload.kelas, payload.description, payload.biaya, jenjangId,
       payload.billing_mode, payload.monthly_amount, payload.monthly_due_day, payload.billing_start_date, payload.upfront_installments]
    );
    await replaceSessions(client, rows[0].id, payload.sessions);
    return loadProgram(client, rows[0].id);
  });
  res.status(201).json({ ok: true, data: { program }, meta: nowMeta() });
}));

programBelajarRouter.put('/program-belajar/:id', updatePrograms, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const payload = validatePayload(req.body);
  const program = await withTransaction(async (client) => {
    const jenjangId = await resolveJenjangId(client, payload.jenjang);
    const result = await client.query(
      `UPDATE program_belajar
          SET name = $2, kelas = $3, description = $4, biaya = $5, jenjang_id = $6,
              billing_mode = $7, monthly_amount = $8, monthly_due_day = $9,
              billing_start_date = $10, upfront_installments = $11
        WHERE id = $1`,
      [id, payload.name, payload.kelas, payload.description, payload.biaya, jenjangId,
       payload.billing_mode, payload.monthly_amount, payload.monthly_due_day, payload.billing_start_date, payload.upfront_installments]
    );
    if (result.rowCount === 0) throw new ApiError('NOT_FOUND', 'Program belajar tidak ditemukan', 404);
    await replaceSessions(client, id, payload.sessions);
    return loadProgram(client, id);
  });
  res.json({ ok: true, data: { program }, meta: nowMeta() });
}));

programBelajarRouter.delete('/program-belajar/:id', deletePrograms, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const program = await withTransaction(async (client) => {
    const found = await loadProgram(client, id);
    if (!found) throw new ApiError('NOT_FOUND', 'Program belajar tidak ditemukan', 404);
    await client.query('DELETE FROM program_belajar WHERE id = $1', [id]);
    return found;
  });
  res.json({ ok: true, data: { program, deleted: true }, meta: nowMeta() });
}));

// ---- Program multi-mapel (many-to-many program_belajar_mapel) ----
programBelajarRouter.get('/program-belajar/:id/mapels', readPrograms, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const program = await loadProgram(null, id);
  if (!program) throw new ApiError('NOT_FOUND', 'Program belajar tidak ditemukan', 404);
  const { rows } = await query(
    `SELECT m.id, m.code, m.name FROM program_belajar_mapel pm
     JOIN mapels m ON m.id = pm.mapel_id WHERE pm.program_id = $1 ORDER BY m.name`, [id]
  );
  res.json({ ok: true, data: { mapels: rows }, meta: nowMeta() });
}));

programBelajarRouter.put('/program-belajar/:id/mapels', updatePrograms, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const raw = req.body?.mapel_ids ?? req.body?.mapels ?? [];
  if (!Array.isArray(raw)) throw new ApiError('VALIDATION_ERROR', 'mapel_ids harus array');
  const mapelIds = [...new Set(raw.map((v) => parseId(String(v))))];
  const result = await withTransaction(async (client) => {
    const program = await loadProgram(client, id);
    if (!program) throw new ApiError('NOT_FOUND', 'Program belajar tidak ditemukan', 404);
    if (mapelIds.length) {
      const found = await client.query('SELECT id FROM mapels WHERE id = ANY($1::bigint[])', [mapelIds]);
      if (found.rows.length !== mapelIds.length) throw new ApiError('VALIDATION_ERROR', 'Ada mapel yang tidak ditemukan');
    }
    await client.query('DELETE FROM program_belajar_mapel WHERE program_id = $1', [id]);
    for (const mapelId of mapelIds) {
      await client.query('INSERT INTO program_belajar_mapel (program_id, mapel_id) VALUES ($1, $2)', [id, mapelId]);
    }
    const { rows } = await client.query(
      `SELECT m.id, m.code, m.name FROM program_belajar_mapel pm
       JOIN mapels m ON m.id = pm.mapel_id WHERE pm.program_id = $1 ORDER BY m.name`, [id]
    );
    return rows;
  });
  res.json({ ok: true, data: { mapels: result }, meta: nowMeta() });
}));
