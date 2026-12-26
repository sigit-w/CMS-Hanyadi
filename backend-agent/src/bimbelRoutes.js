import { Router } from 'express';
import ExcelJS from 'exceljs';
import { query, withTransaction } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import { authorize, authorizeAny } from './authMiddleware.js';
import { parseId, requireCalendarDate } from './validate.js';
import { getBillingModel } from './services/billingModel.js';
import { logAudit } from './audit.js';
import { enqueueWhatsApp } from './waNotify.js';
import { hashPassword } from './auth.js';

export const bimbelRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });
const readTutors = authorizeAny('bimbel_tutor.read', 'bimbel_tutor.manage');
const createTutors = authorizeAny('bimbel_tutor.create', 'bimbel_tutor.manage');
const updateTutors = authorizeAny('bimbel_tutor.update', 'bimbel_tutor.manage');
const deleteTutors = authorizeAny('bimbel_tutor.delete', 'bimbel_tutor.manage');
const readRooms = authorizeAny('bimbel_room.read', 'bimbel_room.manage');
const createRooms = authorizeAny('bimbel_room.create', 'bimbel_room.manage');
const updateRooms = authorizeAny('bimbel_room.update', 'bimbel_room.manage');
const deleteRooms = authorizeAny('bimbel_room.delete', 'bimbel_room.manage');
const readSchedule = authorizeAny('bimbel_schedule.read', 'bimbel_schedule.manage');
const createSchedule = authorizeAny('bimbel_schedule.create', 'bimbel_schedule.manage');
const updateSchedule = authorizeAny('bimbel_schedule.update', 'bimbel_schedule.manage');
const deleteSchedule = authorizeAny('bimbel_schedule.delete', 'bimbel_schedule.manage');
const readBilling = authorizeAny('bimbel_billing.read', 'bimbel_billing.manage');
const createBilling = authorizeAny('bimbel_billing.create', 'bimbel_billing.manage');
const updateBilling = authorizeAny('bimbel_billing.update', 'bimbel_billing.manage');
const deleteBilling = authorizeAny('bimbel_billing.delete', 'bimbel_billing.manage');
const readPayouts = authorizeAny('bimbel_payout.read', 'bimbel_payout.manage');
const createPayouts = authorizeAny('bimbel_payout.create', 'bimbel_payout.manage');
const updatePayouts = authorizeAny('bimbel_payout.update', 'bimbel_payout.manage');
const deletePayouts = authorizeAny('bimbel_payout.delete', 'bimbel_payout.manage');

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const SESSION_STATUSES = ['scheduled', 'completed', 'cancelled', 'rescheduled', 'no_show'];
const NOT_COUNTED = ['cancelled', 'rescheduled'];
const FEE_MODES = ['flat_monthly', 'per_session'];
const BILLING_MODES = ['monthly', 'upfront'];
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function money(value, field = 'nominal') {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 999999999999.99) {
    throw new ApiError('VALIDATION_ERROR', `${field} harus angka nonnegative`);
  }
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function requireText(value, field, max = 128) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ApiError('VALIDATION_ERROR', `${field} wajib diisi`);
  }
  return value.trim().slice(0, max);
}

function optionalText(value, max = 255) {
  if (value === undefined || value === null || value === '') return null;
  return String(value).trim().slice(0, max);
}

function requireDate(value, field) {
  return requireCalendarDate(value, field);
}

function requireDateTime(value, field) {
  if (value === undefined || value === null || value === '') return new Date();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError('VALIDATION_ERROR', `${field} harus tanggal/waktu yang valid`);
  }
  return date;
}

function weekdayName(dateText) {
  const [year, month, day] = dateText.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return DAY_NAMES[date.getUTCDay()];
}

function cents(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100);
}

function requireTime(value, field) {
  if (typeof value !== 'string' || !TIME_PATTERN.test(value.trim())) {
    throw new ApiError('VALIDATION_ERROR', `${field} harus berformat HH:MM (24 jam)`);
  }
  return value.trim();
}

function requirePositiveInt(value, field, min = 1, max = 100000) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ApiError('VALIDATION_ERROR', `${field} harus angka bulat ${min}-${max}`);
  }
  return n;
}

function bool(value, def = false) {
  if (value === undefined || value === null) return def;
  return value === true || value === 'true' || value === 1;
}

function periodMonth(year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12 || y < 2000 || y > 2100) {
    throw new ApiError('VALIDATION_ERROR', 'year/month tidak valid');
  }
  return `${y}-${String(m).padStart(2, '0')}-01`;
}

// ---------------- Tutor ----------------
bimbelRouter.get('/bimbel/tutors', readTutors, asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT id, name, email, phone, notes, is_active, fee_mode, fee_amount, per_session_rate, created_at, updated_at, username, must_change_password FROM tutors ORDER BY id DESC');
  res.json({ ok: true, data: { tutors: rows }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/tutors/:id', readTutors, asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT id, name, email, phone, notes, is_active, fee_mode, fee_amount, per_session_rate, created_at, updated_at, username, must_change_password FROM tutors WHERE id = $1', [parseId(req.params.id)]);
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Tutor tidak ditemukan', 404);
  res.json({ ok: true, data: { tutor: rows[0] }, meta: nowMeta() });
}));

function tutorPayload(body) {
  const feeMode = body.fee_mode ?? 'flat_monthly';
  if (!FEE_MODES.includes(feeMode)) throw new ApiError('VALIDATION_ERROR', 'fee_mode harus flat_monthly|per_session');
  return {
    name: requireText(body.name, 'nama tutor'),
    email: optionalText(body.email, 255),
    phone: optionalText(body.phone, 32),
    notes: optionalText(body.notes, 1000),
    is_active: bool(body.is_active, true),
    fee_mode: feeMode,
    fee_amount: money(body.fee_amount ?? 0, 'fee_amount'),
    per_session_rate: money(body.per_session_rate ?? 0, 'per_session_rate')
  };
}

function tutorCredentialInput(body, { required = false } = {}) {
  const hasUsername = body?.username !== undefined;
  const username = hasUsername ? String(body.username ?? '').trim().toLowerCase() : null;
  if (hasUsername && username && !/^[a-z0-9_.-]{3,64}$/.test(username)) {
    throw new ApiError('VALIDATION_ERROR', 'username tutor harus 3-64 karakter huruf/angka/titik/underscore/dash');
  }
  const rawPassword = typeof body?.password === 'string' ? body.password : '';
  if (required && username && !rawPassword) {
    throw new ApiError('VALIDATION_ERROR', 'password wajib diisi bila username diisi');
  }
  if (rawPassword && rawPassword.length < 8) {
    throw new ApiError('VALIDATION_ERROR', 'password minimal 8 karakter');
  }
  return { hasUsername, username: username || null, password: rawPassword || null };
}

async function assertTutorUsernameUnique(username, excludeId = null) {
  if (!username) return;
  const { rows } = await query(
    'SELECT id FROM tutors WHERE lower(username) = $1 AND ($2::bigint IS NULL OR id <> $2)',
    [username, excludeId]
  );
  if (rows[0]) throw new ApiError('CONFLICT', 'Username tutor sudah digunakan', 409);
}

bimbelRouter.post('/bimbel/tutors', createTutors, asyncHandler(async (req, res) => {
  const p = tutorPayload(req.body ?? {});
  const cred = tutorCredentialInput(req.body ?? {}, { required: true });
  await assertTutorUsernameUnique(cred.username);
  const passwordHash = cred.password ? await hashPassword(cred.password) : null;
  const { rows } = await query(
    `INSERT INTO tutors (name, email, phone, notes, is_active, fee_mode, fee_amount, per_session_rate, username, password_hash, must_change_password)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id, name, email, phone, notes, is_active, fee_mode, fee_amount, per_session_rate, created_at, updated_at, username, must_change_password`,
    [p.name, p.email, p.phone, p.notes, p.is_active, p.fee_mode, p.fee_amount, p.per_session_rate,
     cred.username, passwordHash, Boolean(passwordHash)]
  );
  res.status(201).json({ ok: true, data: { tutor: rows[0] }, meta: nowMeta() });
}));

bimbelRouter.put('/bimbel/tutors/:id', updateTutors, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const p = tutorPayload(req.body ?? {});
  const cred = tutorCredentialInput(req.body ?? {});
  await assertTutorUsernameUnique(cred.username, id);
  const passwordHash = cred.password ? await hashPassword(cred.password) : null;
  const { rows } = await query(
    `UPDATE tutors SET name=$2, email=$3, phone=$4, notes=$5, is_active=$6, fee_mode=$7, fee_amount=$8, per_session_rate=$9,
       username = CASE WHEN $10::boolean THEN $11 ELSE username END,
       password_hash = CASE WHEN $12::boolean THEN $13 ELSE password_hash END,
       must_change_password = CASE WHEN $12::boolean THEN true ELSE must_change_password END
     WHERE id=$1 RETURNING id, name, email, phone, notes, is_active, fee_mode, fee_amount, per_session_rate, created_at, updated_at, username, must_change_password`,
    [id, p.name, p.email, p.phone, p.notes, p.is_active, p.fee_mode, p.fee_amount, p.per_session_rate,
     cred.hasUsername, cred.username, Boolean(passwordHash), passwordHash]
  );
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Tutor tidak ditemukan', 404);
  res.json({ ok: true, data: { tutor: rows[0] }, meta: nowMeta() });
}));

bimbelRouter.delete('/bimbel/tutors/:id', deleteTutors, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const active = await query('SELECT 1 FROM bimbel_sessions WHERE tutor_id=$1 LIMIT 1', [id]);
  if (active.rows[0]) throw new ApiError('CONFLICT', 'Tutor masih punya sesi; nonaktifkan saja', 409);
  const { rowCount } = await query('DELETE FROM tutors WHERE id=$1', [id]);
  if (!rowCount) throw new ApiError('NOT_FOUND', 'Tutor tidak ditemukan', 404);
  res.json({ ok: true, data: { deleted: true }, meta: nowMeta() });
}));

// ---------------- Rooms ----------------
bimbelRouter.get('/bimbel/rooms', readRooms, asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM rooms ORDER BY id DESC');
  res.json({ ok: true, data: { rooms: rows }, meta: nowMeta() });
}));

