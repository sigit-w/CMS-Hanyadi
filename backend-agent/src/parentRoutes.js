import crypto from 'node:crypto';
import { Router } from 'express';
import { config } from './config.js';
import { query } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import {
  verifyPassword, verifyAccessToken, signAccessToken, parseCookies, serializeCookie, prefixedCookieName,
  newRefreshToken, hashToken, ACCOUNT_TYPE_PARTICIPANT, PARTICIPANT_ROLES, PARTICIPANT_PERMISSIONS
} from './auth.js';
import { isTurnstileEnabled, verifyTurnstile } from './turnstile.js';
import { loadStudentProgress } from './tryoutReportRoutes.js';
import { exportHelpers } from './tryoutExport.js';

export const parentRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });
const PARENT_PERMISSIONS = [...PARTICIPANT_PERMISSIONS, 'parent.read'];
const TRYOUT_BASE_URL = 'https://tryout.hanyadi.web.id';

const ACCESS_COOKIE = prefixedCookieName('portal_access_token');
const REFRESH_COOKIE = prefixedCookieName('portal_refresh_token');

function accessTokenFrom(req) {
  const cookies = parseCookies(req.get('cookie'));
  return cookies[ACCESS_COOKIE] || cookies[prefixedCookieName('access_token')] || '';
}

function refreshTokenFrom(req) {
  const cookies = parseCookies(req.get('cookie'));
  return cookies[REFRESH_COOKIE] || cookies[prefixedCookieName('refresh_token')] || '';
}

function setSessionCookies(res, accessToken, refreshToken) {
  res.append('Set-Cookie', serializeCookie(ACCESS_COOKIE, accessToken, {
    maxAge: config.auth.accessTtlSeconds
  }));
  res.append('Set-Cookie', serializeCookie(REFRESH_COOKIE, refreshToken, {
    maxAge: config.auth.refreshTtlDays * 24 * 60 * 60
  }));
}

function clearSessionCookies(res) {
  res.append('Set-Cookie', serializeCookie(ACCESS_COOKIE, '', { clear: true }));
  res.append('Set-Cookie', serializeCookie(REFRESH_COOKIE, '', { clear: true }));
}

function parentAccessToken(participantId, sessionId) {
  return signAccessToken({
    sub: participantId,
    sid: sessionId,
    roles: PARTICIPANT_ROLES,
    permissions: PARENT_PERMISSIONS,
    account_type: ACCOUNT_TYPE_PARTICIPANT
  });
}

async function registerFailedLogin(account) {
  const updated = await query(
    `UPDATE siswa SET
       failed_login_count = failed_login_count + 1,
       locked_until = CASE
         WHEN failed_login_count + 1 >= $2
         THEN now() + make_interval(mins => $3) ELSE locked_until END
     WHERE id = $1
     RETURNING failed_login_count`,
    [account.id, config.auth.maxFailedLogin, config.auth.lockMinutes]
  );
  const attempts = updated.rows[0].failed_login_count;
  throw new ApiError('UNAUTHORIZED',
    attempts >= config.auth.maxFailedLogin
      ? 'Akun dikunci sementara karena terlalu banyak percobaan'
      : 'Kredensial tidak valid', 401);
}

