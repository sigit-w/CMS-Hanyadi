import { Router } from 'express';
import { config } from './config.js';
import { query } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import {
  hashPassword, verifyPassword, verifyAccessToken, signAccessToken, parseCookies,
  serializeCookie, prefixedCookieName, newRefreshToken, hashToken
} from './auth.js';
import { isTurnstileEnabled, verifyTurnstile } from './turnstile.js';
import { exportHelpers } from './tryoutExport.js';

export const tutorRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });

const ACCESS_COOKIE = prefixedCookieName('tutor_access_token');
const REFRESH_COOKIE = prefixedCookieName('tutor_refresh_token');

function accessTokenFrom(req) {
  const cookies = parseCookies(req.get('cookie'));
  return cookies[ACCESS_COOKIE] || cookies[prefixedCookieName('access_token')] || '';
}

function refreshTokenFrom(req) {
  const cookies = parseCookies(req.get('cookie'));
  return cookies[REFRESH_COOKIE] || cookies[prefixedCookieName('refresh_token')] || '';
}

function setTutorCookies(res, accessToken, refreshToken) {
  res.append('Set-Cookie', serializeCookie(ACCESS_COOKIE, accessToken, {
    maxAge: config.auth.accessTtlSeconds
  }));
  res.append('Set-Cookie', serializeCookie(REFRESH_COOKIE, refreshToken, {
    maxAge: config.auth.refreshTtlDays * 24 * 60 * 60
  }));
}

function clearTutorCookies(res) {
  res.append('Set-Cookie', serializeCookie(ACCESS_COOKIE, '', { clear: true }));
  res.append('Set-Cookie', serializeCookie(REFRESH_COOKIE, '', { clear: true }));
}

function tutorAccessToken(tutorId, sessionId) {
  return signAccessToken({
    sub: tutorId,
    sid: sessionId,
    roles: ['tutor'],
    permissions: ['tutor.portal'],
    account_type: 'tutor'
  });
}

async function assertTutorPasswordChanged(tutorId) {
  const { rows } = await query('SELECT must_change_password FROM tutors WHERE id = $1', [tutorId]);
  if (rows[0]?.must_change_password) {
    throw new ApiError('PASSWORD_CHANGE_REQUIRED', 'Password harus diganti terlebih dahulu', 403);
  }
}

const requireTutor = asyncHandler(async (req, res, next) => {
  const payload = verifyAccessToken(accessTokenFrom(req));
  if (!payload?.sub || !payload?.sid) {
    throw new ApiError('UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir', 401);
  }
  if (payload.account_type !== 'tutor'
      || !Array.isArray(payload.permissions)
      || !payload.permissions.includes('tutor.portal')) {
    throw new ApiError('FORBIDDEN', 'Akses portal tutor memerlukan login tutor', 403);
  }
  const { rows } = await query(
    `SELECT ts.id, ts.tutor_id, t.must_change_password
       FROM tutor_sessions ts
       JOIN tutors t ON t.id = ts.tutor_id AND t.is_active = true
      WHERE ts.id = $1 AND ts.revoked_at IS NULL AND ts.expires_at > now()`,
    [payload.sid]
  );
  const session = rows[0];
  if (!session || Number(session.tutor_id) !== Number(payload.sub)) {
    throw new ApiError('UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir', 401);
  }
  req.tutor = {
    tutorId: Number(session.tutor_id),
    sessionId: session.id,
    mustChangePassword: Boolean(session.must_change_password)
  };
  next();
});