// Ketersediaan ruang: sesi yang sudah memakai ruang pada rentang tanggal + kapasitas.
bimbelRouter.get('/bimbel/rooms/:id/availability', authorizeAny('bimbel_room.read', 'bimbel_schedule.read', 'bimbel_room.manage', 'bimbel_schedule.manage'), asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const room = (await query('SELECT id, name, capacity, is_active FROM rooms WHERE id=$1', [id])).rows[0];
  if (!room) throw new ApiError('NOT_FOUND', 'Ruang tidak ditemukan', 404);

  const from = req.query.from
    ? requireDate(String(req.query.from), 'from')
    : new Date().toISOString().slice(0, 10);
  let to;
  if (req.query.to) {
    to = requireDate(String(req.query.to), 'to');
  } else {
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    const [year, month, day] = from.split('-').map(Number);
    date.setUTCFullYear(year, month - 1, day + 30);
    to = date.toISOString().slice(0, 10);
  }
  if (to < from) throw new ApiError('VALIDATION_ERROR', 'to harus sama atau setelah from');

  const { rows } = await query(
    `SELECT s.id, s.program_id, s.tutor_id, s.session_date::text AS session_date,
            to_char(s.start_time, 'HH24:MI') AS start_time,
            to_char(s.end_time, 'HH24:MI') AS end_time, s.status,
            (SELECT count(*)::int FROM bimbel_session_students ss WHERE ss.session_id=s.id) AS student_count
     FROM bimbel_sessions s
     WHERE s.room_id=$1 AND s.session_date BETWEEN $2::date AND $3::date
       AND s.status <> ALL($4::text[])
     ORDER BY s.session_date, s.start_time, s.id`,
    [id, from, to, NOT_COUNTED]
  );
  const bookedStudents = rows.reduce((sum, session) => sum + Number(session.student_count), 0);
  res.json({
    ok: true,
    data: {
      room,
      capacity: room.capacity,
      from,
      to,
      sessions: rows,
      booked_sessions: rows.length,
      booked_students: bookedStudents,
      available: room.is_active !== false
    },
    meta: nowMeta()
  });
}));

bimbelRouter.post('/bimbel/rooms', createRooms, asyncHandler(async (req, res) => {
  const name = requireText(req.body?.name, 'nama ruang');
  const capacity = requirePositiveInt(req.body?.capacity ?? 1, 'kapasitas', 1, 100000);
  const { rows } = await query(
    `INSERT INTO rooms (name, capacity, notes, is_active) VALUES ($1,$2,$3,$4) RETURNING *`,
    [name, capacity, optionalText(req.body?.notes, 1000), bool(req.body?.is_active, true)]
  );
  res.status(201).json({ ok: true, data: { room: rows[0] }, meta: nowMeta() });
}));

bimbelRouter.put('/bimbel/rooms/:id', updateRooms, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const name = requireText(req.body?.name, 'nama ruang');
  const capacity = requirePositiveInt(req.body?.capacity ?? 1, 'kapasitas', 1, 100000);
  const { rows } = await query(
    `UPDATE rooms SET name=$2, capacity=$3, notes=$4, is_active=$5 WHERE id=$1 RETURNING *`,
    [id, name, capacity, optionalText(req.body?.notes, 1000), bool(req.body?.is_active, true)]
  );
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Ruang tidak ditemukan', 404);
  res.json({ ok: true, data: { room: rows[0] }, meta: nowMeta() });
}));

bimbelRouter.delete('/bimbel/rooms/:id', deleteRooms, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const used = await query('SELECT 1 FROM bimbel_sessions WHERE room_id=$1 LIMIT 1', [id]);
  if (used.rows[0]) throw new ApiError('CONFLICT', 'Ruang masih dipakai sesi; nonaktifkan saja', 409);
  const { rowCount } = await query('DELETE FROM rooms WHERE id=$1', [id]);
  if (!rowCount) throw new ApiError('NOT_FOUND', 'Ruang tidak ditemukan', 404);
  res.json({ ok: true, data: { deleted: true }, meta: nowMeta() });
}));

// ---------------- Enrollment ----------------
async function checkJenjangAndOneActive(client, siswaId, programId, adminOverride) {
  const siswa = await client.query('SELECT id, jenjang_id FROM siswa WHERE id=$1', [siswaId]);
  if (!siswa.rows[0]) throw new ApiError('NOT_FOUND', 'Siswa tidak ditemukan', 404);
  const program = await client.query('SELECT id, jenjang_id FROM program_belajar WHERE id=$1', [programId]);
  if (!program.rows[0]) throw new ApiError('NOT_FOUND', 'Program belajar tidak ditemukan', 404);
  if (siswa.rows[0].jenjang_id && program.rows[0].jenjang_id
      && Number(siswa.rows[0].jenjang_id) !== Number(program.rows[0].jenjang_id)) {
    throw new ApiError('VALIDATION_ERROR', 'Paket harus sesuai jenjang siswa');
  }
  if (!adminOverride) {
    const active = await client.query(
      `SELECT 1 FROM bimbel_enrollments WHERE siswa_id=$1 AND status='active' LIMIT 1`, [siswaId]
    );
    if (active.rows[0]) {
      throw new ApiError('CONFLICT', 'Siswa sudah punya 1 paket aktif; exception multi-paket hanya admin override', 409);
    }
  }
}

bimbelRouter.get('/bimbel/enrollments', readSchedule, asyncHandler(async (req, res) => {
  const params = [];
  let where = 'WHERE 1=1';
  if (req.query.siswa_id) { params.push(parseId(String(req.query.siswa_id))); where += ` AND e.siswa_id=$${params.length}`; }
  if (req.query.program_id) { params.push(parseId(String(req.query.program_id))); where += ` AND e.program_id=$${params.length}`; }
  const { rows } = await query(`SELECT e.* FROM bimbel_enrollments e ${where} ORDER BY e.id DESC`, params);
  res.json({ ok: true, data: { enrollments: rows }, meta: nowMeta() });
}));

const addMonthsISO = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); const day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, lastDay)); return d.toISOString().slice(0, 10); };
const addDaysISO = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const toRp = (v) => Math.round(money(v, 'amount') || 0);
const rp = (n) => String(Math.round(n));
const normalizePaymentType = (v) => { const t = String(v ?? '').toLowerCase().trim(); if (!t) return null; if (t === 'upfront') return 'upfront'; if (t === 'tenor') return 'tenor'; if (t === 'bulanan' || t === 'monthly') return 'bulanan'; throw new ApiError('VALIDATION_ERROR', "payment_type harus 'upfront'|'bulanan'|'tenor'", 422); };
function toDateOnly(value) { if (!value) return null; if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10); const d = value instanceof Date ? value : new Date(String(value)); if (Number.isNaN(d.getTime())) return null; const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
function dueForPeriod(period, dueDay) { const d = new Date(period + 'T00:00:00Z'); const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(Number(dueDay) || 1, lastDay)); return d.toISOString().slice(0, 10); }

export async function releaseDueBilling(enrollmentId = null, today = new Date().toISOString().slice(0, 10)) {
  const enrollments = (await query(
    `SELECT e.*, p.monthly_amount AS program_monthly_amount, p.monthly_due_day,
            p.billing_start_date, p.billing_mode
       FROM bimbel_enrollments e JOIN program_belajar p ON p.id=e.program_id
      WHERE e.status='active'
        AND (e.billing_model='bulanan'
             OR (e.billing_model IS NULL
                 AND COALESCE(e.payment_type, CASE WHEN p.billing_mode='monthly' THEN 'bulanan' END)='bulanan'))
        AND ($1::bigint IS NULL OR e.id=$1::bigint)`, [enrollmentId]
  )).rows;
  let created = 0;
  for (const e of enrollments) {
    const anchor = toDateOnly(e.started_at) || toDateOnly(e.billing_start_date) || today;
    const anchorPeriod = anchor.slice(0, 8) + '01';
    const existing = (await query(
      `SELECT period_month FROM bimbel_invoices WHERE enrollment_id=$1 AND kind='monthly' AND period_month IS NOT NULL ORDER BY period_month`, [e.id]
    )).rows.map((r) => toDateOnly(r.period_month)).filter(Boolean).sort();
    let period = existing.length ? addMonthsISO(existing[existing.length - 1], 1) : anchorPeriod;
    if (existing.length && existing[existing.length - 1] < anchorPeriod) period = anchorPeriod;
    const dueDay = Number(e.monthly_due_day ?? 1);
    const amount = Math.round(money(e.monthly_amount ?? e.program_monthly_amount ?? 0, 'monthly_amount') || 0);
    const discount = Math.min(amount, Math.round(money(e.discount_amount ?? 0, 'discount_amount') || 0));
    for (let guard = 0; guard < 240; guard++) {
      const due = dueForPeriod(period, dueDay); const releaseDate = addDaysISO(due, -7);
      if (releaseDate > today) break;
      const inserted = await query(
        `INSERT INTO bimbel_invoices (siswa_id, program_id, enrollment_id, kind, period_month, due_date, amount, discount_amount, status)
         VALUES ($1,$2,$3,'monthly',$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING id`,
        [e.siswa_id, e.program_id, e.id, period, due, String(amount), String(discount), amount - discount === 0 ? 'paid' : 'unpaid']
      );
      if (inserted.rows.length) created++;
      period = addMonthsISO(period, 1);
    }
  }
  return { created };
}

async function generateAutoBilling(client, e, program, paymentType, tenorRaw, firstAmountOverrideRaw) {
  const startDate = toDateOnly(e.started_at) || toDateOnly(program.billing_start_date) || new Date().toISOString().slice(0, 10);
  const insertInv = async (kind, dueDate, amount, installmentNo, installmentTotal, periodMonth) => {
    const discount = Math.min(amount, Math.round(money(e.discount_amount ?? 0, 'discount_amount') || 0));
    await client.query(
      `INSERT INTO bimbel_invoices (siswa_id, program_id, enrollment_id, kind, period_month, due_date, installment_no, installment_total, amount, discount_amount, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING`,
      [e.siswa_id, e.program_id, e.id, kind, periodMonth, dueDate, installmentNo, installmentTotal, rp(amount), rp(discount), amount - discount === 0 ? 'paid' : 'unpaid']
    );
  };
  const created = [];
  if (paymentType === 'upfront') { const total = firstAmountOverrideRaw === undefined || firstAmountOverrideRaw === null || firstAmountOverrideRaw === '' ? toRp(program.biaya) : toRp(firstAmountOverrideRaw); await insertInv('upfront_installment', startDate, total, 1, 1, null); created.push({ kind: 'upfront_installment', due_date: startDate, amount: rp(total), installment_no: 1, installment_total: 1 }); }
  else if (paymentType === 'tenor') {
    const N = requirePositiveInt(String(tenorRaw ?? ''), 'tenor', 1, 360); const total = toRp(program.biaya);
    const override = firstAmountOverrideRaw === undefined || firstAmountOverrideRaw === null || firstAmountOverrideRaw === '' ? null : toRp(firstAmountOverrideRaw);
    let first; let restAmounts = [];
    if (N === 1) { first = override ?? total; }
    else { const base = Math.floor(total / N); first = override ?? base; const remaining = Math.max(0, total - first); const remCount = N - 1; const remBase = Math.floor(remaining / remCount); const remLast = remaining - remBase * (remCount - 1); restAmounts = Array.from({ length: remCount }, (_, i) => (i === remCount - 1 ? remLast : remBase)); }
    const amounts = [first, ...restAmounts];
    for (let i = 0; i < N; i++) { const due = i === 0 ? startDate : addMonthsISO(startDate, i); await insertInv('upfront_installment', due, amounts[i], i + 1, N, null); created.push({ kind: 'upfront_installment', due_date: due, amount: rp(amounts[i]), installment_no: i + 1, installment_total: N }); }
  }
  else if (paymentType === 'bulanan') {
    const snapshot = e.monthly_amount !== undefined && e.monthly_amount !== null ? e.monthly_amount : program.monthly_amount;
    const amount = firstAmountOverrideRaw === undefined || firstAmountOverrideRaw === null || firstAmountOverrideRaw === '' ? toRp(snapshot ?? 0) : toRp(firstAmountOverrideRaw);
    const dueDay = program.monthly_due_day == null ? 1 : Number(program.monthly_due_day);
    const period = startDate.slice(0, 8) + '01';
    const d = new Date(period + 'T00:00:00Z'); const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(dueDay, lastDay));
    const due = d.toISOString().slice(0, 10); const releaseDate = addDaysISO(due, -7); const today = new Date().toISOString().slice(0, 10);
    if (releaseDate <= today) { await insertInv('monthly', due, amount, null, null, period); created.push({ kind: 'monthly', due_date: due, amount: rp(amount), period_month: period }); }
  }
  return { created: created.length, invoices: created };
}