parentRouter.post('/login', asyncHandler(async (req, res) => {
  const identity = String(req.body?.username ?? '').trim();
  const password = String(req.body?.password ?? '');
  if (!identity || !password) {
    throw new ApiError('VALIDATION_ERROR', 'Username dan password wajib diisi');
  }
  const { rows } = await query(
    `SELECT id, coalesce(username, email) AS username, nama AS display_name,
            password_hash, failed_login_count, locked_until, must_change_password
       FROM siswa
      WHERE is_active = true AND jenis = 'siswa'
        AND (lower(username) = lower($1) OR lower(email) = lower($1))
      ORDER BY CASE WHEN lower(username) = lower($1) THEN 0 ELSE 1 END
      LIMIT 1`,
    [identity]
  );
  const account = rows[0];
  if (!account) throw new ApiError('UNAUTHORIZED', 'Kredensial tidak valid', 401);
  if (account.locked_until && new Date(account.locked_until) > new Date()) {
    throw new ApiError('TOO_MANY_REQUESTS', 'Akun dikunci sementara, coba lagi nanti', 429);
  }
  if (isTurnstileEnabled()
      && !await verifyTurnstile(String(req.body?.cf_turnstile_token ?? ''), req.ip)) {
    throw new ApiError('VALIDATION_ERROR', 'Verifikasi anti-bot gagal. Muat ulang halaman dan coba lagi.');
  }
  const valid = await verifyPassword(password, account.password_hash);
  if (!valid) await registerFailedLogin(account);

  await query(
    `UPDATE siswa SET failed_login_count = 0, locked_until = NULL, last_login_at = now()
      WHERE id = $1`,
    [account.id]
  );
  const refreshToken = newRefreshToken();
  const inserted = await query(
    `INSERT INTO auth_sessions
       (participant_id, tryout_session_id, tryout_event_id, refresh_hash, expires_at, last_used_at)
     VALUES ($1, NULL, NULL, $2, now() + make_interval(days => $3), now())
     RETURNING id`,
    [account.id, hashToken(refreshToken), config.auth.refreshTtlDays]
  );
  const sessionId = inserted.rows[0].id;
  setSessionCookies(res, parentAccessToken(account.id, sessionId), refreshToken);
  res.json({
    ok: true,
    data: {
      user: {
        id: Number(account.id),
        username: account.username,
        display_name: account.display_name,
        must_change_password: Boolean(account.must_change_password)
      }
    },
    meta: nowMeta()
  });
}));

parentRouter.post('/refresh', asyncHandler(async (req, res) => {
  const refreshToken = refreshTokenFrom(req);
  if (!refreshToken) throw new ApiError('UNAUTHORIZED', 'Refresh token tidak ditemukan', 401);
  const { rows } = await query(
    `SELECT s.id, s.participant_id
       FROM auth_sessions s
       JOIN siswa tp ON tp.id = s.participant_id
      WHERE s.refresh_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()
        AND s.participant_id IS NOT NULL AND s.tryout_session_id IS NULL
        AND tp.is_active = true AND tp.jenis = 'siswa'`,
    [hashToken(refreshToken)]
  );
  const session = rows[0];
  if (!session) throw new ApiError('UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir', 401);
  const nextRefresh = newRefreshToken();
  await query(
    `UPDATE auth_sessions SET refresh_hash = $2, last_used_at = now()
      WHERE id = $1 AND revoked_at IS NULL`,
    [session.id, hashToken(nextRefresh)]
  );
  setSessionCookies(res, parentAccessToken(session.participant_id, session.id), nextRefresh);
  res.json({ ok: true, data: { participant_id: Number(session.participant_id) }, meta: nowMeta() });
}));

parentRouter.post('/logout', asyncHandler(async (req, res) => {
  const refreshToken = refreshTokenFrom(req);
  if (refreshToken) {
    await query(
      `UPDATE auth_sessions SET revoked_at = now()
        WHERE refresh_hash = $1 AND revoked_at IS NULL AND tryout_session_id IS NULL`,
      [hashToken(refreshToken)]
    );
  }
  clearSessionCookies(res);
  res.json({ ok: true, data: { logged_out: true }, meta: nowMeta() });
}));

