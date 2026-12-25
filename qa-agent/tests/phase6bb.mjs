import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adminHeaders, API_BASE } from './auth-helper.mjs';
import { pool, query } from '../../backend-agent/src/db.js';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6BB-01 backend: agregat dashboard digerbang permission per widget', () => {
  const routes = read('backend-agent/src/dashboardRoutes.js');
  assert.match(routes, /dashboardRouter\.get\('\/summary'/);
  assert.match(routes, /authenticate/);
  for (const widget of ['sessions_today', 'registrations_pending', 'need_review', 'grading_pending', 'invoices_due', 'payouts_unpaid']) {
    assert.match(routes, new RegExp(widget), widget);
  }
  assert.match(routes, /bimbel_schedule\.read/);
  assert.match(routes, /tryouts\.read/);
  assert.match(routes, /questions\.review/);
  assert.match(routes, /tryout_grading\.manage/);
  assert.match(routes, /bimbel_billing\.read/);
  assert.match(routes, /bimbel_payout\.read/);
  const app = read('backend-agent/src/app.js');
  assert.match(app, /dashboardRouter/);
  assert.match(app, /\/api\/v1\/dashboard/);
});

test('Q6BB-02 frontend: Beranda default, kartu widget, badge sidebar', () => {
  const app = read('frontend-agent/src/App.jsx');
  assert.match(app, /NAV_HOME.*Beranda/);
  assert.match(app, /<HomeDashboard session=\{session\} \/>/);
  assert.doesNotMatch(app, /'\/': '\/questions'/);
  assert.match(app, /badgeForPath/);
  assert.match(app, /current\.permission && !can\(current\.permission\)/);
  const home = read('frontend-agent/src/pages/HomeDashboard.jsx');
  for (const title of ['Sesi Bimbel Hari Ini', 'Pendaftaran Menunggu Konfirmasi', 'Antrean Need Review', 'Penilaian Esai Menunggu', 'Tagihan Jatuh Tempo', 'Payout Tutor Belum Dibayar']) {
    assert.match(home, new RegExp(title), title);
  }
  const api = read('frontend-agent/src/api.js');
  assert.match(api, /getDashboardSummary/);
});

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

after(async () => {
  await pool.end();
});

test('Q6BB-03 integrasi: admin menerima semua widget dan angka sama dengan sumber', async (t) => {
  if (!process.env.QA_ADMIN_PASSWORD) {
    t.skip('QA_ADMIN_PASSWORD tidak diset pada environment ini');
    return;
  }
  const unauthenticated = await api('/api/v1/dashboard/summary');
  assert.equal(unauthenticated.status, 401);

  const admin = await adminHeaders();
  const summary = await api('/api/v1/dashboard/summary', { headers: admin });
  assert.equal(summary.status, 200, JSON.stringify(summary.body));
  const widgets = summary.body.data.widgets;
  for (const key of ['sessions_today', 'registrations_pending', 'need_review', 'grading_pending', 'invoices_due', 'payouts_unpaid']) {
    assert.ok(widgets[key], `widget ${key} harus ada untuk admin`);
    assert.equal(typeof widgets[key].count, 'number', key);
  }

  const [needReview, registrations, grading, invoices] = await Promise.all([
    query(`SELECT count(*)::int AS total FROM research_submissions WHERE status = 'need_review'`),
    query(`SELECT count(*)::int AS total FROM tryout_registrations WHERE payment_status = 'pending'`),
    query(`SELECT count(*)::int AS total FROM tryout_submissions WHERE grading_status = 'pending'`),
    query(`SELECT count(*)::int AS total FROM bimbel_invoices WHERE status IN ('unpaid', 'partial') AND due_date <= CURRENT_DATE + INTERVAL '7 days'`)
  ]);
  assert.equal(widgets.need_review.count, needReview.rows[0].total);
  assert.equal(widgets.registrations_pending.count, registrations.rows[0].total);
  assert.equal(widgets.grading_pending.count, grading.rows[0].total);
  assert.equal(widgets.invoices_due.count, invoices.rows[0].total);
});
