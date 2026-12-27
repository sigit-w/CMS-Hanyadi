import { Router } from 'express';
import { query } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import { config } from './config.js';
import {
  hashPassword, verifyPassword, verifyAccessToken, signAccessToken, parseCookies, serializeCookie, prefixedCookieName,
  newRefreshToken, hashToken, ACCOUNT_TYPE_PARTICIPANT, PARTICIPANT_ROLES, PARTICIPANT_PERMISSIONS
} from './auth.js';
import { findLoginAccount, registerFailedLogin, accountTable } from './authRoutes.js';
import { isTurnstileEnabled, verifyTurnstile } from './turnstile.js';
import { createRemedialForParticipant } from './remedial.js';
import { logAudit } from './audit.js';

export const participantAccountRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });

const requireParticipantAccount = asyncHandler(async (req, res, next) => {
  const payload = verifyAccessToken(parseCookies(req.get('cookie'))[prefixedCookieName('tryout_access_token')] || parseCookies(req.get('cookie'))[prefixedCookieName('portal_access_token')] || parseCookies(req.get('cookie'))[prefixedCookieName('access_token')] || '');
  if (!payload?.sub || !payload?.sid) {
    throw new ApiError('UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir', 401);
  }
  if (payload.account_type !== ACCOUNT_TYPE_PARTICIPANT) {
    throw new ApiError('FORBIDDEN', 'Akses hanya untuk akun peserta', 403);
  }
  const { rows } = await query(
    `SELECT id, participant_id FROM auth_sessions
      WHERE id = $1 AND revoked_at IS NULL AND expires_at > now()`,
    [payload.sid]
  );
  const session = rows[0];
  if (!session || Number(session.participant_id) !== Number(payload.sub)) {
    throw new ApiError('UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir', 401);
  }
  req.participantAccount = {
    participantId: Number(session.participant_id),
    sessionId: session.id
  };
  next();
});

participantAccountRouter.post('/change-password', requireParticipantAccount, asyncHandler(async (req, res) => {
  const currentPassword = String(req.body?.current_password ?? '');
  const newPassword = String(req.body?.new_password ?? '');
  const confirmPassword = req.body?.confirm_password;
  if (!currentPassword || !newPassword) {
    throw new ApiError('VALIDATION_ERROR', 'Password saat ini dan password baru wajib diisi');
  }
  if (newPassword.length < 8) {
    throw new ApiError('VALIDATION_ERROR', 'Password baru minimal 8 karakter');
  }
  if (newPassword.length > 128) {
    throw new ApiError('VALIDATION_ERROR', 'Password baru maksimal 128 karakter');
  }
  if (confirmPassword !== undefined && String(confirmPassword) !== newPassword) {
    throw new ApiError('VALIDATION_ERROR', 'Konfirmasi password tidak cocok');
  }
  if (newPassword === currentPassword) {
    throw new ApiError('VALIDATION_ERROR', 'Password baru harus berbeda dari password saat ini');
  }

  const participantId = req.participantAccount.participantId;
  const { rows } = await query(
    `SELECT id, 'siswa' AS source, password_hash, pin_hash, must_change_password
       FROM siswa WHERE id = $1 AND is_active = true AND jenis = 'siswa'
     UNION ALL
     SELECT id, 'prospektus' AS source, password_hash, pin_hash, must_change_password
       FROM prospektus WHERE id = $1 AND is_active = true AND jenis = 'umum'`,
    [participantId]
  );
  let matched = null;
  for (const candidate of rows) {
    const stored = candidate.source === 'prospektus'
      ? (candidate.pin_hash ?? candidate.password_hash)
      : (candidate.password_hash ?? candidate.pin_hash);
    if (stored && await verifyPassword(currentPassword, stored)) {
      matched = candidate;
      break;
    }
  }
  if (!matched) {
    throw new ApiError('UNAUTHORIZED', 'Password saat ini tidak tepat', 401);
  }

  const newHash = await hashPassword(newPassword);
  if (matched.source === 'siswa') {
    await query(
      `UPDATE siswa
          SET password_hash = $2, password_plain = NULL, must_change_password = false,
              failed_login_count = 0, locked_until = NULL, updated_at = now()
        WHERE id = $1`,
      [participantId, newHash]
    );
  } else {
    await query(
      `UPDATE prospektus
          SET pin_hash = $2, pin_plain = NULL, must_change_password = false,
              failed_login_count = 0, locked_until = NULL, updated_at = now()
        WHERE id = $1`,
      [participantId, newHash]
    );
  }
  await logAudit(req, 'participant.password.change', 'participant', participantId, { source: matched.source });
  res.json({
    ok: true,
    data: { changed: true, must_change_password: false },
    meta: nowMeta()
  });
}));