bimbelRouter.post('/bimbel/enrollments', createSchedule, asyncHandler(async (req, res) => {
  const siswaId = parseId(String(req.body?.siswa_id ?? ''));
  const programId = parseId(String(req.body?.program_id ?? ''));
  const adminOverride = bool(req.body?.admin_override);
  if (adminOverride && !req.auth.roles.includes('admin')) {
    throw new ApiError('FORBIDDEN', 'admin_override hanya untuk admin', 403);
  }
  const tutorId = req.body?.tutor_id ? parseId(String(req.body.tutor_id)) : null;
  let paymentType = normalizePaymentType(req.body?.payment_type);
  const result = await withTransaction(async (client) => {
    await checkJenjangAndOneActive(client, siswaId, programId, adminOverride);
    if (tutorId) {
      const t = await client.query('SELECT 1 FROM tutors WHERE id=$1', [tutorId]);
      if (!t.rows[0]) throw new ApiError('NOT_FOUND', 'Tutor tidak ditemukan', 404);
    }
    const { rows: pr } = await client.query(
      `SELECT biaya, monthly_amount, monthly_due_day, billing_start_date, billing_mode, jenjang_id, name
         FROM program_belajar WHERE id=$1`, [programId]
    );
    const program = pr[0];
    if (!program) throw new ApiError('NOT_FOUND', 'Program belajar tidak ditemukan', 404);

    const mode = (await getBillingModel(client)).model;
    if (mode === 'bulanan') {
      if (paymentType && paymentType !== 'bulanan') {
        throw new ApiError('VALIDATION_ERROR', 'Metode tagihan bimbel saat ini bulanan; gunakan pembayaran bulanan', 422);
      }
      paymentType = 'bulanan';
    } else if (paymentType === 'bulanan' && program.billing_mode !== 'monthly') {
      throw new ApiError('VALIDATION_ERROR', 'Metode tagihan bimbel saat ini paket; pilih tenor atau upfront', 422);
    }

    let enrollmentModel = paymentType === 'bulanan' ? 'bulanan' : paymentType ? 'paket' : null;
    let monthlyAmount = enrollmentModel === 'bulanan' ? toRp(program.monthly_amount ?? 0) : null;
    let items = [];
    if (mode === 'bulanan' || (enrollmentModel === 'bulanan' && program.billing_mode !== 'monthly')) {
      const { rows: mi } = await client.query(
        `SELECT m.id, m.name, mb.amount
           FROM program_belajar_mapel pm
           JOIN mapels m ON m.id = pm.mapel_id
           LEFT JOIN mapel_biaya mb ON mb.mapel_id = pm.mapel_id AND mb.jenjang_id = $2
          WHERE pm.program_id = $1 AND m.is_active = true
          ORDER BY m.id`,
        [programId, program.jenjang_id]
      );
      if (!mi.length) {
        throw new ApiError('VALIDATION_ERROR', 'Paket belum punya mapel; lengkapi daftar mapel di Kelola Program Belajar', 422);
      }
      const missing = mi.filter((x) => x.amount === null).map((x) => x.name);
      if (missing.length) {
        throw new ApiError('VALIDATION_ERROR', `Tarif mapel belum diisi untuk jenjang ini: ${missing.join(', ')}`, 422);
      }
      monthlyAmount = mi.reduce((sum, x) => sum + toRp(x.amount), 0);
      items = mi.map((x) => ({ mapelId: x.id, price: toRp(x.amount) }));
    }

    const discountAmount = Math.round(money(req.body?.discount_amount ?? 0, 'discount_amount') || 0);
    const discountNote = optionalText(req.body?.discount_note, 255);
    if (discountAmount > 0 && !discountNote) {
      throw new ApiError('VALIDATION_ERROR', 'Alasan diskon wajib diisi', 422);
    }
    if (monthlyAmount !== null && discountAmount > monthlyAmount) {
      throw new ApiError('VALIDATION_ERROR', 'Diskon tidak boleh melebihi total tagihan', 422);
    }

    const startedAt = req.body?.started_at ? requireDate(req.body.started_at, 'started_at') : null;
    const { rows } = await client.query(
      `INSERT INTO bimbel_enrollments
         (siswa_id, program_id, tutor_id, status, admin_override, started_at, notes, payment_type,
          billing_model, monthly_amount, discount_amount, discount_note)
       VALUES ($1,$2,$3,'active',$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [siswaId, programId, tutorId, adminOverride,
       startedAt,
       optionalText(req.body?.notes, 1000), paymentType,
       enrollmentModel,
       monthlyAmount === null ? null : String(monthlyAmount),
       String(discountAmount), discountNote]
    );
    const enrollment = rows[0];
    for (const item of items) {
      await client.query(
        `INSERT INTO bimbel_enrollment_items (enrollment_id, mapel_id, price)
         VALUES ($1,$2,$3) ON CONFLICT (enrollment_id, mapel_id) DO NOTHING`,
        [enrollment.id, item.mapelId, String(item.price)]
      );
    }
    let billing = { created: 0, invoices: [] };
    if (paymentType) {
      billing = await generateAutoBilling(client, enrollment, program, paymentType, req.body?.tenor ?? req.body?.tenor_bulan ?? req.body?.installments, req.body?.first_amount_override ?? req.body?.amount_override);
    }
    return { enrollment, billing };
  });
  if (paymentType === 'bulanan') {
    const released = await releaseDueBilling(result.enrollment.id);
    result.billing.created += released.created;
  }
  res.status(201).json({ ok: true, data: result, meta: nowMeta() });
}));

bimbelRouter.put('/bimbel/enrollments/:id/discount', updateBilling, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const amount = Math.round(money(req.body?.discount_amount ?? req.body?.amount ?? 0, 'discount_amount') || 0);
  const note = optionalText(req.body?.discount_note ?? req.body?.note, 255);
  if (amount > 0 && !note) throw new ApiError('VALIDATION_ERROR', 'Alasan diskon wajib diisi', 422);
  const { rows } = await query(
    `UPDATE bimbel_enrollments
        SET discount_amount=$2, discount_note=$3
      WHERE id=$1 RETURNING *`,
    [id, String(amount), note]
  );
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Enrollment tidak ditemukan', 404);
  res.json({ ok: true, data: { enrollment: rows[0] }, meta: nowMeta() });
}));

bimbelRouter.put('/bimbel/enrollments/:id', updateSchedule, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const status = req.body?.status ?? 'active';
  if (!['active', 'paused', 'cancelled', 'completed'].includes(status)) {
    throw new ApiError('VALIDATION_ERROR', 'status enrollment tidak valid');
  }
  const { rows } = await query(
    `UPDATE bimbel_enrollments SET
       tutor_id = COALESCE($2, tutor_id), status=$3::varchar,
       ended_at = CASE WHEN $3::varchar IN ('cancelled','completed') THEN CURRENT_DATE ELSE ended_at END,
       notes = COALESCE($4, notes)
     WHERE id=$1 RETURNING *`,
    [id, req.body?.tutor_id ? parseId(String(req.body.tutor_id)) : null, status, optionalText(req.body?.notes, 1000)]
  );
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Enrollment tidak ditemukan', 404);
  res.json({ ok: true, data: { enrollment: rows[0] }, meta: nowMeta() });
}));

// ---------------- Sessions + conflict checking ----------------
// Template recurring (program_belajar_schedules) harus cocok dengan sesi:
// program, hari, jam, dan ruang (bila template punya room_id).
async function validateScheduleTemplate(client, s) {
  if (!s.scheduleId) return null;
  const { rows } = await client.query(
    `SELECT id, program_id, day, to_char(start_time, 'HH24:MI') AS start_time,
            to_char(end_time, 'HH24:MI') AS end_time, room_id
     FROM program_belajar_schedules WHERE id=$1`,
    [s.scheduleId]
  );
  const schedule = rows[0];
  if (!schedule || Number(schedule.program_id) !== Number(s.programId)) {
    throw new ApiError('VALIDATION_ERROR', 'schedule_id bukan jadwal recurring paket ini');
  }
  const day = weekdayName(s.date);
  if (schedule.day !== day) {
    throw new ApiError('VALIDATION_ERROR', `Tanggal sesi (${day}) tidak sesuai hari template (${schedule.day})`);
  }
  if (schedule.start_time !== s.startTime || schedule.end_time !== s.endTime) {
    throw new ApiError('VALIDATION_ERROR', `Jam sesi harus sama dengan template ${schedule.start_time}-${schedule.end_time}`);
  }
  if (schedule.room_id !== null && schedule.room_id !== undefined
      && Number(schedule.room_id) !== Number(s.roomId)) {
    throw new ApiError('VALIDATION_ERROR', `Ruang sesi harus sama dengan ruang template (${schedule.room_id})`);
  }
  return schedule;
}

async function checkConflicts(client, s) {
  const notCounted = NOT_COUNTED;
  // ruang cocok: ruang harus ada & aktif
  const room = await client.query('SELECT id, capacity, is_active FROM rooms WHERE id=$1', [s.roomId]);
  if (!room.rows[0]) throw new ApiError('NOT_FOUND', 'Ruang tidak ditemukan', 404);
  if (!room.rows[0].is_active) throw new ApiError('VALIDATION_ERROR', 'Ruang tidak aktif');
  const tutor = await client.query('SELECT id, is_active FROM tutors WHERE id=$1', [s.tutorId]);
  if (!tutor.rows[0]) throw new ApiError('NOT_FOUND', 'Tutor tidak ditemukan', 404);
  if (!tutor.rows[0].is_active) throw new ApiError('VALIDATION_ERROR', 'Tutor tidak aktif');
  const program = await client.query('SELECT id FROM program_belajar WHERE id=$1', [s.programId]);
  if (!program.rows[0]) throw new ApiError('NOT_FOUND', 'Program belajar tidak ditemukan', 404);
  for (const siswaId of s.siswaIds) {
    const w = await client.query('SELECT id FROM siswa WHERE id=$1', [siswaId]);
    if (!w.rows[0]) throw new ApiError('NOT_FOUND', `Siswa ${siswaId} tidak ditemukan`, 404);
  }

  const overlap = `
    s.session_date = $1::date
    AND s.status <> ALL($2::text[])
    AND s.start_time < $3::time AND s.end_time > $4::time
    AND ($5::bigint IS NULL OR s.id <> $5)`;
  const base = [s.date, notCounted, s.endTime, s.startTime, s.sessionId ?? null];

  // konflik pengajar
  const tutorConflict = await client.query(
    `SELECT s.id FROM bimbel_sessions s WHERE ${overlap} AND s.tutor_id = $6 LIMIT 1`,
    [...base, s.tutorId]
  );
  if (tutorConflict.rows[0]) throw new ApiError('CONFLICT', `Konflik jadwal pengajar (sesi ${tutorConflict.rows[0].id})`, 409);

  // konflik ruang (tidak boleh double-booking; ruang cocok jadwal)
  const roomConflict = await client.query(
    `SELECT s.id FROM bimbel_sessions s WHERE ${overlap} AND s.room_id = $6 LIMIT 1`,
    [...base, s.roomId]
  );
  if (roomConflict.rows[0]) throw new ApiError('CONFLICT', `Konflik ruang (sesi ${roomConflict.rows[0].id})`, 409);

  // konflik siswa
  if (s.siswaIds.length) {
    const siswaConflict = await client.query(
      `SELECT s.id FROM bimbel_sessions s
       WHERE ${overlap}
         AND EXISTS (SELECT 1 FROM bimbel_session_students ss WHERE ss.session_id = s.id AND ss.siswa_id = ANY($6::bigint[]))
       LIMIT 1`,
      [...base, s.siswaIds]
    );
    if (siswaConflict.rows[0]) throw new ApiError('CONFLICT', `Konflik jadwal siswa (sesi ${siswaConflict.rows[0].id})`, 409);
  }

  // cek kapasitas ruang (tanpa overbooking); occupancy konkuren + jumlah siswa baru <= kapasitas
  const occ = await client.query(
    `SELECT COALESCE(SUM(sub.cnt),0)::int AS occupied FROM (
       SELECT s.id, (SELECT count(*)::int FROM bimbel_session_students ss WHERE ss.session_id = s.id) AS cnt
       FROM bimbel_sessions s WHERE ${overlap} AND s.room_id = $6
     ) sub`,
    [...base, s.roomId]
  );
  const occupied = occ.rows[0].occupied;
  const capacity = room.rows[0].capacity;
  if (occupied + s.siswaIds.length > capacity) {
    throw new ApiError('CONFLICT', `Kapasitas ruang ${capacity} tidak cukup (terisi ${occupied} + ${s.siswaIds.length})`, 409);
  }
  return capacity;
}

function optionalMeetingUrl(value) {
  const text = optionalText(value, 500);
  if (!text) return null;
  let url;
  try { url = new URL(text); } catch {
    throw new ApiError('VALIDATION_ERROR', 'meeting_url harus berupa URL http/https yang valid');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new ApiError('VALIDATION_ERROR', 'meeting_url harus berupa URL http/https yang valid');
  }
  return text;
}

function sessionPayload(body) {
  const date = requireDate(body.session_date, 'session_date');
  const startTime = requireTime(body.start_time, 'start_time');
  const endTime = requireTime(body.end_time, 'end_time');
  if (endTime <= startTime) throw new ApiError('VALIDATION_ERROR', 'end_time harus setelah start_time');
  const status = body.status ?? 'scheduled';
  if (!SESSION_STATUSES.includes(status)) throw new ApiError('VALIDATION_ERROR', 'status sesi tidak valid');
  let siswaIds = body.siswa_ids ?? body.siswa_id ?? [];
  if (!Array.isArray(siswaIds)) siswaIds = [siswaIds];
  siswaIds = [...new Set(siswaIds.map((v) => parseId(String(v))))];
  if (siswaIds.length === 0) throw new ApiError('VALIDATION_ERROR', 'sesi wajib minimal 1 siswa');
  return {
    programId: parseId(String(body.program_id ?? '')),
    tutorId: parseId(String(body.tutor_id ?? '')),
    roomId: parseId(String(body.room_id ?? '')),
    scheduleId: body.schedule_id ? parseId(String(body.schedule_id)) : null,
    date, startTime, endTime, status,
    notes: optionalText(body.notes, 1000),
    meetingUrl: optionalMeetingUrl(body.meeting_url),
    siswaIds
  };
}

async function loadSession(client, id) {
  const run = client?.query ? client.query.bind(client) : query;
  const { rows } = await run(
    `SELECT s.*, s.session_date::text AS session_date,
       (SELECT COALESCE(jsonb_agg(ss.siswa_id ORDER BY ss.siswa_id), '[]'::jsonb) FROM bimbel_session_students ss WHERE ss.session_id=s.id) AS siswa_ids,
       (SELECT COALESCE(jsonb_agg(a.* ORDER BY a.id), '[]'::jsonb) FROM bimbel_attendance a WHERE a.session_id=s.id) AS attendance
     FROM bimbel_sessions s WHERE s.id=$1`, [id]
  );
  return rows[0];
}

bimbelRouter.get('/bimbel/sessions', readSchedule, asyncHandler(async (req, res) => {
  const params = [];
  let where = 'WHERE 1=1';
  for (const [key, col] of [['program_id', 's.program_id'], ['tutor_id', 's.tutor_id'], ['room_id', 's.room_id']]) {
    if (req.query[key]) { params.push(parseId(String(req.query[key]))); where += ` AND ${col}=$${params.length}`; }
  }
  if (req.query.from) { params.push(requireDate(String(req.query.from), 'from')); where += ` AND s.session_date >= $${params.length}`; }
  if (req.query.to) { params.push(requireDate(String(req.query.to), 'to')); where += ` AND s.session_date <= $${params.length}`; }
  const { rows } = await query(
    `SELECT s.*, s.session_date::text AS session_date, (SELECT COALESCE(jsonb_agg(ss.siswa_id ORDER BY ss.siswa_id),'[]'::jsonb) FROM bimbel_session_students ss WHERE ss.session_id=s.id) AS siswa_ids
     FROM bimbel_sessions s ${where} ORDER BY s.session_date, s.start_time, s.id`, params
  );
  res.json({ ok: true, data: { sessions: rows }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/sessions/calendar', readSchedule, asyncHandler(async (req, res) => {
  const params = [];
  let where = 'WHERE 1=1';
  if (req.query.from) { params.push(requireDate(req.query.from, 'from')); where += ` AND s.session_date >= $${params.length}::date`; }
  if (req.query.to) { params.push(requireDate(req.query.to, 'to')); where += ` AND s.session_date <= $${params.length}::date`; }
  if (req.query.program_id) { params.push(parseId(String(req.query.program_id))); where += ` AND s.program_id=$${params.length}`; }
  if (req.query.tutor_id) { params.push(parseId(String(req.query.tutor_id))); where += ` AND s.tutor_id=$${params.length}`; }
  if (req.query.room_id) { params.push(parseId(String(req.query.room_id))); where += ` AND s.room_id=$${params.length}`; }
  const { rows } = await query(
    `SELECT s.id, s.session_date::text AS session_date, s.start_time::text AS start_time, s.end_time::text AS end_time,
            s.program_id, p.name AS program_name, s.tutor_id, t.name AS tutor_name, s.meeting_url,
            s.room_id, r.name AS room_name, s.schedule_id, s.status, s.notes,
            (SELECT count(*)::int FROM bimbel_session_students ss WHERE ss.session_id = s.id) AS student_count
       FROM bimbel_sessions s
       JOIN program_belajar p ON p.id = s.program_id
       JOIN tutors t ON t.id = s.tutor_id
       JOIN rooms r ON r.id = s.room_id
      ${where}
      ORDER BY s.session_date, s.start_time, s.id`,
    params
  );
  res.json({ ok: true, data: { sessions: rows }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/sessions/:id', readSchedule, asyncHandler(async (req, res) => {
  const session = await loadSession(null, parseId(req.params.id));
  if (!session) throw new ApiError('NOT_FOUND', 'Sesi tidak ditemukan', 404);
  res.json({ ok: true, data: { session }, meta: nowMeta() });
}));

bimbelRouter.post('/bimbel/sessions', createSchedule, asyncHandler(async (req, res) => {
  const p = sessionPayload(req.body ?? {});
  const session = await withTransaction(async (client) => {
    await validateScheduleTemplate(client, p);
    await checkConflicts(client, p);
    const { rows } = await client.query(
      `INSERT INTO bimbel_sessions (program_id, tutor_id, room_id, schedule_id, session_date, start_time, end_time, status, notes, meeting_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [p.programId, p.tutorId, p.roomId, p.scheduleId, p.date, p.startTime, p.endTime, p.status, p.notes, p.meetingUrl]
    );
    const id = rows[0].id;
    for (const siswaId of p.siswaIds) {
      await client.query('INSERT INTO bimbel_session_students (session_id, siswa_id) VALUES ($1,$2)', [id, siswaId]);
    }
    return loadSession(client, id);
  });
  res.status(201).json({ ok: true, data: { session }, meta: nowMeta() });
}));

bimbelRouter.post('/bimbel/sessions/generate', createSchedule, asyncHandler(async (req, res) => {
  const body = req.body ?? {};
  const programId = parseId(String(body.program_id ?? ''), 'program_id');
  const scheduleId = parseId(String(body.schedule_id ?? ''), 'schedule_id');
  const tutorId = parseId(String(body.tutor_id ?? ''), 'tutor_id');
  const startDate = requireDate(body.start_date, 'start_date');
  const endDate = requireDate(body.end_date, 'end_date');
  if (endDate < startDate) {
    throw new ApiError('VALIDATION_ERROR', 'end_date harus setelah start_date', 422);
  }
  const status = body.status ?? 'scheduled';
  if (!SESSION_STATUSES.includes(status)) {
    throw new ApiError('VALIDATION_ERROR', 'status sesi tidak valid', 422);
  }
  const result = await withTransaction(async (client) => {
    const { rows: tplRows } = await client.query(
      `SELECT id, program_id, day, to_char(start_time, 'HH24:MI') AS start_time,
              to_char(end_time, 'HH24:MI') AS end_time, room_id
         FROM program_belajar_schedules WHERE id = $1`,
      [scheduleId]
    );
    const tpl = tplRows[0];
    if (!tpl || Number(tpl.program_id) !== programId) {
      throw new ApiError('VALIDATION_ERROR', 'schedule_id bukan jadwal recurring paket ini', 422);
    }
    const roomId = body.room_id ? parseId(String(body.room_id)) : tpl.room_id;
    if (!roomId) {
      throw new ApiError('VALIDATION_ERROR', 'room_id wajib diisi bila template tidak memiliki ruang', 422);
    }
    let siswaIds;
    if (Array.isArray(body.siswa_ids) && body.siswa_ids.length) {
      siswaIds = [...new Set(body.siswa_ids.map((v) => parseId(String(v))))];
    } else {
      const { rows } = await client.query(
        `SELECT DISTINCT siswa_id FROM bimbel_enrollments WHERE program_id = $1 AND status = 'active' ORDER BY siswa_id`,
        [programId]
      );
      siswaIds = rows.map((r) => r.siswa_id);
    }
    if (!siswaIds.length) {
      throw new ApiError('VALIDATION_ERROR', 'Tidak ada siswa aktif pada paket ini; isi siswa_ids secara eksplisit', 422);
    }
    const notes = optionalText(body.notes, 1000);
    const created = [];
    const skippedExisting = [];
    const skippedConflicts = [];
    for (let date = startDate; date <= endDate; date = addDaysISO(date, 1)) {
      if (weekdayName(date) !== tpl.day) continue;
      const exists = await client.query(
        'SELECT id FROM bimbel_sessions WHERE schedule_id = $1 AND session_date = $2::date',
        [scheduleId, date]
      );
      if (exists.rows[0]) { skippedExisting.push(date); continue; }
      const p = {
        scheduleId, programId, tutorId, roomId: Number(roomId), date,
        startTime: tpl.start_time, endTime: tpl.end_time, status, siswaIds,
        sessionId: null, notes
      };
      try {
        await validateScheduleTemplate(client, p);
        await checkConflicts(client, p);
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          skippedConflicts.push({ date, message: error.message });
          continue;
        }
        throw error;
      }
      const { rows } = await client.query(
        `INSERT INTO bimbel_sessions (program_id, tutor_id, room_id, schedule_id, session_date, start_time, end_time, status, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [programId, tutorId, roomId, scheduleId, date, tpl.start_time, tpl.end_time, status, notes]
      );
      const id = rows[0].id;
      for (const siswaId of siswaIds) {
        await client.query('INSERT INTO bimbel_session_students (session_id, siswa_id) VALUES ($1,$2)', [id, siswaId]);
      }
      created.push(id);
    }
    return { created: created.length, session_ids: created, skipped_existing: skippedExisting, skipped_conflicts: skippedConflicts };
  });
  res.status(201).json({ ok: true, data: result, meta: nowMeta() });
}));

bimbelRouter.post('/bimbel/sessions/:id/duplicate', createSchedule, asyncHandler(async (req, res) => {
  const sourceId = parseId(req.params.id);
  const session = await withTransaction(async (client) => {
    const src = await loadSession(client, sourceId);
    if (!src) throw new ApiError('NOT_FOUND', 'Sesi tidak ditemukan', 404);
    const newDate = req.body?.date
      ? requireDate(req.body.date, 'date')
      : addDaysISO(String(src.session_date).slice(0, 10), 7);
    const p = {
      scheduleId: src.schedule_id ?? null,
      programId: src.program_id,
      tutorId: src.tutor_id,
      roomId: src.room_id,
      date: newDate,
      startTime: String(src.start_time).slice(0, 5),
      endTime: String(src.end_time).slice(0, 5),
      status: req.body?.status ?? 'scheduled',
      siswaIds: src.siswa_ids ?? [],
      sessionId: null,
      notes: src.notes ?? null,
      meetingUrl: src.meeting_url ?? null
    };
    if (!p.siswaIds.length) {
      throw new ApiError('VALIDATION_ERROR', 'Sesi sumber tidak memiliki siswa', 422);
    }
    await validateScheduleTemplate(client, p);
    await checkConflicts(client, p);
    const { rows } = await client.query(
      `INSERT INTO bimbel_sessions (program_id, tutor_id, room_id, schedule_id, session_date, start_time, end_time, status, notes, meeting_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [p.programId, p.tutorId, p.roomId, p.scheduleId, p.date, p.startTime, p.endTime, p.status, p.notes, p.meetingUrl]
    );
    const id = rows[0].id;
    for (const siswaId of p.siswaIds) {
      await client.query('INSERT INTO bimbel_session_students (session_id, siswa_id) VALUES ($1,$2)', [id, siswaId]);
    }
    return loadSession(client, id);
  });
  res.status(201).json({ ok: true, data: { session }, meta: nowMeta() });
}));

bimbelRouter.put('/bimbel/sessions/:id', updateSchedule, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const p = sessionPayload(req.body ?? {});
  const session = await withTransaction(async (client) => {
    const found = await client.query('SELECT id, meeting_url FROM bimbel_sessions WHERE id=$1', [id]);
    if (!found.rows[0]) throw new ApiError('NOT_FOUND', 'Sesi tidak ditemukan', 404);
    if (req.body?.meeting_url === undefined) p.meetingUrl = found.rows[0].meeting_url ?? null;
    await validateScheduleTemplate(client, p);
    // sesi cancelled/rescheduled/no_show tidak dihitung; tetap validasi konflik bila sesi aktif
    if (!NOT_COUNTED.includes(p.status) && p.status !== 'no_show') {
      await checkConflicts(client, { ...p, sessionId: id });
    }
    await client.query(
      `UPDATE bimbel_sessions SET program_id=$2, tutor_id=$3, room_id=$4, schedule_id=$5,
         session_date=$6, start_time=$7, end_time=$8, status=$9, notes=$10, meeting_url=$11 WHERE id=$1`,
      [id, p.programId, p.tutorId, p.roomId, p.scheduleId, p.date, p.startTime, p.endTime, p.status, p.notes, p.meetingUrl]
    );
    await client.query('DELETE FROM bimbel_session_students WHERE session_id=$1', [id]);
    for (const siswaId of p.siswaIds) {
      await client.query('INSERT INTO bimbel_session_students (session_id, siswa_id) VALUES ($1,$2)', [id, siswaId]);
    }
    return loadSession(client, id);
  });
  res.json({ ok: true, data: { session }, meta: nowMeta() });
}));

