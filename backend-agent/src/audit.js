import { query } from './db.js';

function resolveActor(req) {
  if (req.participantAccount) {
    const id = req.participantAccount.participantId;
    return { kind: 'participant', id, label: `participant:${id}` };
  }
  if (req.parent) {
    const id = req.parent.participantId;
    return { kind: 'participant', id, label: `participant:${id}` };
  }
  const user = req.auth?.user;
  if (user) {
    if (Array.isArray(req.auth.roles) && req.auth.roles.includes('peserta')) {
      return {
        kind: 'participant',
        id: user.id,
        label: user.username || user.display_name || `participant:${user.id}`
      };
    }
    return {
      kind: 'user',
      id: user.id,
      label: user.username || user.display_name || `user:${user.id}`
    };
  }
  return { kind: 'user', id: null, label: 'unknown' };
}

export async function logAudit(req, action, entityType, entityId, details = {}) {
  const actor = resolveActor(req);
  const forwarded = String(req.headers?.['x-forwarded-for'] ?? '').split(',')[0].trim();
  const ip = req.ip || forwarded || null;
  try {
    await query(
      `INSERT INTO audit_logs (actor_kind, actor_id, actor_label, action, entity_type, entity_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
      [
        actor.kind,
        actor.id,
        actor.label,
        action,
        entityType,
        entityId === null || entityId === undefined ? null : String(entityId),
        JSON.stringify(details ?? {}),
        ip ? String(ip).slice(0, 64) : null
      ]
    );
  } catch (error) {
    console.error('audit log gagal ditulis:', action, error?.message ?? error);
  }
}