const requireParent = asyncHandler(async (req, res, next) => {
  const payload = verifyAccessToken(accessTokenFrom(req));
  if (!payload?.sub || !payload?.sid) {
    throw new ApiError('UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir', 401);
  }
  if (payload.account_type !== ACCOUNT_TYPE_PARTICIPANT
      || !Array.isArray(payload.permissions)
      || !payload.permissions.includes('parent.read')) {
    throw new ApiError('FORBIDDEN', 'Akses portal memerlukan login orang tua', 403);
  }
  const { rows } = await query(
    `SELECT id, participant_id, tryout_session_id FROM auth_sessions
      WHERE id = $1 AND revoked_at IS NULL AND expires_at > now()`,
    [payload.sid]
  );
  const session = rows[0];
  if (!session || Number(session.participant_id) !== Number(payload.sub)
      || session.tryout_session_id !== null) {
    throw new ApiError('UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir', 401);
  }
  const { rows: accountRows } = await query(
    `SELECT must_change_password FROM siswa
      WHERE id = $1 AND is_active = true AND jenis = 'siswa'`,
    [session.participant_id]
  );
  if (!accountRows[0]) {
    throw new ApiError('UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir', 401);
  }
  if (accountRows[0].must_change_password) {
    throw new ApiError('PASSWORD_CHANGE_REQUIRED', 'Password harus diganti terlebih dahulu', 403);
  }
  const sessionParticipantId = Number(session.participant_id);
  const { rows: siblings } = await query(
    `WITH norm AS (
       SELECT s.id, s.nama, s.kelas, s.sekolah,
              CASE WHEN regexp_replace(coalesce(s.wa_orang_tua, ''), '\\D', '', 'g') LIKE '62%'
                   THEN '0' || substr(regexp_replace(coalesce(s.wa_orang_tua, ''), '\\D', '', 'g'), 3)
                   ELSE regexp_replace(coalesce(s.wa_orang_tua, ''), '\\D', '', 'g') END AS wa_norm
         FROM siswa s
        WHERE s.jenis = 'siswa' AND s.is_active = true
     )
     SELECT id, nama, kelas, sekolah FROM norm
      WHERE wa_norm <> ''
        AND wa_norm = COALESCE((SELECT wa_norm FROM norm WHERE id = $1 LIMIT 1), '')
      ORDER BY nama, id`,
    [sessionParticipantId]
  );
  const siblingIds = siblings.map((row) => Number(row.id));
  const requestedChild = Number(req.get('x-child-id') || sessionParticipantId);
  if (!Number.isInteger(requestedChild)
      || (siblingIds.length && !siblingIds.includes(requestedChild))
      || (!siblingIds.length && requestedChild !== sessionParticipantId)) {
    throw new ApiError('FORBIDDEN', 'Anak tidak ditemukan untuk akun ini', 403);
  }
  req.parent = {
    participantId: sessionParticipantId,
    sessionId: session.id,
    effectiveChildId: requestedChild,
    siblings
  };
  next();
});

parentRouter.get('/me', requireParent, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT s.id, s.nama, s.username, s.sekolah, s.kelas, s.wa_orang_tua,
            j.kode AS jenjang_kode, j.nama AS jenjang_nama
       FROM siswa s
       LEFT JOIN jenjang j ON j.id = s.jenjang_id
      WHERE s.id = $1 AND s.is_active = true`,
    [req.parent.effectiveChildId]
  );
  if (!rows[0]) throw new ApiError('UNAUTHORIZED', 'Akun peserta didik tidak aktif', 401);
  const programs = await query(
    `SELECT p.id, p.name, p.kelas, j.kode AS jenjang_kode, j.nama AS jenjang_nama,
            e.status, e.started_at::text AS started_at, e.ended_at::text AS ended_at
       FROM bimbel_enrollments e
       JOIN program_belajar p ON p.id = e.program_id
       LEFT JOIN jenjang j ON j.id = p.jenjang_id
      WHERE e.siswa_id = $1
      ORDER BY e.created_at DESC
      LIMIT 5`,
    [req.parent.effectiveChildId]
  );
  res.json({
    ok: true,
    data: {
      student: { ...rows[0], id: Number(rows[0].id) },
      children: req.parent.siblings,
      programs: programs.rows.map((row) => ({ ...row, id: Number(row.id) }))
    },
    meta: nowMeta()
  });
}));

parentRouter.get('/invoices', requireParent, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT i.id, i.kind, i.period_month::text AS period_month, i.due_date::text AS due_date,
            i.installment_no, i.installment_total, i.amount, i.discount_amount,
            GREATEST(i.amount - i.discount_amount, 0) AS total_amount,
            COALESCE(paid.total, 0) AS paid_total,
            GREATEST(i.amount - i.discount_amount - COALESCE(paid.total, 0), 0) AS remaining,
            i.status, p.name AS program_name
       FROM bimbel_invoices i
       JOIN program_belajar p ON p.id = i.program_id
       LEFT JOIN (
         SELECT invoice_id, SUM(amount) AS total FROM bimbel_payments GROUP BY invoice_id
       ) paid ON paid.invoice_id = i.id
      WHERE i.siswa_id = $1
      ORDER BY i.created_at DESC, i.id DESC
      LIMIT 24`,
    [req.parent.effectiveChildId]
  );
  const bank = await query(
    `SELECT value FROM app_settings WHERE key = 'bank_account'`
  );
  const value = bank.rows[0]?.value ?? {};
  const bankAccount = value.bank_name || value.account_number
    ? {
        bank_name: String(value.bank_name ?? ''),
        account_name: String(value.account_name ?? ''),
        account_number: String(value.account_number ?? '')
      }
    : null;
  res.json({
    ok: true,
    data: {
      invoices: rows.map((row) => ({ ...row, id: Number(row.id) })),
      bank_account: bankAccount
    },
    meta: nowMeta()
  });
}));