bimbelRouter.patch('/bimbel/sessions/:id/status', updateSchedule, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const status = req.body?.status;
  if (!SESSION_STATUSES.includes(status)) throw new ApiError('VALIDATION_ERROR', 'status sesi tidak valid');
  const { rows } = await query('UPDATE bimbel_sessions SET status=$2 WHERE id=$1 RETURNING *', [id, status]);
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Sesi tidak ditemukan', 404);
  res.json({ ok: true, data: { session: rows[0] }, meta: nowMeta() });
}));

bimbelRouter.delete('/bimbel/sessions/:id', deleteSchedule, asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM bimbel_sessions WHERE id=$1', [parseId(req.params.id)]);
  if (!rowCount) throw new ApiError('NOT_FOUND', 'Sesi tidak ditemukan', 404);
  res.json({ ok: true, data: { deleted: true }, meta: nowMeta() });
}));

// ---------------- Attendance ----------------
bimbelRouter.patch('/bimbel/sessions/:id/attendance', updateSchedule, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const session = await query('SELECT id FROM bimbel_sessions WHERE id=$1', [id]);
  if (!session.rows[0]) throw new ApiError('NOT_FOUND', 'Sesi tidak ditemukan', 404);
  const ATT = ['present', 'absent', 'excused'];
  await withTransaction(async (client) => {
    if (req.body?.tutor_attendance !== undefined) {
      const a = req.body.tutor_attendance;
      const status = typeof a === 'string' ? a : a?.status;
      if (!ATT.includes(status)) throw new ApiError('VALIDATION_ERROR', 'status kehadiran tutor tidak valid');
      await client.query(
        `INSERT INTO bimbel_attendance (session_id, kind, siswa_id, status, notes)
         VALUES ($1,'tutor',NULL,$2,$3)
         ON CONFLICT (session_id) WHERE kind='tutor'
         DO UPDATE SET status=EXCLUDED.status, notes=EXCLUDED.notes, recorded_at=now()`,
        [id, status, optionalText(typeof a === 'object' ? a?.notes : null)]
      );
    }
    const list = req.body?.siswa ?? req.body?.students ?? req.body?.attendance ?? [];
    for (const item of Array.isArray(list) ? list : []) {
      const siswaId = parseId(String(item?.siswa_id ?? ''));
      const status = item?.status ?? 'present';
      if (!ATT.includes(status)) throw new ApiError('VALIDATION_ERROR', 'status kehadiran siswa tidak valid');
      const member = await client.query('SELECT 1 FROM bimbel_session_students WHERE session_id=$1 AND siswa_id=$2', [id, siswaId]);
      if (!member.rows[0]) throw new ApiError('VALIDATION_ERROR', `Siswa ${siswaId} bukan peserta sesi ini`);
      await client.query(
        `INSERT INTO bimbel_attendance (session_id, kind, siswa_id, status, notes)
         VALUES ($1,'siswa',$2,$3,$4)
         ON CONFLICT (session_id, siswa_id) WHERE kind='siswa'
         DO UPDATE SET status=EXCLUDED.status, notes=EXCLUDED.notes, recorded_at=now()`,
        [id, siswaId, status, optionalText(item?.notes)]
      );
    }
  });
  const found = await loadSession(null, id);
  res.json({ ok: true, data: { session: found }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/sessions/:id/attendance', readSchedule, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await query('SELECT * FROM bimbel_attendance WHERE session_id=$1 ORDER BY id', [id]);
  res.json({ ok: true, data: { attendance: rows }, meta: nowMeta() });
}));