participantAccountRouter.post('/remedial', requireParticipantAccount, asyncHandler(async (req, res) => {
  const data = await createRemedialForParticipant(req.participantAccount.participantId);
  res.status(201).json({ ok: true, data, meta: nowMeta() });
}));

// ---------------- Hub sesi peserta (Fase 6ao) ----------------
function setParticipantCookies(res, accessToken, refreshToken) {
  res.append('Set-Cookie', serializeCookie(prefixedCookieName('tryout_access_token'), accessToken, {
    maxAge: config.auth.accessTtlSeconds
  }));
  res.append('Set-Cookie', serializeCookie(prefixedCookieName('tryout_refresh_token'), refreshToken, {
    maxAge: config.auth.refreshTtlDays * 24 * 60 * 60
  }));
}

async function assertPasswordChanged(participantId) {
  const { rows } = await query(
    'SELECT must_change_password FROM tryout_participants WHERE id = $1 LIMIT 1',
    [participantId]
  );
  if (rows[0]?.must_change_password) {
    throw new ApiError('PASSWORD_CHANGE_REQUIRED', 'Password harus diganti terlebih dahulu', 403);
  }
}

async function createParticipantSession(participantId, { tryoutSessionId = null, tryoutEventId = null } = {}) {
  const refreshToken = newRefreshToken();
  const inserted = await query(
    `INSERT INTO auth_sessions
       (participant_id, tryout_session_id, tryout_event_id, refresh_hash, expires_at, last_used_at)
     VALUES ($1, $2, $3, $4, now() + make_interval(days => $5), now())
     RETURNING id`,
    [participantId, tryoutSessionId, tryoutEventId, hashToken(refreshToken), config.auth.refreshTtlDays]
  );
  return { refreshToken, sessionId: inserted.rows[0].id };
}

