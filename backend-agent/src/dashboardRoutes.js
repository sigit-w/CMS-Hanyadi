import { Router } from 'express';
import { query } from './db.js';
import { asyncHandler } from './errors.js';
import { authenticate } from './authMiddleware.js';

export const dashboardRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });

function hasAny(permissions, codes) {
  return codes.some((code) => permissions.includes(code));
}

// Agregat beranda berbasis role (AUD-08, Fase 6bb): setiap widget hanya
// dihitung dan disertakan bila pengguna memiliki permission areanya.
dashboardRouter.get('/summary', authenticate, asyncHandler(async (req, res) => {
  const permissions = req.auth?.permissions ?? [];
  const widgets = {};
  const jobs = [];

  if (hasAny(permissions, ['bimbel_schedule.read', 'bimbel_schedule.manage'])) {
    jobs.push((async () => {
      const [count, list] = await Promise.all([
        query(`SELECT count(*)::int AS total FROM bimbel_sessions WHERE session_date = CURRENT_DATE`),
        query(
          `SELECT s.id, s.start_time::text AS start_time, s.end_time::text AS end_time, s.status,
                  p.name AS program_name, t.name AS tutor_name, r.name AS room_name
             FROM bimbel_sessions s
             JOIN program_belajar p ON p.id = s.program_id
             JOIN tutors t ON t.id = s.tutor_id
             JOIN rooms r ON r.id = s.room_id
            WHERE s.session_date = CURRENT_DATE
            ORDER BY s.start_time, s.id
            LIMIT 8`
        )
      ]);
      widgets.sessions_today = {
        count: Number(count.rows[0]?.total ?? 0),
        sessions: list.rows.map((row) => ({ ...row, id: Number(row.id) }))
      };
    })());
  }

  if (hasAny(permissions, ['tryouts.read', 'tryouts.manage'])) {
    jobs.push((async () => {
      const { rows } = await query(
        `SELECT count(*)::int AS total FROM tryout_registrations WHERE payment_status = 'pending'`
      );
      widgets.registrations_pending = { count: Number(rows[0]?.total ?? 0) };
    })());
  }

  if (hasAny(permissions, ['questions.review'])) {
    jobs.push((async () => {
      const { rows } = await query(
        `SELECT count(*)::int AS total FROM research_submissions WHERE status = 'need_review'`
      );
      widgets.need_review = { count: Number(rows[0]?.total ?? 0) };
    })());
  }

  if (hasAny(permissions, ['tryout_grading.manage'])) {
    jobs.push((async () => {
      const { rows } = await query(
        `SELECT count(*)::int AS total FROM tryout_submissions WHERE grading_status = 'pending'`
      );
      widgets.grading_pending = { count: Number(rows[0]?.total ?? 0) };
    })());
  }

  if (hasAny(permissions, ['bimbel_billing.read', 'bimbel_billing.manage'])) {
    jobs.push((async () => {
      const { rows } = await query(
        `SELECT count(*)::int AS total,
                COALESCE(SUM(GREATEST(i.amount - i.discount_amount - COALESCE(paid.total, 0), 0)), 0)::text AS remaining_total
           FROM bimbel_invoices i
           LEFT JOIN (SELECT invoice_id, SUM(amount) AS total FROM bimbel_payments GROUP BY invoice_id) paid
             ON paid.invoice_id = i.id
          WHERE i.status IN ('unpaid', 'partial') AND i.due_date <= CURRENT_DATE + INTERVAL '7 days'`
      );
      widgets.invoices_due = {
        count: Number(rows[0]?.total ?? 0),
        remaining_total: rows[0]?.remaining_total ?? '0'
      };
    })());
  }

  if (hasAny(permissions, ['bimbel_payout.read', 'bimbel_payout.manage'])) {
    jobs.push((async () => {
      const { rows } = await query(
        `SELECT count(*)::int AS total, COALESCE(SUM(amount), 0)::text AS amount_total
           FROM tutor_payouts WHERE status = 'pending'`
      );
      widgets.payouts_unpaid = {
        count: Number(rows[0]?.total ?? 0),
        amount_total: rows[0]?.amount_total ?? '0'
      };
    })());
  }

  await Promise.all(jobs);
  res.json({ ok: true, data: { widgets }, meta: nowMeta() });
}));