// ---------------- Billing ----------------
function invoiceStatus(paid, total, current) {
  if (current === 'cancelled') return 'cancelled';
  const net = Math.max(0, Number(total) || 0);
  if (net === 0 || paid >= net) return 'paid';
  if (paid > 0) return 'partial';
  return 'unpaid';
}

async function refreshInvoiceStatus(client, invoiceId) {
  const { rows } = await client.query(
    `SELECT i.amount, i.discount_amount, i.status, COALESCE(SUM(p.amount),0) AS paid
     FROM bimbel_invoices i LEFT JOIN bimbel_payments p ON p.invoice_id=i.id
     WHERE i.id=$1 GROUP BY i.id`, [invoiceId]
  );
  if (!rows[0]) return;
  const net = Math.max(0, Number(rows[0].amount) - Number(rows[0].discount_amount ?? 0));
  const status = invoiceStatus(Number(rows[0].paid), net, rows[0].status);
  await client.query('UPDATE bimbel_invoices SET status=$2 WHERE id=$1', [invoiceId, status]);
}

const INVOICE_SELECT = `
  SELECT i.*, i.due_date::text AS due_date, i.period_month::text AS period_month,
         GREATEST(i.amount - i.discount_amount, 0) AS total_amount,
         COALESCE(paid.total,0) AS paid_total,
         GREATEST(i.amount - i.discount_amount - COALESCE(paid.total,0),0) AS remaining
  FROM bimbel_invoices i
  LEFT JOIN (SELECT invoice_id, SUM(amount) AS total FROM bimbel_payments GROUP BY invoice_id) paid ON paid.invoice_id=i.id`;