tutorRouter.post('/login', asyncHandler(async (req, res) => {
  const identity = String(req.body?.username ?? '').trim();
  const password = String(req.body?.password ?? '');
  if (!identity || !password) {
    throw new ApiError('VALIDATION_ERROR', 'Username dan password wajib diisi');
  }
  const { rows } = await query(
    `SELECT id, name, username, password_hash, must_change_password, failed_login_count, locked_until
       FROM tutors
      WHERE is_active = true AND username IS NOT NULL AND password_hash IS NOT NULL
        AND lower(username) = lower($1)
      LIMIT 1`,
    [identity]
  );
  const tutor = rows[0];
  if (!tutor) throw new ApiError('UNAUTHORIZED', 'Kredensial tidak valid', 401);
  if (tutor.locked_until && new Date(tutor.locked_until) > new Date()) {
    throw new ApiError('TOO_MANY_REQUESTS', 'Akun dikunci sementara, coba lagi nanti', 429);
  }
  if (isTurnstileEnabled()
      && !await verifyTurnstile(String(req.body?.cf_turnstile_token ?? ''), req.ip)) {
    throw new ApiError('VALIDATION_ERROR', 'Verifikasi anti-bot gagal. Muat ulang halaman dan coba lagi.');
  }
  const valid = await verifyPassword(password, tutor.password_hash);
  if (!valid) {
    const updated = await query(
      `UPDATE tutors SET
         failed_login_count = failed_login_count + 1,
         locked_until = CASE
           WHEN failed_login_count + 1 >= $2
           THEN now() + make_interval(mins => $3) ELSE locked_until END
       WHERE id = $1
       RETURNING failed_login_count`,
      [tutor.id, config.auth.maxFailedLogin, config.auth.lockMinutes]
    );
    const attempts = updated.rows[0].failed_login_count;
    throw new ApiError('UNAUTHORIZED',
      attempts >= config.auth.maxFailedLogin
        ? 'Akun dikunci sementara karena terlalu banyak percobaan'
        : 'Kredensial tidak valid', 401);
  }
  await query(
    `UPDATE tutors SET failed_login_count = 0, locked_until = NULL WHERE id = $1`,
    [tutor.id]
  );
  const refreshToken = newRefreshToken();
  const inserted = await query(
    `INSERT INTO tutor_sessions (tutor_id, refresh_hash, expires_at, last_used_at)
     VALUES ($1, $2, now() + make_interval(days => $3), now())
     RETURNING id`,
    [tutor.id, hashToken(refreshToken), config.auth.refreshTtlDays]
  );
  const sessionId = inserted.rows[0].id;
  setTutorCookies(res, tutorAccessToken(tutor.id, sessionId), refreshToken);
  res.json({
    ok: true,
    data: {
      user: {
        id: Number(tutor.id),
        username: tutor.username,
        display_name: tutor.name,
        must_change_password: Boolean(tutor.must_change_password)
      }
    },
    meta: nowMeta()
  });
}));

tutorRouter.post('/refresh', asyncHandler(async (req, res) => {
  const refreshToken = refreshTokenFrom(req);
  if (!refreshToken) throw new ApiError('UNAUTHORIZED', 'Refresh token tidak ditemukan', 401);
  const { rows } = await query(
    `SELECT ts.id, ts.tutor_id
       FROM tutor_sessions ts
       JOIN tutors t ON t.id = ts.tutor_id AND t.is_active = true
      WHERE ts.refresh_hash = $1 AND ts.revoked_at IS NULL AND ts.expires_at > now()`,
    [hashToken(refreshToken)]
  );
  const session = rows[0];
  if (!session) throw new ApiError('UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir', 401);
  const nextRefresh = newRefreshToken();
  await query(
    'UPDATE tutor_sessions SET refresh_hash = $2, last_used_at = now() WHERE id = $1 AND revoked_at IS NULL',
    [session.id, hashToken(nextRefresh)]
  );
  setTutorCookies(res, tutorAccessToken(session.tutor_id, session.id), nextRefresh);
  res.json({ ok: true, data: { tutor_id: Number(session.tutor_id) }, meta: nowMeta() });
}));

tutorRouter.post('/logout', asyncHandler(async (req, res) => {
  const refreshToken = refreshTokenFrom(req);
  if (refreshToken) {
    await query(
      'UPDATE tutor_sessions SET revoked_at = now() WHERE refresh_hash = $1 AND revoked_at IS NULL',
      [hashToken(refreshToken)]
    );
  }
  clearTutorCookies(res);
  res.json({ ok: true, data: { logged_out: true }, meta: nowMeta() });
}));

tutorRouter.post('/change-password', requireTutor, asyncHandler(async (req, res) => {
  const currentPassword = String(req.body?.current_password ?? '');
  const newPassword = String(req.body?.new_password ?? '');
  const confirmPassword = req.body?.confirm_password;
  if (!currentPassword || !newPassword) {
    throw new ApiError('VALIDATION_ERROR', 'Password saat ini dan password baru wajib diisi');
  }
  if (newPassword.length < 8) {
    throw new ApiError('VALIDATION_ERROR', 'Password baru minimal 8 karakter');
  }
  if (confirmPassword !== undefined && String(confirmPassword) !== newPassword) {
    throw new ApiError('VALIDATION_ERROR', 'Konfirmasi password tidak cocok');
  }
  if (newPassword === currentPassword) {
    throw new ApiError('VALIDATION_ERROR', 'Password baru harus berbeda dari password saat ini');
  }
  const { rows } = await query(
    'SELECT password_hash FROM tutors WHERE id = $1 AND is_active = true',
    [req.tutor.tutorId]
  );
  if (!rows[0] || !await verifyPassword(currentPassword, rows[0].password_hash)) {
    throw new ApiError('UNAUTHORIZED', 'Password saat ini tidak tepat', 401);
  }
  const newHash = await hashPassword(newPassword);
  await query(
    `UPDATE tutors
        SET password_hash = $2, must_change_password = false,
            failed_login_count = 0, locked_until = NULL, updated_at = now()
      WHERE id = $1`,
    [req.tutor.tutorId, newHash]
  );
  res.json({ ok: true, data: { changed: true, must_change_password: false }, meta: nowMeta() });
}));