parentRouter.get('/schedules', requireParent, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT s.id, s.session_date::text AS session_date,
            s.start_time::text AS start_time, s.end_time::text AS end_time, s.status, s.meeting_url,
            p.name AS program_name, t.name AS tutor_name, r.name AS room_name,
            a.status AS attendance_status
       FROM bimbel_sessions s
       JOIN bimbel_session_students ss ON ss.session_id = s.id AND ss.siswa_id = $1
       JOIN program_belajar p ON p.id = s.program_id
       JOIN tutors t ON t.id = s.tutor_id
       JOIN rooms r ON r.id = s.room_id
       LEFT JOIN bimbel_attendance a
         ON a.session_id = s.id AND a.kind = 'siswa' AND a.siswa_id = $1
      WHERE (s.session_date >= CURRENT_DATE AND s.session_date < CURRENT_DATE + INTERVAL '30 days'
             AND s.status IN ('scheduled', 'rescheduled'))
         OR (s.session_date < CURRENT_DATE AND s.session_date >= CURRENT_DATE - INTERVAL '90 days')
      ORDER BY s.session_date, s.start_time, s.id
      LIMIT 40`,
    [req.parent.effectiveChildId]
  );
  const today = new Date().toISOString().slice(0, 10);
  const mapped = rows.map((row) => ({ ...row, id: Number(row.id) }));
  res.json({
    ok: true,
    data: {
      upcoming: mapped.filter((row) => row.session_date >= today).slice(0, 20),
      recent: mapped.filter((row) => row.session_date < today).slice(-10).reverse()
    },
    meta: nowMeta()
  });
}));

parentRouter.get('/results', requireParent, asyncHandler(async (req, res) => {
  const participantId = req.parent.effectiveChildId;
  const { rows } = await query(
    `SELECT s.id AS session_id, s.name AS session_name, s.slug AS session_slug,
            e.name AS event_name, s.session_date::text AS session_date,
            s.result_visibility, s.result_release_at, e.ends_at, s.cbt_enabled,
            (SELECT count(*)::int FROM tryout_session_questions tq
              WHERE tq.session_id = s.id) AS total_questions,
            count(ts.id) FILTER (WHERE ts.id IS NOT NULL)::int AS answered,
            count(*) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending')::int AS graded,
            count(*) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending' AND ts.is_correct)::int AS correct,
            count(*) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status = 'pending')::int AS pending,
            (SELECT a.status FROM tryout_attempts a
              WHERE a.session_id = s.id AND a.participant_id = $1) AS attempt_status
       FROM tryout_sessions s
       JOIN tryout_events e ON e.id = s.event_id
       JOIN tryout_session_participants p
         ON p.session_id = s.id AND p.participant_id = $1
       LEFT JOIN tryout_submissions ts
         ON ts.session_id = s.id AND ts.participant_id = $1 AND ts.version = 'v1'
      GROUP BY s.id, e.id, (SELECT a.status FROM tryout_attempts a
              WHERE a.session_id = s.id AND a.participant_id = $1)
      ORDER BY s.session_date DESC, s.id DESC
      LIMIT 24`,
    [participantId]
  );
  const now = Date.now();
  const results = rows.map((row) => {
    const visibility = row.result_visibility ?? 'admin';
    const released = !row.result_release_at || Date.parse(row.result_release_at) <= now;
    const answered = Number(row.answered ?? 0);
    const total = Number(row.total_questions ?? 0);
    const completed = row.cbt_enabled
      ? Boolean(row.attempt_status && row.attempt_status !== 'in_progress')
      : answered > 0 && (answered >= total || Date.parse(row.ends_at) < now);
    const visible = visibility !== 'admin' && released && completed;
    const graded = Number(row.graded ?? 0);
    return {
      session_id: Number(row.session_id),
      session_name: row.session_name,
      event_name: row.event_name,
      session_date: row.session_date,
      level: visibility,
      visible,
      reason: visible ? null : (!completed ? 'belum_selesai' : 'menunggu_rilis'),
      summary: visible
        ? {
            total_questions: total,
            answered,
            graded,
            correct: Number(row.correct ?? 0),
            wrong: graded - Number(row.correct ?? 0),
            pending: Number(row.pending ?? 0),
            percent: graded > 0 ? Math.round((Number(row.correct ?? 0) / graded) * 1000) / 10 : null
          }
        : null,
      tryout_url: row.session_slug ? `${TRYOUT_BASE_URL}/${row.session_slug}` : null
    };
  });
  res.json({ ok: true, data: { results }, meta: nowMeta() });
}));

// ---------------- Progres belajar (Fase 6az) ----------------
// Siswa terdaftar (enrollment bimbel aktif) mendapat laporan lebih lengkap
// daripada siswa tryout saja (akun siswa tanpa enrollment aktif).
parentRouter.get('/progress', requireParent, asyncHandler(async (req, res) => {
  const participantId = req.parent.effectiveChildId;
  const granted = await Promise.all([
    loadStudentProgress(participantId),
    query(
      `SELECT p.id, p.name, e.status, e.started_at::text AS started_at, e.ended_at::text AS ended_at
         FROM bimbel_enrollments e
         JOIN program_belajar p ON p.id = e.program_id
        WHERE e.siswa_id = $1 AND e.status = 'active'
        ORDER BY e.created_at DESC
        LIMIT 5`,
      [participantId]
    )
  ]);
  const [progress, programs] = granted;
  const kind = programs.rows.length ? 'terdaftar' : 'tryout_saja';
  let extras = null;
  if (kind === 'terdaftar') {
    const [attendance, unpaid] = await Promise.all([
      query(
        `SELECT a.status, count(*)::int AS total
           FROM bimbel_attendance a
          WHERE a.siswa_id = $1 AND a.kind = 'siswa'
          GROUP BY a.status`,
        [participantId]
      ),
      query(
        `SELECT count(*)::int AS open_invoices,
                COALESCE(SUM(GREATEST(i.amount - i.discount_amount - COALESCE(paid.total, 0), 0)), 0)::text AS remaining_amount
           FROM bimbel_invoices i
           LEFT JOIN (SELECT invoice_id, SUM(amount) AS total FROM bimbel_payments GROUP BY invoice_id) paid
             ON paid.invoice_id = i.id
          WHERE i.siswa_id = $1 AND i.status IN ('unpaid', 'partial')`,
        [participantId]
      )
    ]);
    const attendanceByStatus = {};
    for (const row of attendance.rows) attendanceByStatus[row.status] = Number(row.total ?? 0);
    extras = {
      programs: programs.rows.map((row) => ({ ...row, id: Number(row.id) })),
      attendance_by_status: attendanceByStatus,
      unpaid: {
        open_invoices: Number(unpaid.rows[0]?.open_invoices ?? 0),
        remaining_amount: unpaid.rows[0]?.remaining_amount ?? '0'
      }
    };
  }
  res.json({
    ok: true,
    data: {
      kind,
      child_id: participantId,
      progress: {
        summary: progress.summary,
        mastery_mapel: progress.mastery_mapel,
        mastery_difficulty: progress.mastery_difficulty,
        weak_topics_by_mapel: progress.weak_topics_by_mapel,
        history: progress.history.slice(0, 12)
      },
      extras,
      meta: nowMeta()
    },
    meta: nowMeta()
  });
}));

// ---------------- Rapor PDF per periode (Fase 6be, AUD-16 lanjutan) ----------------
const MONTH_NAMES_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function reportMonthLabel(period) {
  const [year, month] = period.split('-').map(Number);
  return `${MONTH_NAMES_ID[month - 1]} ${year}`;
}

function fmtRupiahPdf(value) {
  const amount = Math.round(Number(value ?? 0));
  return `Rp ${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

parentRouter.get('/report.pdf', requireParent, asyncHandler(async (req, res) => {
  const participantId = req.parent.effectiveChildId;
  const period = String(req.query.period ?? '').trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
    throw new ApiError('VALIDATION_ERROR', 'period wajib format YYYY-MM');
  }
  const [year, month] = period.split('-').map(Number);
  const startDate = `${period}-01`;
  const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;

  const [studentRows, progress, sessionRows] = await Promise.all([
    query(
      `SELECT s.nama, coalesce(s.username, s.email) AS username, s.sekolah, s.kelas,
              j.kode AS jenjang_kode, j.nama AS jenjang_nama
         FROM siswa s
         LEFT JOIN jenjang j ON j.id = s.jenjang_id
        WHERE s.id = $1 AND s.is_active = true`,
      [participantId]
    ),
    loadStudentProgress(participantId),
    query(
      `SELECT s.id AS session_id, s.name AS session_name, s.session_date::text AS session_date,
              e.name AS event_name, s.result_visibility, s.result_release_at, e.ends_at, s.cbt_enabled,
              m.name AS mapel_name,
              (SELECT count(*)::int FROM tryout_session_questions tq WHERE tq.session_id = s.id) AS total_questions,
              count(ts.id) FILTER (WHERE ts.id IS NOT NULL)::int AS answered,
              count(*) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending')::int AS graded,
              count(*) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending' AND ts.is_correct)::int AS correct,
              count(*) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status = 'pending')::int AS pending,
              (SELECT a.status FROM tryout_attempts a WHERE a.session_id = s.id AND a.participant_id = $1) AS attempt_status
         FROM tryout_sessions s
         JOIN tryout_events e ON e.id = s.event_id
         JOIN tryout_session_participants p ON p.session_id = s.id AND p.participant_id = $1
         LEFT JOIN mapels m ON m.id = s.mapel_id
         LEFT JOIN tryout_submissions ts
           ON ts.session_id = s.id AND ts.participant_id = $1 AND ts.version = 'v1'
        WHERE s.session_date >= $2::date AND s.session_date < $3::date
        GROUP BY s.id, e.id, m.name,
                 (SELECT a.status FROM tryout_attempts a WHERE a.session_id = s.id AND a.participant_id = $1)
        ORDER BY s.session_date, s.start_at, s.id`,
      [participantId, startDate, nextMonth]
    )
  ]);
  const student = studentRows.rows[0];
  if (!student) throw new ApiError('UNAUTHORIZED', 'Akun peserta didik tidak aktif', 401);

  const now = Date.now();
  const sessions = sessionRows.rows.map((row) => {
    const visibility = row.result_visibility ?? 'admin';
    const released = !row.result_release_at || Date.parse(row.result_release_at) <= now;
    const answered = Number(row.answered ?? 0);
    const total = Number(row.total_questions ?? 0);
    const completed = row.cbt_enabled
      ? Boolean(row.attempt_status && row.attempt_status !== 'in_progress')
      : answered > 0 && (answered >= total || Date.parse(row.ends_at) < now);
    const visible = visibility !== 'admin' && released && completed;
    return {
      ...row,
      visible,
      reason: visible ? null : (!completed ? 'belum_selesai' : 'menunggu_rilis')
    };
  });
  const visibleSessions = sessions.filter((row) => row.visible);
  const periodGraded = visibleSessions.reduce((sum, row) => sum + Number(row.graded ?? 0), 0);
  const periodCorrect = visibleSessions.reduce((sum, row) => sum + Number(row.correct ?? 0), 0);

  let kind = 'tryout_saja';
  let extrasLines = [];
  const programs = await query(
    `SELECT p.name FROM bimbel_enrollments e
       JOIN program_belajar p ON p.id = e.program_id
      WHERE e.siswa_id = $1 AND e.status = 'active'
      ORDER BY e.created_at DESC LIMIT 5`,
    [participantId]
  );
  if (programs.rows.length) {
    kind = 'terdaftar';
    const [attendance, invoices] = await Promise.all([
      query(
        `SELECT a.status, count(*)::int AS total
           FROM bimbel_attendance a
           JOIN bimbel_sessions s ON s.id = a.session_id
          WHERE a.siswa_id = $1 AND a.kind = 'siswa'
            AND s.session_date >= $2::date AND s.session_date < $3::date
          GROUP BY a.status`,
        [participantId, startDate, nextMonth]
      ),
      query(
        `SELECT i.kind, i.due_date::text AS due_date, i.status,
                GREATEST(i.amount - i.discount_amount - COALESCE(paid.total, 0), 0) AS remaining
           FROM bimbel_invoices i
           LEFT JOIN (SELECT invoice_id, SUM(amount) AS total FROM bimbel_payments GROUP BY invoice_id) paid
             ON paid.invoice_id = i.id
          WHERE i.siswa_id = $1 AND i.period_month >= $2::date AND i.period_month < $3::date
          ORDER BY i.due_date, i.id`,
        [participantId, startDate, nextMonth]
      )
    ]);
    const attendanceText = attendance.rows.length
      ? attendance.rows.map((row) => `${row.status}: ${row.total}`).join(', ')
      : 'belum tercatat pada periode ini';
    extrasLines = [
      '',
      'BIMBEL',
      `Program aktif: ${programs.rows.map((row) => row.name).join(', ')}`,
      `Kehadiran ${reportMonthLabel(period)}: ${attendanceText}`,
      invoices.rows.length
        ? 'Tagihan periode ini:'
        : 'Tagihan periode ini: tidak ada',
      ...invoices.rows.map((row) => `- Jatuh tempo ${row.due_date} (${row.kind}) — status ${row.status}, sisa ${fmtRupiahPdf(row.remaining)}`)
    ];
  }

  const identity = [student.sekolah, student.kelas ? `Kelas ${student.kelas}` : null, student.jenjang_nama || student.jenjang_kode]
    .filter(Boolean).join(' · ');
  const lines = [
    `RAPOR BULANAN — ${reportMonthLabel(period).toUpperCase()}`,
    '='.repeat(56),
    `Nama: ${student.nama}`,
    `Username: ${student.username ?? '-'}`,
    `Sekolah: ${identity || '-'}`,
    `Jenis siswa: ${kind === 'terdaftar' ? 'Terdaftar (program bimbel aktif)' : 'Tryout saja'}`,
    '',
    'TRYOUT PADA PERIODE INI',
    `Sesi: ${sessions.length} | Soal dinilai (sesi terlihat): ${periodGraded} | Benar: ${periodCorrect} (${periodGraded ? ((periodCorrect / periodGraded) * 100).toFixed(1) : '0'}%)`,
    ...(sessions.length
      ? sessions.map((row) => {
          const label = `${row.session_date} — ${row.event_name || ''} ${row.session_name || ''}`.trim();
          return row.visible
            ? `- ${label}: ${row.graded ? `${((Number(row.correct) / Number(row.graded)) * 100).toFixed(1)}% (${row.correct}/${row.graded})` : 'belum ada yang dinilai'}`
            : `- ${label}: ${row.reason === 'belum_selesai' ? 'belum selesai dikerjakan' : 'hasil menunggu dirilis administrator'}`;
        })
      : ['- Tidak ada sesi tryout pada periode ini.']),
    '',
    'PENGUASAAN KESELURUHAN PER MAPEL',
    ...(progress.mastery_mapel ?? []).length
      ? progress.mastery_mapel.map((row) => `- ${row.mapel}: ${row.pct ?? 0}% (${row.correct}/${row.total})`)
      : ['- Belum ada data.'],
    '',
    'TOPIK PERLU DITINGKATKAN (KESELURUHAN)',
    ...(progress.weak_topics_by_mapel ?? []).length
      ? progress.weak_topics_by_mapel.flatMap((group) => [
          `${group.mapel}:`,
          ...group.topics.map((topic) => `- ${topic.topic}: ${topic.pct}% (${topic.correct}/${topic.total})`)
        ])
      : ['- Tidak ada topik lemah yang menonjol.'],
    ...extrasLines,
    '',
    `Dibuat otomatis dari portal orang tua pada ${new Date().toISOString().slice(0, 10)}.`
  ];
  const pdf = exportHelpers.buildPdf(lines);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `attachment; filename="rapor-${period}-${participantId}.pdf"`);
  res.setHeader('Content-Length', String(pdf.length));
  res.send(pdf);
}));