// generate tagihan bulanan (idempotent; tanpa denda; tanpa pro-rata)
bimbelRouter.post('/bimbel/billing/generate', createBilling, asyncHandler(async (req, res) => {
  const period = periodMonth(req.body?.year, req.body?.month);
  const { rows } = await query(
    `INSERT INTO bimbel_invoices (siswa_id, program_id, enrollment_id, kind, period_month, due_date, amount, discount_amount, status)
     SELECT e.siswa_id, e.program_id, e.id, 'monthly', $1::date,
            ($1::date + (COALESCE(p.monthly_due_day, 1) - 1) * INTERVAL '1 day')::date,
            COALESCE(e.monthly_amount, p.monthly_amount, 0),
            LEAST(COALESCE(e.discount_amount, 0), COALESCE(e.monthly_amount, p.monthly_amount, 0)),
            CASE WHEN COALESCE(e.monthly_amount, p.monthly_amount, 0)
                      - LEAST(COALESCE(e.discount_amount, 0), COALESCE(e.monthly_amount, p.monthly_amount, 0)) <= 0
                 THEN 'paid' ELSE 'unpaid' END
     FROM bimbel_enrollments e
     JOIN program_belajar p ON p.id = e.program_id
     WHERE e.status='active'
       AND (e.billing_model='bulanan'
            OR (e.billing_model IS NULL AND p.billing_mode='monthly'))
       AND (p.billing_start_date IS NULL
            OR p.billing_start_date <= ($1::date + INTERVAL '1 month' - INTERVAL '1 day')::date)
       AND ($2::bigint IS NULL OR e.id=$2)
     ON CONFLICT DO NOTHING
     RETURNING *`,
    [period, req.body?.enrollment_id ? parseId(String(req.body.enrollment_id)) : null]
  );
  const created = rows.length;
  const list = await query(
    `${INVOICE_SELECT} WHERE i.kind='monthly' AND i.period_month=$1 ORDER BY i.id`, [period]
  );
  try {
    const recipientIds = [...new Set(rows.map((row) => row.siswa_id).filter(Boolean))];
    if (recipientIds.length) {
      const recipients = await query(
        'SELECT id, nama, wa_orang_tua FROM siswa WHERE id = ANY($1::bigint[])',
        [recipientIds]
      );
      const byId = new Map(recipients.rows.map((row) => [String(row.id), row]));
      for (const invoice of rows) {
        const student = byId.get(String(invoice.siswa_id));
        if (!student?.wa_orang_tua) continue;
        const total = Number(invoice.amount ?? 0) - Number(invoice.discount_amount ?? 0);
        const dueText = invoice.due_date ? String(invoice.due_date).slice(0, 10) : '-';
        await enqueueWhatsApp({
          toWa: student.wa_orang_tua,
          templateKey: 'billing.reminder',
          messageText: `Halo, tagihan bimbel untuk ${student.nama} periode ${String(invoice.period_month).slice(0, 10)} sebesar Rp${Math.max(0, total).toLocaleString('id-ID', { maximumFractionDigits: 0 })} jatuh tempo ${dueText}. Terima kasih.`,
          payload: { invoice_id: invoice.id, siswa_id: invoice.siswa_id }
        });
      }
    }
  } catch (error) {
    console.error('enqueue tagihan WA gagal:', error?.message ?? error);
  }
  res.json({ ok: true, data: { created, invoices: list.rows }, meta: nowMeta() });
}));