participantAccountRouter.post('/login-hub', asyncHandler(async (req, res) => {
  const identity = String(req.body?.username ?? '').trim();
  const password = String(req.body?.password ?? '');
  if (!identity || !password) {
    throw new ApiError('VALIDATION_ERROR', 'Username dan password wajib diisi');
  }
  const found = await findLoginAccount(identity);
  if (!found || found.type !== ACCOUNT_TYPE_PARTICIPANT) {
    throw new ApiError('UNAUTHORIZED', 'Kredensial tidak valid', 401);
  }
  const { account } = found;
  if (account.locked_until && new Date(account.locked_until) > new Date()) {
    throw new ApiError('TOO_MANY_REQUESTS', 'Akun dikunci sementara, coba lagi nanti', 429);
  }
  if (isTurnstileEnabled()
      && !await verifyTurnstile(String(req.body?.cf_turnstile_token ?? ''), req.ip)) {
    throw new ApiError('VALIDATION_ERROR', 'Verifikasi anti-bot gagal. Muat ulang halaman dan coba lagi.');
  }
  const valid = await verifyPassword(password, account.password_hash);
  if (!valid) await registerFailedLogin(found.type, account);

  await query(
    `UPDATE ${accountTable(found.type, account)}
        SET failed_login_count = 0, locked_until = NULL, last_login_at = now()
      WHERE id = $1`,
    [account.id]
  );
  const { refreshToken, sessionId } = await createParticipantSession(account.id);
  const accessToken = signAccessToken({
    sub: account.id,
    sid: sessionId,
    roles: PARTICIPANT_ROLES,
    permissions: PARTICIPANT_PERMISSIONS,
    account_type: ACCOUNT_TYPE_PARTICIPANT
  });
  setParticipantCookies(res, accessToken, refreshToken);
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

participantAccountRouter.get('/sessions', requireParticipantAccount, asyncHandler(async (req, res) => {
  const participantId = req.participantAccount.participantId;
  await assertPasswordChanged(participantId);
  const { rows } = await query(
    `SELECT s.id AS session_id, s.name AS session_name, s.slug AS session_slug,
            e.name AS event_name, e.slug AS event_slug, s.session_date::text AS session_date,
            s.start_at, s.end_at, e.starts_at AS event_starts_at, e.ends_at AS event_ends_at,
            s.cbt_enabled, s.result_visibility, s.result_release_at,
            public.tryout_event_status(e.id) AS status,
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
      ORDER BY s.start_at ASC, s.id ASC`,
    [participantId]
  );
  const now = Date.now();
  const sessions = rows.map((row) => {
    const visibility = row.result_visibility ?? 'admin';
    const released = !row.result_release_at || Date.parse(row.result_release_at) <= now;
    const answered = Number(row.answered ?? 0);
    const total = Number(row.total_questions ?? 0);
    const completed = row.cbt_enabled
      ? Boolean(row.attempt_status && row.attempt_status !== 'in_progress')
      : answered > 0 && (answered >= total || Date.parse(row.event_ends_at) < now);
    const visible = visibility !== 'admin' && released && completed;
    const graded = Number(row.graded ?? 0);
    return {
      session_id: Number(row.session_id),
      session_name: row.session_name,
      slug: row.session_slug,
      event_name: row.event_name,
      event_slug: row.event_slug,
      session_date: row.session_date,
      start_at: row.start_at,
      end_at: row.end_at,
      event_starts_at: row.event_starts_at,
      event_ends_at: row.event_ends_at,
      status: row.status,
      cbt_enabled: Boolean(row.cbt_enabled),
      completed,
      visible,
      summary: visible
        ? {
            total_questions: total,
            answered,
            graded,
            correct: Number(row.correct ?? 0),
            pending: Number(row.pending ?? 0),
            percent: graded > 0 ? Math.round((Number(row.correct ?? 0) / graded) * 1000) / 10 : null
          }
        : null,
      url: `${config.publicTryoutBaseUrl}/${row.session_slug}`
    };
  });
  res.json({ ok: true, data: { sessions }, meta: nowMeta() });
}));

participantAccountRouter.post('/bind-session', requireParticipantAccount, asyncHandler(async (req, res) => {
  const participantId = req.participantAccount.participantId;
  await assertPasswordChanged(participantId);
  const slug = String(req.body?.slug ?? '').trim().toLowerCase();
  if (!slug) throw new ApiError('VALIDATION_ERROR', 'slug sesi wajib diisi');
  const { rows } = await query(
    `SELECT s.id, s.slug, s.event_id, e.slug AS event_slug
       FROM tryout_sessions s
       JOIN tryout_events e ON e.id = s.event_id
       JOIN tryout_session_participants p
         ON p.session_id = s.id AND p.participant_id = $2
      WHERE s.slug = $1
      LIMIT 1`,
    [slug, participantId]
  );
  const session = rows[0];
  if (!session) throw new ApiError('NOT_FOUND', 'Sesi tidak ditemukan untuk akun ini', 404);
  await query(
    'UPDATE auth_sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL',
    [req.participantAccount.sessionId]
  );
  const { refreshToken, sessionId } = await createParticipantSession(participantId, {
    tryoutSessionId: Number(session.id),
    tryoutEventId: Number(session.event_id)
  });
  const accessToken = signAccessToken({
    sub: participantId,
    sid: sessionId,
    roles: PARTICIPANT_ROLES,
    permissions: PARTICIPANT_PERMISSIONS,
    account_type: ACCOUNT_TYPE_PARTICIPANT,
    tryout_event_id: Number(session.event_id),
    tryout_session_id: Number(session.id),
    tryout_slug: session.event_slug,
    tryout_session_slug: session.slug
  });
  setParticipantCookies(res, accessToken, refreshToken);
  res.json({
    ok: true,
    data: {
      session_id: Number(session.id),
      slug: session.slug,
      url: `${config.publicTryoutBaseUrl}/${session.slug}`
    },
    meta: nowMeta()
  });
}));

participantAccountRouter.post('/logout', requireParticipantAccount, asyncHandler(async (req, res) => {
  await query(
    'UPDATE auth_sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL',
    [req.participantAccount.sessionId]
  );
  res.append('Set-Cookie', serializeCookie(prefixedCookieName('tryout_access_token'), '', { clear: true }));
  res.append('Set-Cookie', serializeCookie(prefixedCookieName('tryout_refresh_token'), '', { clear: true }));
  res.json({ ok: true, data: { logged_out: true }, meta: nowMeta() });
}));