// ---------------- Feed kalender iCal (Fase 6as) ----------------
function calendarToken(participantId) {
  return crypto.createHmac('sha256', config.auth.jwtSecret)
    .update(`parent-calendar:${participantId}`)
    .digest('hex');
}

function icsEscape(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function icsDateTime(dateText, timeText) {
  const date = String(dateText).slice(0, 10);
  const time = String(timeText ?? '00:00').slice(0, 5);
  const local = new Date(`${date}T${time}:00+07:00`);
  if (Number.isNaN(local.getTime())) return null;
  return local.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

parentRouter.get('/calendar-link', requireParent, asyncHandler(async (req, res) => {
  const participantId = req.parent.effectiveChildId;
  const token = calendarToken(participantId);
  res.json({
    ok: true,
    data: {
      participant_id: participantId,
      token,
      url: `https://portal.hanyadi.web.id/api/v1/parent/calendar.ics?participant_id=${participantId}&token=${token}`
    },
    meta: nowMeta()
  });
}));

parentRouter.get('/calendar.ics', asyncHandler(async (req, res) => {
  const participantId = Number(req.query.participant_id ?? 0);
  const token = String(req.query.token ?? '');
  const expected = participantId ? calendarToken(participantId) : '';
  const given = Buffer.from(token);
  const want = Buffer.from(expected);
  if (!participantId || given.length !== want.length || !crypto.timingSafeEqual(given, want)) {
    throw new ApiError('FORBIDDEN', 'Token kalender tidak valid', 403);
  }
  const { rows } = await query(
    `SELECT s.id, s.session_date::text AS session_date,
            s.start_time::text AS start_time, s.end_time::text AS end_time,
            s.meeting_url, p.name AS program_name, t.name AS tutor_name, r.name AS room_name
       FROM bimbel_sessions s
       JOIN bimbel_session_students ss ON ss.session_id = s.id AND ss.siswa_id = $1
       JOIN program_belajar p ON p.id = s.program_id
       JOIN tutors t ON t.id = s.tutor_id
       JOIN rooms r ON r.id = s.room_id
      WHERE s.status IN ('scheduled', 'rescheduled')
        AND s.session_date >= CURRENT_DATE - INTERVAL '7 days'
        AND s.session_date < CURRENT_DATE + INTERVAL '90 days'
      ORDER BY s.session_date, s.start_time, s.id`,
    [participantId]
  );
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hanyadi//Portal Orang Tua//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Jadwal Bimbel Hanyadi'
  ];
  for (const row of rows) {
    const start = icsDateTime(row.session_date, row.start_time);
    const end = icsDateTime(row.session_date, row.end_time);
    if (!start || !end) continue;
    const location = [row.room_name, row.meeting_url].filter(Boolean).join(' · ');
    const description = [
      `Pengajar: ${row.tutor_name || '-'}`,
      row.meeting_url ? `Tautan meeting: ${row.meeting_url}` : null
    ].filter(Boolean).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${row.id}@hanyadi.web.id`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${icsEscape(`${row.program_name || 'Bimbel'} - ${row.tutor_name || ''}`)}`,
      `LOCATION:${icsEscape(location)}`,
      `DESCRIPTION:${icsEscape(description)}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="jadwal-bimbel.ics"');
  res.status(200).send(`${lines.join('\r\n')}\r\n`);
}));