// upfront full/cicilan di awal; tenor konfigurabel; pecah rata + sisa pembulatan tenor terakhir; tanpa denda; tanpa pro-rata
bimbelRouter.post('/bimbel/enrollments/:id/upfront', createBilling, asyncHandler(async (req, res) => {
  const enrollmentId = parseId(req.params.id);
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT e.*, p.biaya, p.billing_mode, p.upfront_installments
       FROM bimbel_enrollments e JOIN program_belajar p ON p.id=e.program_id WHERE e.id=$1`, [enrollmentId]
    );
    const e = rows[0];
    if (!e) throw new ApiError('NOT_FOUND', 'Enrollment tidak ditemukan', 404);
    const existing = await client.query(
      `SELECT 1 FROM bimbel_invoices WHERE enrollment_id=$1 AND kind='upfront_installment' LIMIT 1`, [enrollmentId]
    );
    if (existing.rows[0]) {
      const cur = await client.query(`${INVOICE_SELECT} WHERE i.enrollment_id=$1 AND i.kind='upfront_installment' ORDER BY i.installment_no`, [enrollmentId]);
      return { created: 0, invoices: cur.rows };
    }
    const total = Math.round(money(e.biaya, 'total') || 0);
    const N = req.body?.installments !== undefined
      ? requirePositiveInt(req.body.installments, 'installments', 1, 360)
      : requirePositiveInt(e.upfront_installments ?? 1, 'upfront_installments', 1, 360);
    const base = Math.floor(total / N);
    const last = total - base * (N - 1);
    const due = e.started_at ? new Date(e.started_at) : new Date();
    const dueDate = due.toISOString().slice(0, 10);
    const invoices = [];
    for (let i = 1; i <= N; i++) {
      const amount = i === N ? last : base;
      const discount = Math.min(amount, Math.round(money(e.discount_amount ?? 0, 'discount_amount') || 0));
      const { rows: ins } = await client.query(
        `INSERT INTO bimbel_invoices (siswa_id, program_id, enrollment_id, kind, due_date, installment_no, installment_total, amount, discount_amount, status)
         VALUES ($1,$2,$3,'upfront_installment',$4,$5,$6,$7,$8,$9) RETURNING id`,
        [e.siswa_id, e.program_id, e.id, dueDate, i, N, String(amount), String(discount), amount - discount === 0 ? 'paid' : 'unpaid']
      );
      const full = await client.query(`${INVOICE_SELECT} WHERE i.id=$1`, [ins[0].id]);
      invoices.push(full.rows[0]);
    }
    return { created: N, invoices };
  });
  res.status(201).json({ ok: true, data: result, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/invoices', readBilling, asyncHandler(async (req, res) => {
  const params = [];
  let where = 'WHERE 1=1';
  if (req.query.siswa_id) { params.push(parseId(String(req.query.siswa_id))); where += ` AND i.siswa_id=$${params.length}`; }
  if (req.query.program_id) { params.push(parseId(String(req.query.program_id))); where += ` AND i.program_id=$${params.length}`; }
  if (req.query.status) { params.push(String(req.query.status)); where += ` AND i.status=$${params.length}`; }
  if (req.query.kind) { params.push(String(req.query.kind)); where += ` AND i.kind=$${params.length}`; }
  if (req.query.period_month) { params.push(requireDate(String(req.query.period_month), 'period_month')); where += ` AND i.period_month=$${params.length}`; }
  const { rows } = await query(`${INVOICE_SELECT} ${where} ORDER BY i.id DESC`, params);
  const { rows: statusRows } = await query(`SELECT status, count(*)::int AS total FROM bimbel_invoices GROUP BY status`);
  const counts = { unpaid: 0, paid: 0 };
  for (const r of statusRows) { if (r.status in counts) counts[r.status] = r.total; }
  res.json({ ok: true, data: { invoices: rows, counts }, meta: nowMeta() });
}));

bimbelRouter.post('/bimbel/siswa/:id/billing', createBilling, asyncHandler(async (req, res) => {
  const siswaId = parseId(req.params.id);
  const enrollmentResult = await query(
    `SELECT e.*, p.biaya, p.billing_mode, p.monthly_amount AS program_monthly_amount,
            p.monthly_due_day AS program_monthly_due_day,
            p.billing_start_date, p.upfront_installments
       FROM bimbel_enrollments e JOIN program_belajar p ON p.id=e.program_id
      WHERE e.siswa_id=$1 AND e.status='active' ORDER BY e.id DESC LIMIT 1`, [siswaId]
  );
  const e = enrollmentResult.rows[0];
  if (!e) throw new ApiError('NOT_FOUND', 'Enrollment aktif tidak ditemukan', 404);
  const existing = (await query('SELECT * FROM bimbel_invoices WHERE enrollment_id=$1 ORDER BY id', [e.id])).rows;
  const insert = async (kind, dueDate, amount, installmentNo = null, installmentTotal = null, periodMonth = null) => {
    const gross = Math.max(0, Math.round(Number(amount) || 0));
    const discount = Math.min(gross, Math.round(money(e.discount_amount ?? 0, 'discount_amount') || 0));
    const inserted = await query(
      `INSERT INTO bimbel_invoices
         (siswa_id, program_id, enrollment_id, kind, period_month, due_date,
          installment_no, installment_total, amount, discount_amount, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING RETURNING *`,
      [siswaId, e.program_id, e.id, kind, periodMonth, dueDate, installmentNo, installmentTotal,
       String(gross), String(discount), gross - discount === 0 ? 'paid' : 'unpaid']
    );
    return inserted.rows.length;
  };
  let created = 0;
  const upfront = existing.filter((i) => i.kind === 'upfront_installment');
  if (upfront.length) {
    const total = Math.round(money(e.biaya, 'total') || 0);
    const N = Math.max(1, Number(upfront[0].installment_total ?? e.upfront_installments ?? 1));
    const maxNo = Math.max(...upfront.map((i) => Number(i.installment_no ?? 0)));
    if (maxNo < N) {
      const base = Math.floor(total / N); const last = total - base * (N - 1);
      const amount = maxNo + 1 === N ? last : base;
      const startRow = upfront.find((i) => Number(i.installment_no) === 1) ?? upfront[0];
      const start = toDateOnly(startRow.due_date);
      const dueDate = addMonthsISO(start, maxNo);
      created = await insert('upfront_installment', dueDate, amount, maxNo + 1, N);
    }
  } else if (e.payment_type === 'upfront' || (!e.payment_type && e.billing_mode === 'upfront')) {
    const start = toDateOnly(e.started_at) || new Date().toISOString().slice(0, 10);
    created = await insert('upfront_installment', start, Math.round(money(e.biaya, 'total') || 0), 1, 1);
  } else {
    const monthly = existing.filter((i) => i.kind === 'monthly').sort((a, b) => String(a.period_month).localeCompare(String(b.period_month)));
    let period;
    if (monthly.length) {
      const lastPeriod = toDateOnly(monthly[monthly.length - 1].period_month);
      period = addMonthsISO(lastPeriod.slice(0, 8) + '01', 1);
    } else {
      const start = toDateOnly(e.started_at) || toDateOnly(e.billing_start_date) || new Date().toISOString().slice(0, 10);
      period = start.slice(0, 8) + '01';
    }
    const day = Number(e.monthly_due_day ?? e.program_monthly_due_day ?? 1); const d = new Date(period + 'T00:00:00Z');
    const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, lastDay));
    created = await insert('monthly', d.toISOString().slice(0, 10), Math.round(money(e.monthly_amount ?? e.program_monthly_amount ?? 0, 'monthly_amount') || 0), null, null, period);
  }
  res.status(201).json({ ok: true, data: { created }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/invoices/download', readBilling, asyncHandler(async (req, res) => {
  const invoices = (await query(`${INVOICE_SELECT} ORDER BY i.id DESC`)).rows;
  const siswaRows = (await query('SELECT id, nama, jenjang_id FROM siswa')).rows;
  const jenjangRows = (await query('SELECT id, kode, nama FROM jenjang')).rows;
  const programRows = (await query('SELECT id, name FROM program_belajar')).rows;
  const siswaMap = new Map(siswaRows.map((x) => [String(x.id), x]));
  const jenjangMap = new Map(jenjangRows.map((x) => [String(x.id), x]));
  const programMap = new Map(programRows.map((x) => [String(x.id), x]));
  const nameFilter = String(req.query.name ?? '').toLowerCase();
  const status = String(req.query.status ?? 'all');
  const from = req.query.from ? String(req.query.from).slice(0, 10) : '';
  const to = req.query.to ? String(req.query.to).slice(0, 10) : '';
  const rows = invoices.filter((i) => {
    const s = siswaMap.get(String(i.siswa_id));
    const nameMatch = !nameFilter || String(s?.nama ?? '').toLowerCase().includes(nameFilter);
    const statusMatch = status === 'all' || i.status === status;
    const due = i.due_date ? String(i.due_date).slice(0, 10) : '';
    return nameMatch && statusMatch && (!from || (due && due >= from)) && (!to || (due && due <= to));
  });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Keuangan');
  sheet.columns = [
    { header: 'Nama Siswa', key: 'nama', width: 28 }, { header: 'Jenjang', key: 'jenjang', width: 22 },
    { header: 'Program Belajar', key: 'program', width: 30 }, { header: 'Jenis Billing', key: 'kind', width: 22 },
    { header: 'Periode', key: 'periode', width: 30 }, { header: 'Cicilan', key: 'cicilan', width: 12 },
    { header: 'Jumlah', key: 'jumlah', width: 18 }, { header: 'Diskon', key: 'diskon', width: 16 },
    { header: 'Total', key: 'total', width: 18 }, { header: 'Dibayar', key: 'dibayar', width: 18 },
    { header: 'Sisa', key: 'sisa', width: 18 }, { header: 'Status', key: 'status', width: 14 }
  ];
  for (const i of rows) {
    const s = siswaMap.get(String(i.siswa_id));
    const j = s ? jenjangMap.get(String(s.jenjang_id)) : null;
    const periode = [i.period_month, i.due_date].filter(Boolean).join(' ');
    const diskon = Number(i.discount_amount ?? 0);
    const total = Number(i.amount) - diskon;
    sheet.addRow({
      nama: s?.nama ?? '', jenjang: [j?.kode, j?.nama].filter(Boolean).join(' — '),
      program: programMap.get(String(i.program_id))?.name ?? '', kind: i.kind, periode,
      cicilan: i.installment_no ? `${i.installment_no}/${i.installment_total}` : '', jumlah: Number(i.amount),
      diskon, total, dibayar: Number(i.paid_total ?? 0), sisa: Number(i.remaining ?? total), status: i.status
    });
  }
  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="keuangan.xlsx"');
  res.send(Buffer.from(buffer));
}));

bimbelRouter.get('/bimbel/invoices/:id', readBilling, asyncHandler(async (req, res) => {
  const { rows } = await query(`${INVOICE_SELECT} WHERE i.id=$1`, [parseId(req.params.id)]);
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Tagihan tidak ditemukan', 404);
  const payments = await query('SELECT * FROM bimbel_payments WHERE invoice_id=$1 ORDER BY id', [rows[0].id]);
  res.json({ ok: true, data: { invoice: rows[0], payments: payments.rows }, meta: nowMeta() });
}));

bimbelRouter.put('/bimbel/invoices/:id/discount', updateBilling, asyncHandler(async (req, res) => {
  const invoiceId = parseId(req.params.id);
  const amount = Math.round(money(req.body?.discount_amount ?? req.body?.amount ?? 0, 'discount_amount') || 0);
  const note = optionalText(req.body?.discount_note ?? req.body?.note, 255);
  if (amount > 0 && !note) throw new ApiError('VALIDATION_ERROR', 'Alasan diskon wajib diisi', 422);
  const invoice = await withTransaction(async (client) => {
    const found = await client.query(
      'SELECT id, status, amount FROM bimbel_invoices WHERE id=$1 FOR UPDATE', [invoiceId]
    );
    const current = found.rows[0];
    if (!current) throw new ApiError('NOT_FOUND', 'Tagihan tidak ditemukan', 404);
    if (current.status === 'cancelled') throw new ApiError('CONFLICT', 'Tagihan dibatalkan', 409);
    if (cents(amount) > cents(current.amount)) {
      throw new ApiError('VALIDATION_ERROR', 'Diskon tidak boleh melebihi nominal tagihan', 422);
    }
    await client.query(
      `UPDATE bimbel_invoices
          SET discount_amount=$2, discount_note=$3, discount_updated_by=$4, discount_updated_at=now()
        WHERE id=$1`,
      [invoiceId, String(amount), note, req.auth.user.id]
    );
    await refreshInvoiceStatus(client, invoiceId);
    const { rows } = await client.query(`${INVOICE_SELECT} WHERE i.id=$1`, [invoiceId]);
    return rows[0];
  });
  await logAudit(req, 'billing.invoice.discount', 'bimbel_invoice', invoiceId, {
    discount_amount: String(amount), note: note || null, status: invoice.status
  });
  res.json({ ok: true, data: { invoice }, meta: nowMeta() });
}));

bimbelRouter.post('/bimbel/invoices/:id/payments', createBilling, asyncHandler(async (req, res) => {
  const invoiceId = parseId(req.params.id);
  const amount = money(req.body?.amount, 'amount');
  if (amount <= 0) throw new ApiError('VALIDATION_ERROR', 'amount harus > 0');
  const paidAt = requireDateTime(req.body?.paid_at, 'paid_at');
  const invoice = await withTransaction(async (client) => {
    // Lock baris tagihan agar dua pembayaran bersamaan tidak bisa melewati sisa saldo.
    const found = await client.query(
      'SELECT id, status, amount, discount_amount FROM bimbel_invoices WHERE id=$1 FOR UPDATE', [invoiceId]
    );
    const current = found.rows[0];
    if (!current) throw new ApiError('NOT_FOUND', 'Tagihan tidak ditemukan', 404);
    if (current.status === 'cancelled') throw new ApiError('CONFLICT', 'Tagihan dibatalkan', 409);

    const totals = await client.query(
      'SELECT COALESCE(SUM(amount),0) AS paid FROM bimbel_payments WHERE invoice_id=$1', [invoiceId]
    );
    const paidCents = cents(totals.rows[0].paid);
    const invoiceCents = cents(current.amount) - cents(current.discount_amount ?? 0);
    const remainingCents = Math.max(0, invoiceCents - paidCents);
    if (current.status === 'paid' || remainingCents <= 0) {
      throw new ApiError('CONFLICT', 'Tagihan sudah lunas', 422);
    }
    if (cents(amount) > remainingCents) {
      const remaining = (remainingCents / 100).toFixed(2);
      throw new ApiError('CONFLICT', `Pembayaran melebihi sisa tagihan (${remaining})`, 422);
    }

    await client.query(
      `INSERT INTO bimbel_payments (invoice_id, amount, method, reference, paid_at)
       VALUES ($1,$2,$3,$4,$5)`,
      [invoiceId, amount, optionalText(req.body?.method ?? 'cash', 32),
       optionalText(req.body?.reference, 128), paidAt]
    );
    await refreshInvoiceStatus(client, invoiceId);
    const { rows } = await client.query(`${INVOICE_SELECT} WHERE i.id=$1`, [invoiceId]);
    return rows[0];
  });
  await logAudit(req, 'billing.invoice.payment', 'bimbel_invoice', invoiceId, {
    amount: String(amount), method: optionalText(req.body?.method ?? 'cash', 32), status: invoice.status
  });
  res.status(201).json({ ok: true, data: { invoice }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/invoices/:id/payments', readBilling, asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM bimbel_payments WHERE invoice_id=$1 ORDER BY id', [parseId(req.params.id)]);
  res.json({ ok: true, data: { payments: rows }, meta: nowMeta() });
}));

// ---------------- Payout pengajar ----------------
async function performedSessions(run, tutorId, period) {
  const { rows } = await run(
    `SELECT s.* FROM bimbel_sessions s
     WHERE s.tutor_id=$1
       AND s.session_date >= $2::date AND s.session_date < ($2::date + INTERVAL '1 month')
       AND s.status='completed'
       AND NOT EXISTS (SELECT 1 FROM bimbel_attendance a WHERE a.session_id=s.id AND a.kind='tutor' AND a.status='absent')
     ORDER BY s.session_date, s.start_time, s.id`,
    [tutorId, period]
  );
  return rows;
}

bimbelRouter.post('/bimbel/payouts/generate', createPayouts, asyncHandler(async (req, res) => {
  const period = periodMonth(req.body?.year, req.body?.month);
  const result = await withTransaction(async (client) => {
    const tutors = await client.query('SELECT id, name, email, phone, notes, is_active, fee_mode, fee_amount, per_session_rate, created_at, updated_at, username, must_change_password FROM tutors WHERE is_active=true ORDER BY id');
    const before = await client.query(
      'SELECT tutor_id FROM tutor_payouts WHERE period_month=$1', [period]
    );
    const existed = new Set(before.rows.map((row) => String(row.tutor_id)));
    for (const t of tutors.rows) {
      const sessions = await performedSessions(client.query.bind(client), t.id, period);
      const count = sessions.length;
      const amount = t.fee_mode === 'per_session'
        ? Math.round((Number(t.per_session_rate) * count + Number.EPSILON) * 100) / 100
        : Number(t.fee_amount);
      // Unik (tutor_id, period_month). Hanya payout pending yang boleh
      // direkonsiliasi ulang; paid/cancelled tidak pernah dibuka kembali.
      await client.query(
        `INSERT INTO tutor_payouts (tutor_id, period_month, fee_mode, performed_sessions, amount, status)
         VALUES ($1,$2,$3,$4,$5,'pending')
         ON CONFLICT (tutor_id, period_month) DO UPDATE
           SET performed_sessions=EXCLUDED.performed_sessions,
               amount=EXCLUDED.amount,
               fee_mode=EXCLUDED.fee_mode
         WHERE tutor_payouts.status = 'pending'`,
        [t.id, period, t.fee_mode, count, amount]
      );
    }
    const all = await client.query(
      `${PAYOUT_SELECT} WHERE po.period_month=$1 ORDER BY po.tutor_id, po.id`, [period]
    );
    const created = all.rows.filter((row) => !existed.has(String(row.tutor_id))).length;
    return { created, generated: all.rows.length, payouts: all.rows };
  });
  res.json({ ok: true, data: result, meta: nowMeta() });
}));

const PAYOUT_SELECT = `
  SELECT po.*, po.period_month::text AS period_month, COALESCE(pay.total,0) AS paid_total, GREATEST(po.amount - COALESCE(pay.total,0),0) AS remaining
  FROM tutor_payouts po
  LEFT JOIN (SELECT payout_id, SUM(amount) AS total FROM tutor_payout_payments GROUP BY payout_id) pay ON pay.payout_id=po.id`;

bimbelRouter.get('/bimbel/payouts', readPayouts, asyncHandler(async (req, res) => {
  const params = [];
  let where = 'WHERE 1=1';
  if (req.query.tutor_id) { params.push(parseId(String(req.query.tutor_id))); where += ` AND po.tutor_id=$${params.length}`; }
  if (req.query.status) { params.push(String(req.query.status)); where += ` AND po.status=$${params.length}`; }
  if (req.query.period_month) { params.push(requireDate(String(req.query.period_month), 'period_month')); where += ` AND po.period_month=$${params.length}`; }
  const { rows } = await query(`${PAYOUT_SELECT} ${where} ORDER BY po.id DESC`, params);
  res.json({ ok: true, data: { payouts: rows }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/payouts/:id', readPayouts, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await query(`${PAYOUT_SELECT} WHERE po.id=$1`, [id]);
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Payout tidak ditemukan', 404);
  const payments = await query('SELECT * FROM tutor_payout_payments WHERE payout_id=$1 ORDER BY id', [id]);
  res.json({ ok: true, data: { payout: rows[0], payments: payments.rows }, meta: nowMeta() });
}));

// rekonsiliasi sesi terlaksana
bimbelRouter.get('/bimbel/payouts/:id/reconciliation', readPayouts, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await query('SELECT * FROM tutor_payouts WHERE id=$1', [id]);
  const payout = rows[0];
  if (!payout) throw new ApiError('NOT_FOUND', 'Payout tidak ditemukan', 404);
  const sessions = await performedSessions(query, payout.tutor_id, payout.period_month);
  const tutor = (await query('SELECT id, name, email, phone, notes, is_active, fee_mode, fee_amount, per_session_rate, created_at, updated_at, username, must_change_password FROM tutors WHERE id=$1', [payout.tutor_id])).rows[0];
  const computed = payout.fee_mode === 'per_session'
    ? Math.round((Number(tutor.per_session_rate) * sessions.length + Number.EPSILON) * 100) / 100
    : Number(tutor.fee_amount);
  // sesi di periode yang TIDAK dihitung (dibatalkan/reschedule/no-show)
  const excluded = await query(
    `SELECT s.id, s.session_date, s.status, s.start_time, s.end_time,
       EXISTS (SELECT 1 FROM bimbel_attendance a WHERE a.session_id=s.id AND a.kind='tutor' AND a.status='absent') AS tutor_absent
     FROM bimbel_sessions s
     WHERE s.tutor_id=$1 AND s.session_date >= $2::date AND s.session_date < ($2::date + INTERVAL '1 month')
       AND NOT (s.status='completed' AND NOT EXISTS (SELECT 1 FROM bimbel_attendance a WHERE a.session_id=s.id AND a.kind='tutor' AND a.status='absent'))
     ORDER BY s.session_date, s.id`,
    [payout.tutor_id, payout.period_month]
  );
  res.json({
    ok: true,
    data: {
      payout,
      performed_sessions: sessions.length,
      performed: sessions,
      excluded_sessions: excluded.rows,
      computed_amount: computed,
      stored_amount: Number(payout.amount),
      matches: computed === Number(payout.amount) && sessions.length === payout.performed_sessions
    },
    meta: nowMeta()
  });
}));

bimbelRouter.put('/bimbel/payouts/:id/status', updatePayouts, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const status = req.body?.status;
  if (!['pending', 'paid', 'cancelled'].includes(status)) throw new ApiError('VALIDATION_ERROR', 'status payout tidak valid');
  const { rows } = await query('UPDATE tutor_payouts SET status=$2 WHERE id=$1 RETURNING *', [id, status]);
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Payout tidak ditemukan', 404);
  await logAudit(req, 'payout.status', 'tutor_payout', id, { status });
  res.json({ ok: true, data: { payout: rows[0] }, meta: nowMeta() });
}));

bimbelRouter.post('/bimbel/payouts/:id/pay', createPayouts, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const amount = money(req.body?.amount, 'amount');
  if (amount <= 0) throw new ApiError('VALIDATION_ERROR', 'amount harus > 0');
  const reference = optionalText(req.body?.reference, 128);
  const paidAt = requireDateTime(req.body?.paid_at, 'paid_at');
  const result = await withTransaction(async (client) => {
    // Lock payout: cek status + sisa + insert berjalan atomik.
    const found = await client.query(
      'SELECT id, status, amount FROM tutor_payouts WHERE id=$1 FOR UPDATE', [id]
    );
    const current = found.rows[0];
    if (!current) throw new ApiError('NOT_FOUND', 'Payout tidak ditemukan', 404);
    if (current.status === 'cancelled') throw new ApiError('CONFLICT', 'Payout dibatalkan', 409);

    // Idempotensi opsional: reference yang sama mengembalikan baris existing,
    // bukan menambah pembayaran baru.
    if (reference) {
      const existing = await client.query(
        `SELECT id, amount FROM tutor_payout_payments
         WHERE payout_id=$1 AND reference=$2 ORDER BY id LIMIT 1`, [id, reference]
      );
      if (existing.rows[0]) {
        if (cents(existing.rows[0].amount) !== cents(amount)) {
          throw new ApiError('CONFLICT', 'Reference sudah dipakai dengan nominal berbeda', 409);
        }
        const { rows } = await client.query(`${PAYOUT_SELECT} WHERE po.id=$1`, [id]);
        return { payout: rows[0], idempotent: true };
      }
    }

    const totals = await client.query(
      'SELECT COALESCE(SUM(amount),0) AS paid FROM tutor_payout_payments WHERE payout_id=$1', [id]
    );
    const paidCents = cents(totals.rows[0].paid);
    const payoutCents = cents(current.amount);
    const remainingCents = payoutCents - paidCents;
    if (current.status === 'paid' || remainingCents <= 0) {
      throw new ApiError('CONFLICT', 'Payout sudah lunas', 422);
    }
    if (cents(amount) > remainingCents) {
      const remaining = (remainingCents / 100).toFixed(2);
      throw new ApiError('CONFLICT', `Pembayaran melebihi sisa payout (${remaining})`, 422);
    }

    await client.query(
      `INSERT INTO tutor_payout_payments (payout_id, amount, reference, paid_at) VALUES ($1,$2,$3,$4)`,
      [id, amount, reference, paidAt]
    );
    const newPaidCents = paidCents + cents(amount);
    const newStatus = newPaidCents >= payoutCents ? 'paid' : 'pending';
    await client.query('UPDATE tutor_payouts SET status=$2 WHERE id=$1', [id, newStatus]);
    const { rows } = await client.query(`${PAYOUT_SELECT} WHERE po.id=$1`, [id]);
    return { payout: rows[0], idempotent: false };
  });
  await logAudit(req, 'payout.pay', 'tutor_payout', id, {
    amount: String(amount), reference: reference || null, idempotent: Boolean(result.idempotent)
  });
  res.status(201).json({ ok: true, data: result, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/payouts/:id/payments', readPayouts, asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM tutor_payout_payments WHERE payout_id=$1 ORDER BY id', [parseId(req.params.id)]);
  res.json({ ok: true, data: { payments: rows }, meta: nowMeta() });
}));

// ---------------- Laporan admin ----------------
bimbelRouter.get('/bimbel/reports/student-billing', readBilling, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT i.siswa_id, i.program_id, COUNT(*)::int AS invoice_count,
       COALESCE(SUM(i.amount),0) AS gross_billed,
       COALESCE(SUM(i.discount_amount),0) AS total_discount,
       COALESCE(SUM(i.amount - i.discount_amount),0) AS total_billed,
       COALESCE(SUM(paid.total),0) AS total_paid,
       COALESCE(SUM(i.amount - i.discount_amount),0) - COALESCE(SUM(paid.total),0) AS total_remaining
     FROM bimbel_invoices i
     LEFT JOIN (SELECT invoice_id, SUM(amount) AS total FROM bimbel_payments GROUP BY invoice_id) paid ON paid.invoice_id=i.id
     WHERE i.status <> 'cancelled'
     GROUP BY i.siswa_id, i.program_id ORDER BY i.siswa_id`
  );
  res.json({ ok: true, data: { report: rows }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/reports/student-payments', readBilling, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT p.*, i.siswa_id, i.program_id, i.kind, i.amount AS invoice_amount, i.installment_no
     FROM bimbel_payments p JOIN bimbel_invoices i ON i.id=p.invoice_id ORDER BY p.id DESC`
  );
  res.json({ ok: true, data: { payments: rows }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/reports/tutor-payouts', readPayouts, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT po.tutor_id, COALESCE(SUM(po.amount),0) AS total_amount, COALESCE(SUM(po.performed_sessions),0)::int AS total_performed_sessions,
       COUNT(*)::int AS payout_count, COALESCE(SUM(pp.paid),0) AS total_paid
     FROM tutor_payouts po
     LEFT JOIN (SELECT payout_id, SUM(amount) AS paid FROM tutor_payout_payments GROUP BY payout_id) pp ON pp.payout_id=po.id
     WHERE po.status <> 'cancelled' GROUP BY po.tutor_id ORDER BY po.tutor_id`
  );
  res.json({ ok: true, data: { report: rows }, meta: nowMeta() });
}));

bimbelRouter.get('/bimbel/reports/student-attendance', readSchedule, asyncHandler(async (req, res) => {
  const siswaId = parseId(req.query.siswa_id, 'siswa_id');
  const studentResult = await query(
    `SELECT id, nama, kelas, sekolah FROM siswa WHERE id = $1 AND jenis = 'siswa'`,
    [siswaId]
  );
  if (!studentResult.rows[0]) throw new ApiError('NOT_FOUND', 'Siswa tidak ditemukan', 404);
  const [summaryResult, programResult, recentResult] = await Promise.all([
    query(
      `SELECT count(*)::int AS total_recorded,
              count(*) FILTER (WHERE status = 'present')::int AS present,
              count(*) FILTER (WHERE status = 'absent')::int AS absent,
              count(*) FILTER (WHERE status = 'excused')::int AS excused
         FROM bimbel_attendance
        WHERE kind = 'siswa' AND siswa_id = $1`,
      [siswaId]
    ),
    query(
      `SELECT p.id AS program_id, p.name AS program_name,
              count(*)::int AS total_recorded,
              count(*) FILTER (WHERE a.status = 'present')::int AS present,
              count(*) FILTER (WHERE a.status = 'absent')::int AS absent,
              count(*) FILTER (WHERE a.status = 'excused')::int AS excused
         FROM bimbel_attendance a
         JOIN bimbel_sessions s ON s.id = a.session_id
         JOIN program_belajar p ON p.id = s.program_id
        WHERE a.kind = 'siswa' AND a.siswa_id = $1
        GROUP BY p.id, p.name
        ORDER BY p.name`,
      [siswaId]
    ),
    query(
      `SELECT s.session_date::text AS session_date, s.start_time::text AS start_time,
              p.name AS program_name, a.status AS attendance_status, s.status AS session_status
         FROM bimbel_attendance a
         JOIN bimbel_sessions s ON s.id = a.session_id
         JOIN program_belajar p ON p.id = s.program_id
        WHERE a.kind = 'siswa' AND a.siswa_id = $1
        ORDER BY s.session_date DESC, s.start_time DESC
        LIMIT 20`,
      [siswaId]
    )
  ]);
  const totals = summaryResult.rows[0];
  const present = Number(totals.present ?? 0);
  const total = Number(totals.total_recorded ?? 0);
  res.json({
    ok: true,
    data: {
      student: studentResult.rows[0],
      summary: {
        total_recorded: total,
        present,
        absent: Number(totals.absent ?? 0),
        excused: Number(totals.excused ?? 0),
        attendance_pct: total > 0 ? Math.round((present / total) * 1000) / 10 : null
      },
      by_program: programResult.rows,
      recent: recentResult.rows
    },
    meta: nowMeta()
  });
}));

export { BILLING_MODES, FEE_MODES };
