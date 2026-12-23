import { Router } from 'express';
import { query } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import {
  hashPassword, verifyPassword, verifyAccessToken, parseCookies, ACCOUNT_TYPE_PARTICIPANT
} from './auth.js';
import { createRemedialForParticipant } from './remedial.js';
import { logAudit } from './audit.js';

export const participantAccountRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });

const requireParticipantAccount = asyncHandler(async (req, res, next) => {
  const payload = verifyAccessToken(parseCookies(req.get('cookie')).access_token || '');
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