tutorRouter.get('/me', requireTutor, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT id, name, username, email, phone, fee_mode, fee_amount, per_session_rate,
            must_change_password, is_active
       FROM tutors WHERE id = $1`,
    [req.tutor.tutorId]
  );
  if (!rows[0]) throw new ApiError('UNAUTHORIZED', 'Akun tutor tidak aktif', 401);
  res.json({
    ok: true,
    data: {
      tutor: { ...rows[0], id: Number(rows[0].id), must_change_password: Boolean(rows[0].must_change_password) }
    },
    meta: nowMeta()
  });
}));

tutorRouter.get('/schedules', requireTutor, asyncHandler(async (req, res) => {
  await assertTutorPasswordChanged(req.tutor.tutorId);
  const { rows } = await query(
    `SELECT s.id, s.session_date::text AS session_date,
            s.start_time::text AS start_time, s.end_time::text AS end_time,
            s.status, s.meeting_url, p.name AS program_name, r.name AS room_name,
            (SELECT count(*)::int FROM bimbel_session_students ss WHERE ss.session_id = s.id) AS student_count,
            a.status AS attendance_status
       FROM bimbel_sessions s
       JOIN program_belajar p ON p.id = s.program_id
       JOIN rooms r ON r.id = s.room_id
       LEFT JOIN bimbel_attendance a
         ON a.session_id = s.id AND a.kind = 'tutor'
      WHERE s.tutor_id = $1
        AND ((s.session_date >= CURRENT_DATE AND s.session_date < CURRENT_DATE + INTERVAL '30 days'
              AND s.status IN ('scheduled', 'rescheduled'))
             OR (s.session_date < CURRENT_DATE AND s.session_date >= CURRENT_DATE - INTERVAL '90 days'))
      ORDER BY s.session_date, s.start_time, s.id
      LIMIT 40`,
    [req.tutor.tutorId]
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

tutorRouter.get('/calendar.ics', requireTutor, asyncHandler(async (req, res) => {
  await assertTutorPasswordChanged(req.tutor.tutorId);
  const { rows } = await query(
    `SELECT s.id, s.session_date::text AS session_date,
            s.start_time::text AS start_time, s.end_time::text AS end_time,
            s.meeting_url, p.name AS program_name, r.name AS room_name,
            (SELECT count(*)::int FROM bimbel_session_students ss WHERE ss.session_id = s.id) AS student_count
       FROM bimbel_sessions s
       JOIN program_belajar p ON p.id = s.program_id
       JOIN rooms r ON r.id = s.room_id
      WHERE s.tutor_id = $1
        AND s.status IN ('scheduled', 'rescheduled')
        AND s.session_date >= CURRENT_DATE - INTERVAL '7 days'
        AND s.session_date < CURRENT_DATE + INTERVAL '90 days'
      ORDER BY s.session_date, s.start_time, s.id`,
    [req.tutor.tutorId]
  );
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hanyadi//Portal Tutor//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Jadwal Mengajar Hanyadi'
  ];
  for (const row of rows) {
    const start = icsDateTime(row.session_date, row.start_time);
    const end = icsDateTime(row.session_date, row.end_time);
    if (!start || !end) continue;
    const location = [row.room_name, row.meeting_url].filter(Boolean).join(' · ');
    const description = [
      `Jumlah siswa: ${row.student_count ?? 0}`,
      row.meeting_url ? `Tautan meeting: ${row.meeting_url}` : null
    ].filter(Boolean).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:tutor-${row.id}@hanyadi.web.id`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${icsEscape(row.program_name || 'Bimbel')}`,
      `LOCATION:${icsEscape(location)}`,
      `DESCRIPTION:${icsEscape(description)}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="jadwal-mengajar.ics"');
  res.status(200).send(`${lines.join('\r\n')}\r\n`);
}));

tutorRouter.get('/payouts', requireTutor, asyncHandler(async (req, res) => {
  await assertTutorPasswordChanged(req.tutor.tutorId);
  const { rows } = await query(
    `SELECT po.id, po.period_month::text AS period_month, po.fee_mode, po.amount,
            po.performed_sessions, po.status,
            COALESCE(paid.total, 0) AS paid_total,
            GREATEST(po.amount - COALESCE(paid.total, 0), 0) AS remaining,
            po.created_at, po.updated_at
       FROM tutor_payouts po
       LEFT JOIN (
         SELECT payout_id, SUM(amount) AS total FROM tutor_payout_payments GROUP BY payout_id
       ) paid ON paid.payout_id = po.id
      WHERE po.tutor_id = $1
      ORDER BY po.period_month DESC, po.id DESC
      LIMIT 24`,
    [req.tutor.tutorId]
  );
  const payouts = rows.map((row) => ({ ...row, id: Number(row.id) }));
  res.json({
    ok: true,
    data: {
      payouts,
      summary: {
        total_paid: payouts.reduce((sum, row) => sum + Number(row.paid_total ?? 0), 0),
        outstanding: payouts.reduce((sum, row) => sum + Number(row.remaining ?? 0), 0)
      }
    },
    meta: nowMeta()
  });
}));

// Slip fee per payout (Fase 6be, AUD-16 lanjutan) — hanya milik tutor sendiri.
const SLIP_MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function fmtRupiahSlip(value) {
  const amount = Math.round(Number(value ?? 0));
  return `Rp ${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

tutorRouter.get('/payouts/:id/slip.pdf', requireTutor, asyncHandler(async (req, res) => {
  await assertTutorPasswordChanged(req.tutor.tutorId);
  const payoutId = req.params.id;
  if (!/^\d+$/.test(payoutId)) throw new ApiError('NOT_FOUND', 'Payout tidak ditemukan', 404);
  const { rows } = await query(
    `SELECT po.id, po.period_month::text AS period_month, po.fee_mode, po.amount,
            po.performed_sessions, po.status, t.name AS tutor_name,
            COALESCE(paid.total, 0) AS paid_total,
            GREATEST(po.amount - COALESCE(paid.total, 0), 0) AS remaining
       FROM tutor_payouts po
       JOIN tutors t ON t.id = po.tutor_id
       LEFT JOIN (
         SELECT payout_id, SUM(amount) AS total FROM tutor_payout_payments GROUP BY payout_id
       ) paid ON paid.payout_id = po.id
      WHERE po.id = $1 AND po.tutor_id = $2`,
    [Number(payoutId), req.tutor.tutorId]
  );
  const payout = rows[0];
  if (!payout) throw new ApiError('NOT_FOUND', 'Payout tidak ditemukan', 404);
  const payments = await query(
    `SELECT amount, reference, paid_at::text AS paid_at
       FROM tutor_payout_payments
      WHERE payout_id = $1
      ORDER BY paid_at, id`,
    [payout.id]
  );
  const [year, month] = String(payout.period_month).slice(0, 7).split('-').map(Number);
  const periodLabel = `${SLIP_MONTHS_ID[month - 1]} ${year}`;
  const statusLabel = payout.status === 'paid' ? 'Lunas' : payout.status === 'cancelled' ? 'Dibatalkan' : 'Belum lunas penuh';
  const lines = [
    'SLIP FEE PENGAJAR',
    '='.repeat(56),
    `Tutor: ${payout.tutor_name}`,
    `Periode: ${periodLabel}`,
    `Mode fee: ${payout.fee_mode === 'per_session' ? 'Per sesi terlaksana' : 'Flat bulanan'}`,
    `Sesi terlaksana: ${payout.performed_sessions}`,
    `Nominal payout: ${fmtRupiahSlip(payout.amount)}`,
    `Terbayar: ${fmtRupiahSlip(payout.paid_total)}`,
    `Sisa: ${fmtRupiahSlip(payout.remaining)}`,
    `Status: ${statusLabel}`,
    '',
    'RIWAYAT PEMBAYARAN',
    ...(payments.rows.length
      ? payments.rows.map((row) => `- ${String(row.paid_at).slice(0, 10)} — ${fmtRupiahSlip(row.amount)}${row.reference ? ` (${row.reference})` : ''}`)
      : ['- Belum ada pembayaran tercatat.']),
    '',
    `Dibuat otomatis dari portal tutor pada ${new Date().toISOString().slice(0, 10)}.`
  ];
  const pdf = exportHelpers.buildPdf(lines);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `attachment; filename="slip-fee-${String(payout.period_month).slice(0, 7)}-${payout.id}.pdf"`);
  res.setHeader('Content-Length', String(pdf.length));
  res.send(pdf);
}));
