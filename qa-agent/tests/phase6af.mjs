import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { adminHeaders, API_BASE } from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';
import { config } from '../../backend-agent/src/config.js';

const suffix = crypto.randomBytes(4).toString('hex');
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let headers;
let siswaId, siswaId2, programId, tutorId, roomId, enrollmentId, sessionId, invoiceId, payoutId;
let jenjangId;
let upfrontInvoices = [];
let originalBranding = [];
let originalBillingModel = null;
const uploadedLogoUrls = [];

function pngBuffer(width = 300, height = 300) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(25);
  ihdr.writeUInt32BE(13, 0);
  ihdr.write('IHDR', 4, 'ascii');
  ihdr.writeUInt32BE(width, 8);
  ihdr.writeUInt32BE(height, 12);
  ihdr[16] = 8;
  ihdr[17] = 6;
  return Buffer.concat([signature, ihdr, Buffer.alloc(16, 0)]);
}

function jpegBuffer(width = 300, height = 300) {
  const app0 = Buffer.from([
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00,
    0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00
  ]);
  const sof = Buffer.alloc(19);
  sof[0] = 0xff;
  sof[1] = 0xc0;
  sof.writeUInt16BE(17, 2);
  sof[4] = 8;
  sof.writeUInt16BE(height, 5);
  sof.writeUInt16BE(width, 7);
  sof[9] = 3;
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.from([0xff, 0xd9])]);
}

function webpBuffer(width = 300, height = 300) {
  const buf = Buffer.alloc(38);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(30, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8X', 12, 'ascii');
  buf.writeUInt32LE(10, 16);
  buf.writeUIntLE(width - 1, 24, 3);
  buf.writeUIntLE(height - 1, 27, 3);
  return buf;
}

async function api(path, opts = {}) {
  const res = await fetch(`${API_BASE}/api/v1${path}`, {
    method: opts.method ?? 'GET',
    headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  return { status: res.status, body: await res.json() };
}

async function uploadLogo(scope, buffer, mime, filename) {
  const form = new FormData();
  form.append('logo', new Blob([buffer], { type: mime }), filename);
  const res = await fetch(`${API_BASE}/api/v1/settings/branding/${scope}/logo`, {
    method: 'POST', headers, body: form
  });
  return { status: res.status, body: await res.json() };
}

function paymentCount(invoiceIdToCount) {
  return query('SELECT count(*)::int AS n FROM bimbel_payments WHERE invoice_id=$1', [invoiceIdToCount])
    .then((result) => result.rows[0].n);
}

before(async () => {
  headers = await adminHeaders();
  jenjangId = (await query('SELECT id FROM jenjang ORDER BY id LIMIT 1')).rows[0].id;
  originalBranding = (await query(
    "SELECT key, value FROM app_settings WHERE key IN ('branding_cms','branding_tryout')"
  )).rows;
  originalBillingModel = (await query(
    "SELECT value FROM app_settings WHERE key = 'bimbel_billing_model'"
  )).rows[0]?.value ?? null;
  await query(
    `INSERT INTO app_settings (key, value, updated_at) VALUES ('bimbel_billing_model', '{"model":"paket"}'::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`
  );
  const ins = `INSERT INTO siswa (nama, sekolah, kelas, jenjang_id, jenis, email, password_hash)
    VALUES ($1, 'QA', 1, $2, 'siswa', $3, 'x') RETURNING id`;
  siswaId = (await query(ins, [`QA6AF-A-${suffix}`, jenjangId, `qa6af-a-${suffix}@example.com`])).rows[0].id;
  siswaId2 = (await query(ins, [`QA6AF-B-${suffix}`, jenjangId, `qa6af-b-${suffix}@example.com`])).rows[0].id;
});

after(async () => {
  const like = `%${suffix}%`;
  try {
    await query(
      `DELETE FROM bimbel_sessions
       WHERE program_id IN (SELECT id FROM program_belajar WHERE name LIKE $1)
          OR tutor_id IN (SELECT id FROM tutors WHERE name LIKE $1)
          OR room_id IN (SELECT id FROM rooms WHERE name LIKE $1)`, [like]
    );
    await query('DELETE FROM tutor_payouts WHERE tutor_id IN (SELECT id FROM tutors WHERE name LIKE $1)', [like]);
    await query(
      `DELETE FROM bimbel_invoices
       WHERE siswa_id IN (SELECT id FROM siswa WHERE nama LIKE $1)
          OR program_id IN (SELECT id FROM program_belajar WHERE name LIKE $1)`, [like]
    );
    await query(
      `DELETE FROM bimbel_enrollments
       WHERE siswa_id IN (SELECT id FROM siswa WHERE nama LIKE $1)
          OR program_id IN (SELECT id FROM program_belajar WHERE name LIKE $1)`, [like]
    );
    await query('DELETE FROM program_belajar WHERE name LIKE $1', [like]);
    await query('DELETE FROM rooms WHERE name LIKE $1', [like]);
    await query('DELETE FROM tutors WHERE name LIKE $1', [like]);
    await query('DELETE FROM siswa WHERE nama LIKE $1', [like]);
  } finally {
    for (const row of originalBranding) {
      await query(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2::jsonb, now())
         ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
        [row.key, JSON.stringify(row.value)]
      );
    }
    if (originalBillingModel) {
      await query(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('bimbel_billing_model', $1::jsonb, now())
         ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
        [JSON.stringify(originalBillingModel)]
      );
    }
    for (const url of uploadedLogoUrls) {
      await fs.unlink(path.join(config.uploadDir, path.basename(url))).catch(() => {});
    }
    await pool.end();
  }
});

test('QA6AF-01 RBAC permission eksplisit tersedia', async () => {
  const res = await api('/permissions');
  assert.equal(res.status, 200);
  const codes = res.body.data.permissions.map((p) => p.code);
  for (const c of ['bimbel_tutor.manage', 'bimbel_room.manage', 'bimbel_schedule.manage', 'bimbel_billing.manage', 'bimbel_payout.manage']) {
    assert.ok(codes.includes(c), c);
  }
  const noAuth = await fetch(`${API_BASE}/api/v1/bimbel/tutors`);
  assert.equal(noAuth.status, 401);
});

test('QA6AF-02 tutor + ruang + multi-mapel', async () => {
  const t = await api('/bimbel/tutors', { method: 'POST', body: { name: `QA Tutor ${suffix}`, fee_mode: 'per_session', per_session_rate: 100000 } });
  assert.equal(t.status, 201, JSON.stringify(t.body));
  assert.equal(t.body.data.tutor.fee_mode, 'per_session');
  tutorId = t.body.data.tutor.id;
  const badFee = await api('/bimbel/tutors', { method: 'POST', body: { name: 'x', fee_mode: 'nope' } });
  assert.equal(badFee.status, 400);

  const r = await api('/bimbel/rooms', { method: 'POST', body: { name: `QA Room ${suffix}`, capacity: 1 } });
  assert.equal(r.status, 201);
  roomId = r.body.data.room.id;
  const badCap = await api('/bimbel/rooms', { method: 'POST', body: { name: 'x', capacity: 0 } });
  assert.equal(badCap.status, 400);

  // default fee_mode flat_monthly
  const t2 = await api('/bimbel/tutors', { method: 'POST', body: { name: `QA Flat ${suffix}` } });
  assert.equal(t2.body.data.tutor.fee_mode, 'flat_monthly');

  const prog = await api('/program-belajar', {
    method: 'POST',
    body: { jenjang: 'SD', name: `QA6AF ${suffix}`, kelas: 1, biaya: 4000000, schedules: [{ day: 'Senin', start_time: '09:00', end_time: '10:00' }], billing_mode: 'upfront', upfront_installments: 3 }
  });
  assert.equal(prog.status, 201, JSON.stringify(prog.body));
  programId = prog.body.data.program.id;

  const mapels = await query('SELECT id FROM mapels ORDER BY id LIMIT 1');
  const mapelId = mapels.rows[0].id;
  const put = await api(`/program-belajar/${programId}/mapels`, { method: 'PUT', body: { mapel_ids: [mapelId] } });
  assert.equal(put.status, 200, JSON.stringify(put.body));
  const get = await api(`/program-belajar/${programId}/mapels`);
  assert.equal(get.body.data.mapels.length, 1);
});

test('QA6AF-03 enrollment 1 paket aktif + admin override + jenjang', async () => {
  const e = await api('/bimbel/enrollments', { method: 'POST', body: { siswa_id: siswaId, program_id: programId, tutor_id: tutorId } });
  assert.equal(e.status, 201, JSON.stringify(e.body));
  enrollmentId = e.body.data.enrollment.id;
  const dup = await api('/bimbel/enrollments', { method: 'POST', body: { siswa_id: siswaId, program_id: programId } });
  assert.equal(dup.status, 409);
  const override = await api('/bimbel/enrollments', { method: 'POST', body: { siswa_id: siswaId, program_id: programId, admin_override: true } });
  assert.equal(override.status, 201, JSON.stringify(override.body));
});

test('QA6AF-04 sesi + konflik pengajar/siswa/ruang + kapasitas + ruang cocok', async () => {
  const base = { program_id: programId, tutor_id: tutorId, room_id: roomId, session_date: '2026-12-07', start_time: '09:00', end_time: '10:00' };
  const s = await api('/bimbel/sessions', { method: 'POST', body: { ...base, siswa_ids: [siswaId] } });
  assert.equal(s.status, 201, JSON.stringify(s.body));
  sessionId = s.body.data.session.id;

  const noSiswa = await api('/bimbel/sessions', { method: 'POST', body: { ...base, session_date: '2026-12-09', siswa_ids: [] } });
  assert.equal(noSiswa.status, 400);

  // konflik pengajar
  const tutorConflict = await api('/bimbel/sessions', { method: 'POST', body: { ...base, start_time: '09:30', end_time: '10:30', siswa_ids: [siswaId2] } });
  assert.equal(tutorConflict.status, 409);
  // konflik siswa
  const siswaConflict = await api('/bimbel/sessions', { method: 'POST', body: { ...base, tutor_id: (await api('/bimbel/tutors', { method: 'POST', body: { name: `QA T2 ${suffix}` } })).body.data.tutor.id, room_id: (await api('/bimbel/rooms', { method: 'POST', body: { name: `QA R2 ${suffix}`, capacity: 5 } })).body.data.room.id, start_time: '09:30', end_time: '10:30', siswa_ids: [siswaId] } });
  assert.equal(siswaConflict.status, 409);
  // kapasitas ruang (capacity 1, room conflict & overbooking)
  const overbook = await api('/bimbel/sessions', { method: 'POST', body: { ...base, session_date: '2026-12-08', siswa_ids: [siswaId, siswaId2] } });
  assert.equal(overbook.status, 409);
  // ruang tak cocok
  const badRoom = await api('/bimbel/sessions', { method: 'POST', body: { ...base, room_id: 99999999, session_date: '2026-12-10', siswa_ids: [siswaId] } });
  assert.ok([400, 404].includes(badRoom.status));
});

test('QA6AF-05 kehadiran pengajar & siswa', async () => {
  const a = await api(`/bimbel/sessions/${sessionId}/attendance`, { method: 'PATCH', body: { tutor_attendance: 'present', siswa: [{ siswa_id: siswaId, status: 'present' }] } });
  assert.equal(a.status, 200, JSON.stringify(a.body));
  const notMember = await api(`/bimbel/sessions/${sessionId}/attendance`, { method: 'PATCH', body: { siswa: [{ siswa_id: siswaId2 }] } });
  assert.equal(notMember.status, 400);
});

test('QA6AF-06 billing upfront full/cicilan tanpa denda/pro-rata', async () => {
  const gen = await api(`/bimbel/enrollments/${enrollmentId}/upfront`, { method: 'POST', body: {} });
  assert.equal(gen.status, 201, JSON.stringify(gen.body));
  const invoices = gen.body.data.invoices;
  upfrontInvoices = invoices;
  assert.equal(invoices.length, 3);
  const total = invoices.reduce((sum, i) => sum + Number(i.amount), 0);
  assert.equal(total, 4000000); // cicilan tidak menambah tagihan
  assert.ok(Number(invoices[2].amount) >= Number(invoices[0].amount)); // sisa pembulatan tenor terakhir
  invoiceId = invoices[0].id;

  // idempotent
  const again = await api(`/bimbel/enrollments/${enrollmentId}/upfront`, { method: 'POST', body: {} });
  assert.equal(again.body.data.created, 0);

  // pembayaran siswa + status total + pembayaran
  const pay = await api(`/bimbel/invoices/${invoiceId}/payments`, { method: 'POST', body: { amount: Number(invoices[0].amount), method: 'cash' } });
  assert.equal(pay.status, 201, JSON.stringify(pay.body));
  assert.equal(pay.body.data.invoice.status, 'paid');
  const partial = await api(`/bimbel/invoices/${invoices[1].id}/payments`, { method: 'POST', body: { amount: 1000 } });
  assert.equal(partial.body.data.invoice.status, 'partial');
  const payments = await api(`/bimbel/invoices/${invoiceId}/payments`);
  assert.equal(payments.body.data.payments.length, 1);
});

test('QA6AF-07 billing bulanan generate idempotent tanpa pro-rata/denda', async () => {
  const prog = await api('/program-belajar', {
    method: 'POST',
    body: { jenjang: 'SD', name: `QA6AF-M ${suffix}`, kelas: 1, biaya: 0, schedules: [{ day: 'Senin', start_time: '09:00', end_time: '10:00' }], billing_mode: 'monthly', monthly_amount: 250000, monthly_due_day: 5, billing_start_date: '2026-01-01' }
  });
  assert.equal(prog.status, 201, JSON.stringify(prog.body));
  const monthlyProgramId = prog.body.data.program.id;
  const e = await api('/bimbel/enrollments', { method: 'POST', body: { siswa_id: siswaId2, program_id: monthlyProgramId } });
  assert.equal(e.status, 201, JSON.stringify(e.body));
  const g1 = await api('/bimbel/billing/generate', { method: 'POST', body: { year: 2026, month: 12 } });
  assert.equal(g1.status, 200);
  const mine = g1.body.data.invoices.filter((i) => i.siswa_id === String(siswaId2));
  assert.equal(mine.length, 1);
  assert.equal(Number(mine[0].amount), 250000); // tanpa pro-rata
  assert.ok(mine[0].due_date.startsWith('2026-12-05'));
  const g2 = await api('/bimbel/billing/generate', { method: 'POST', body: { year: 2026, month: 12 } });
  assert.equal(g2.body.data.created, 0); // idempotent
  // invalid billing_mode
  const bad = await api('/program-belajar', { method: 'POST', body: { jenjang: 'SD', name: 'x', kelas: 1, schedules: [{ day: 'Senin', start_time: '09:00', end_time: '10:00' }], billing_mode: 'nope' } });
  assert.equal(bad.status, 400);
});

test('QA6AF-08 payout bulanan flat_monthly/per_session + rekonsiliasi + riwayat', async () => {
  await api(`/bimbel/sessions/${sessionId}/status`, { method: 'PATCH', body: { status: 'completed' } });
  const gen = await api('/bimbel/payouts/generate', { method: 'POST', body: { year: 2026, month: 12 } });
  assert.equal(gen.status, 200, JSON.stringify(gen.body));
  const mine = gen.body.data.payouts.find((p) => p.tutor_id === String(tutorId));
  assert.ok(mine, JSON.stringify(gen.body.data));
  payoutId = mine.id;
  assert.equal(Number(mine.amount), 100000); // per_session = sesi terlaksana x rate
  assert.equal(mine.performed_sessions, 1);

  // sesi dibatalkan tidak dihitung
  const cancelled = await api('/bimbel/sessions', { method: 'POST', body: { program_id: programId, tutor_id: tutorId, room_id: roomId, session_date: '2026-12-09', start_time: '11:00', end_time: '12:00', siswa_ids: [siswaId] } });
  await api(`/bimbel/sessions/${cancelled.body.data.session.id}/status`, { method: 'PATCH', body: { status: 'cancelled' } });
  const recon = await api(`/bimbel/payouts/${payoutId}/reconciliation`);
  assert.equal(recon.body.data.performed_sessions, 1);
  assert.ok(recon.body.data.excluded_sessions.length >= 1);

  const pay = await api(`/bimbel/payouts/${payoutId}/pay`, { method: 'POST', body: { amount: 100000 } });
  assert.equal(pay.status, 201, JSON.stringify(pay.body));
  assert.equal(pay.body.data.payout.status, 'paid');
  const history = await api(`/bimbel/payouts/${payoutId}/payments`);
  assert.equal(history.body.data.payments.length, 1);

  // laporan admin
  assert.equal((await api('/bimbel/reports/student-billing')).status, 200);
  assert.equal((await api('/bimbel/reports/student-payments')).status, 200);
  assert.equal((await api('/bimbel/reports/tutor-payouts')).status, 200);
});

test('QA6AF-09 branding app_settings + upload + public read + fallback', async () => {
  // public read fallback
  const pub = await fetch(`${API_BASE}/api/v1/public/branding/cms`);
  assert.equal(pub.status, 200);
  const pubBody = await pub.json();
  assert.ok(pubBody.data.branding.name);

  // default name fallback
  const def = await query("SELECT value FROM app_settings WHERE key='branding_cms'");
  assert.ok(def.rows.length);

  // simpan nama
  const name = `QA CMS ${suffix}`;
  const put = await api('/settings/branding/cms', { method: 'PUT', body: { name } });
  assert.equal(put.status, 200, JSON.stringify(put.body));
  assert.equal(put.body.data.branding.name, name);
  // rekening tidak tersentuh
  const bank = await api('/settings/bank-account');
  assert.equal(bank.status, 200);

  // upload logo PNG 300x300
  const up = await uploadLogo('cms', pngBuffer(), 'image/png', 'logo.png');
  assert.equal(up.status, 201, JSON.stringify(up.body));
  const upBody = up.body;
  assert.equal(upBody.data.width, 300);
  assert.equal(upBody.data.height, 300);
  assert.equal(upBody.data.logo_size_px, 300);
  uploadedLogoUrls.push(upBody.data.logo_url);

  // public read sees logo
  const after = await (await fetch(`${API_BASE}/api/v1/public/branding/cms`)).json();
  assert.equal(after.data.branding.name, name);
  assert.ok(after.data.branding.logo_url);

  // logo file public read
  const file = await fetch(`${API_BASE}${after.data.branding.logo_url}`);
  assert.equal(file.status, 200);

  // tipe salah ditolak (tanpa SVG)
  const svg = new FormData();
  svg.append('logo', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/svg+xml' }), 'logo.svg');
  const bad = await fetch(`${API_BASE}/api/v1/settings/branding/cms/logo`, { method: 'POST', headers, body: svg });
  assert.equal(bad.status, 400);

  // tryout key terpisah
  const tname = `QA Tryout ${suffix}`;
  const tput = await api('/settings/branding/tryout', { method: 'PUT', body: { name: tname } });
  assert.equal(tput.body.data.branding.name, tname);
  const cms = await (await fetch(`${API_BASE}/api/v1/public/branding/cms`)).json();
  assert.equal(cms.data.branding.name, name); // cms tidak berubah
});

test('QA6AF-10 tanggal kalender invalid ditolak 400 VALIDATION_ERROR', async () => {
  const base = { program_id: programId, tutor_id: tutorId, room_id: roomId, start_time: '09:00', end_time: '10:00', siswa_ids: [siswaId] };
  for (const date of ['2026-02-30', '2026-13-01', '2026-04-31', '2025-02-29']) {
    const res = await api('/bimbel/sessions', { method: 'POST', body: { ...base, session_date: date } });
    assert.equal(res.status, 400, `${date}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  }
  const badFrom = await api('/bimbel/sessions?from=2026-02-30');
  assert.equal(badFrom.status, 400);
  assert.equal(badFrom.body.error.code, 'VALIDATION_ERROR');

  const badProgram = await api('/program-belajar', {
    method: 'POST',
    body: {
      jenjang: 'SD', name: `QA6AF BadDate ${suffix}`, kelas: 1, biaya: 0,
      schedules: [{ day: 'Senin', start_time: '09:00', end_time: '10:00' }],
      billing_mode: 'monthly', monthly_amount: 100000, billing_start_date: '2026-02-30'
    }
  });
  assert.equal(badProgram.status, 400, JSON.stringify(badProgram.body));
  assert.equal(badProgram.body.error.code, 'VALIDATION_ERROR');

  // tanggal leap-day valid tetap bekerja
  const leap = await api('/program-belajar', {
    method: 'POST',
    body: {
      jenjang: 'SD', name: `QA6AF Leap ${suffix}`, kelas: 1, biaya: 0,
      schedules: [{ day: 'Senin', start_time: '09:00', end_time: '10:00' }],
      billing_mode: 'monthly', monthly_amount: 100000, billing_start_date: '2028-02-29'
    }
  });
  assert.equal(leap.status, 201, JSON.stringify(leap.body));
  assert.equal(leap.body.data.program.billing_start_date, '2028-02-29');
});

test('QA6AF-11 overpayment invoice ditolak atomik tanpa baris payment', async () => {
  const partial = upfrontInvoices[1];
  const beforeInvoice = await api(`/bimbel/invoices/${partial.id}`);
  assert.equal(beforeInvoice.status, 200);
  const remaining = Number(beforeInvoice.body.data.invoice.remaining);
  assert.ok(remaining > 0);
  const beforeCount = await paymentCount(partial.id);

  const over = await api(`/bimbel/invoices/${partial.id}/payments`, {
    method: 'POST', body: { amount: remaining + 1 }
  });
  assert.equal(over.status, 422, JSON.stringify(over.body));
  assert.equal(over.body.error.code, 'CONFLICT');
  assert.equal(await paymentCount(partial.id), beforeCount);

  const paidInvoice = await api(`/bimbel/invoices/${invoiceId}`);
  assert.equal(paidInvoice.body.data.invoice.status, 'paid');
  const paidCount = await paymentCount(invoiceId);
  const paidAgain = await api(`/bimbel/invoices/${invoiceId}/payments`, {
    method: 'POST', body: { amount: 1 }
  });
  assert.equal(paidAgain.status, 422, JSON.stringify(paidAgain.body));
  assert.equal(await paymentCount(invoiceId), paidCount);

  const cancelledInvoice = upfrontInvoices[2];
  await query("UPDATE bimbel_invoices SET status='cancelled' WHERE id=$1", [cancelledInvoice.id]);
  const cancelled = await api(`/bimbel/invoices/${cancelledInvoice.id}/payments`, {
    method: 'POST', body: { amount: 1 }
  });
  assert.equal(cancelled.status, 409, JSON.stringify(cancelled.body));
});

test('QA6AF-12 payout idempotent, tidak reopen paid, double-pay/overpay ditolak', async () => {
  const paidBefore = await api(`/bimbel/payouts/${payoutId}`);
  assert.equal(paidBefore.status, 200);
  assert.equal(paidBefore.body.data.payout.status, 'paid');
  const amountBefore = Number(paidBefore.body.data.payout.amount);
  const paymentsBefore = paidBefore.body.data.payments.length;

  const regen = await api('/bimbel/payouts/generate', { method: 'POST', body: { year: 2026, month: 12 } });
  assert.equal(regen.status, 200, JSON.stringify(regen.body));
  const same = await api(`/bimbel/payouts/${payoutId}`);
  assert.equal(same.body.data.payout.status, 'paid');
  assert.equal(Number(same.body.data.payout.amount), amountBefore);
  const duplicateRows = await query(
    'SELECT count(*)::int AS n FROM tutor_payouts WHERE tutor_id=$1 AND period_month=$2',
    [tutorId, '2026-12-01']
  );
  assert.equal(duplicateRows.rows[0].n, 1);

  const doublePay = await api(`/bimbel/payouts/${payoutId}/pay`, {
    method: 'POST', body: { amount: 1 }
  });
  assert.equal(doublePay.status, 422, JSON.stringify(doublePay.body));
  assert.equal((await api(`/bimbel/payouts/${payoutId}/payments`)).body.data.payments.length, paymentsBefore);

  // Payout baru untuk uji reference idempotency + sisa/overpay.
  const t = await api('/bimbel/tutors', {
    method: 'POST', body: { name: `QA6AF Payout ${suffix}`, fee_mode: 'flat_monthly', fee_amount: 50000 }
  });
  const newTutorId = t.body.data.tutor.id;
  const r = await api('/bimbel/rooms', { method: 'POST', body: { name: `QA6AF Payout Room ${suffix}`, capacity: 2 } });
  const newRoomId = r.body.data.room.id;
  const s = await api('/bimbel/sessions', {
    method: 'POST',
    body: {
      program_id: programId, tutor_id: newTutorId, room_id: newRoomId,
      session_date: '2026-12-11', start_time: '13:00', end_time: '14:00', siswa_ids: [siswaId]
    }
  });
  assert.equal(s.status, 201, JSON.stringify(s.body));
  await api(`/bimbel/sessions/${s.body.data.session.id}/status`, { method: 'PATCH', body: { status: 'completed' } });

  const gen = await api('/bimbel/payouts/generate', { method: 'POST', body: { year: 2026, month: 12 } });
  const newPayout = gen.body.data.payouts.find((p) => String(p.tutor_id) === String(newTutorId));
  assert.ok(newPayout, JSON.stringify(gen.body.data));
  assert.equal(Number(newPayout.amount), 50000);
  const ref = `QA6AF-REF-${suffix}`;
  const first = await api(`/bimbel/payouts/${newPayout.id}/pay`, {
    method: 'POST', body: { amount: 20000, reference: ref }
  });
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(first.body.data.payout.status, 'pending');
  assert.equal(Number(first.body.data.payout.remaining), 30000);

  const replay = await api(`/bimbel/payouts/${newPayout.id}/pay`, {
    method: 'POST', body: { amount: 20000, reference: ref }
  });
  assert.equal(replay.status, 201, JSON.stringify(replay.body));
  assert.equal(replay.body.data.idempotent, true);
  let paymentRows = await query(
    'SELECT count(*)::int AS n FROM tutor_payout_payments WHERE payout_id=$1', [newPayout.id]
  );
  assert.equal(paymentRows.rows[0].n, 1);

  const over = await api(`/bimbel/payouts/${newPayout.id}/pay`, {
    method: 'POST', body: { amount: 30001 }
  });
  assert.equal(over.status, 422, JSON.stringify(over.body));
  paymentRows = await query(
    'SELECT count(*)::int AS n FROM tutor_payout_payments WHERE payout_id=$1', [newPayout.id]
  );
  assert.equal(paymentRows.rows[0].n, 1);

  const finish = await api(`/bimbel/payouts/${newPayout.id}/pay`, {
    method: 'POST', body: { amount: 30000 }
  });
  assert.equal(finish.status, 201, JSON.stringify(finish.body));
  assert.equal(finish.body.data.payout.status, 'paid');

  const afterPaid = await api(`/bimbel/payouts/${newPayout.id}/pay`, {
    method: 'POST', body: { amount: 1 }
  });
  assert.equal(afterPaid.status, 422, JSON.stringify(afterPaid.body));
});

test('QA6AF-13 logo corrupt/dimensi/MIME/max-size dan sanitasi logo_url', async () => {
  const before = await query("SELECT value FROM app_settings WHERE key='branding_cms'");
  const beforeValue = before.rows[0].value;

  const corrupt = await uploadLogo('cms', Buffer.from('bukan gambar sama sekali'), 'image/png', 'corrupt.png');
  assert.equal(corrupt.status, 400, JSON.stringify(corrupt.body));
  const afterCorrupt = await query("SELECT value FROM app_settings WHERE key='branding_cms'");
  assert.deepEqual(afterCorrupt.rows[0].value, beforeValue);

  const wrongSize = await uploadLogo('cms', pngBuffer(200, 200), 'image/png', 'small.png');
  assert.equal(wrongSize.status, 400, JSON.stringify(wrongSize.body));
  const afterSize = await query("SELECT value FROM app_settings WHERE key='branding_cms'");
  assert.deepEqual(afterSize.rows[0].value, beforeValue);

  const fakeSvg = await uploadLogo('cms', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/png', 'fake.png');
  assert.equal(fakeSvg.status, 400, JSON.stringify(fakeSvg.body));

  const svg = await uploadLogo('cms', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml', 'logo.svg');
  assert.equal(svg.status, 400);

  const jpg = await uploadLogo('cms', jpegBuffer(), 'image/jpeg', 'logo.jpg');
  assert.equal(jpg.status, 201, JSON.stringify(jpg.body));
  assert.equal(jpg.body.data.width, 300);
  uploadedLogoUrls.push(jpg.body.data.logo_url);

  const webp = await uploadLogo('cms', webpBuffer(), 'image/webp', 'logo.webp');
  assert.equal(webp.status, 201, JSON.stringify(webp.body));
  assert.equal(webp.body.data.width, 300);
  uploadedLogoUrls.push(webp.body.data.logo_url);

  const huge = await uploadLogo('cms', Buffer.alloc(2 * 1024 * 1024 + 1, 1), 'image/png', 'huge.png');
  assert.equal(huge.status, 413, JSON.stringify(huge.body));

  // Invalid persisted logo_url disanitasi menjadi null pada read admin + publik.
  for (const badUrl of ['javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz4=']) {
    await query(
      `UPDATE app_settings SET value=jsonb_set(value, '{logo_url}', to_jsonb($1::text)) WHERE key='branding_cms'`,
      [badUrl]
    );
    const adminRead = await api('/settings/branding/cms');
    assert.equal(adminRead.status, 200);
    assert.equal(adminRead.body.data.branding.logo_url, null);
    const publicRead = await (await fetch(`${API_BASE}/api/v1/public/branding/cms`)).json();
    assert.equal(publicRead.data.branding.logo_url, null);
  }
});

test('QA6AF-14 room schedule fit + availability', async () => {
  const room = await api('/bimbel/rooms', { method: 'POST', body: { name: `QA6AF Sched Room ${suffix}`, capacity: 2 } });
  assert.equal(room.status, 201);
  const schedRoomId = room.body.data.room.id;
  const otherRoom = await api('/bimbel/rooms', { method: 'POST', body: { name: `QA6AF Other Room ${suffix}`, capacity: 2 } });
  const otherRoomId = otherRoom.body.data.room.id;
  const tutor = await api('/bimbel/tutors', {
    method: 'POST', body: { name: `QA6AF Sched Tutor ${suffix}`, fee_mode: 'per_session', per_session_rate: 10000 }
  });
  const schedTutorId = tutor.body.data.tutor.id;
  const program = await api('/program-belajar', {
    method: 'POST',
    body: {
      jenjang: 'SD', name: `QA6AF Sched Program ${suffix}`, kelas: 1, biaya: 0,
      schedules: [{ day: 'Senin', start_time: '15:00', end_time: '16:00', room_id: schedRoomId }]
    }
  });
  assert.equal(program.status, 201, JSON.stringify(program.body));
  const schedProgramId = program.body.data.program.id;
  assert.equal(Number(program.body.data.program.schedules[0].room_id), Number(schedRoomId));

  const base = {
    program_id: schedProgramId, tutor_id: schedTutorId,
    session_date: '2026-12-07', start_time: '15:00', end_time: '16:00',
    siswa_ids: [siswaId]
  };
  const ok = await api('/bimbel/sessions', { method: 'POST', body: { ...base, room_id: schedRoomId, schedule_id: program.body.data.program.schedules[0].id } });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));

  const badRoom = await api('/bimbel/sessions', {
    method: 'POST', body: { ...base, room_id: otherRoomId, schedule_id: program.body.data.program.schedules[0].id }
  });
  assert.equal(badRoom.status, 400, JSON.stringify(badRoom.body));

  const badDay = await api('/bimbel/sessions', {
    method: 'POST', body: { ...base, session_date: '2026-12-08', room_id: schedRoomId, schedule_id: program.body.data.program.schedules[0].id }
  });
  assert.equal(badDay.status, 400, JSON.stringify(badDay.body));

  const badTime = await api('/bimbel/sessions', {
    method: 'POST', body: { ...base, start_time: '15:30', end_time: '16:30', room_id: schedRoomId, schedule_id: program.body.data.program.schedules[0].id }
  });
  assert.equal(badTime.status, 400, JSON.stringify(badTime.body));

  const availability = await api(`/bimbel/rooms/${schedRoomId}/availability?from=2026-12-01&to=2026-12-31`);
  assert.equal(availability.status, 200, JSON.stringify(availability.body));
  assert.equal(Number(availability.body.data.capacity), 2);
  const found = availability.body.data.sessions.find((session) => String(session.id) === String(ok.body.data.session.id));
  assert.ok(found, JSON.stringify(availability.body.data));
  assert.equal(Number(found.student_count), 1);
  assert.equal(availability.body.data.booked_sessions >= 1, true);

  const badAvailability = await api(`/bimbel/rooms/${schedRoomId}/availability?from=2026-02-30&to=2026-12-31`);
  assert.equal(badAvailability.status, 400);
});

test('QA6AF-16 generate sesi dari template jadwal, kalender, dan duplikat', async () => {
  const detail = await api(`/program-belajar/${programId}`);
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  const program = detail.body.data.program;
  const schedules = [...(program.schedules ?? []), ...(program.sessions ?? []).flatMap((s) => s.schedules ?? [])];
  assert.ok(schedules.length >= 1, JSON.stringify(program));
  const scheduleId = schedules[0].id;

  const bigRoom = await api('/bimbel/rooms', {
    method: 'POST',
    body: { name: `QA6AF-Gen ${suffix}`, capacity: 10 }
  });
  assert.equal(bigRoom.status, 201, JSON.stringify(bigRoom.body));
  const genBody = {
    program_id: programId, schedule_id: scheduleId, tutor_id: tutorId, room_id: bigRoom.body.data.room.id,
    start_date: '2026-12-28', end_date: '2027-01-11'
  };
  const gen = await api('/bimbel/sessions/generate', { method: 'POST', body: genBody });
  assert.equal(gen.status, 201, JSON.stringify(gen.body));
  const first = gen.body.data;
  assert.ok(first.created >= 1, JSON.stringify(first));
  assert.equal(first.created + first.skipped_existing.length + first.skipped_conflicts.length, 3);

  const again = await api('/bimbel/sessions/generate', { method: 'POST', body: genBody });
  assert.equal(again.status, 201, JSON.stringify(again.body));
  assert.equal(again.body.data.created, 0);
  assert.ok(again.body.data.skipped_existing.length >= first.created);

  const cal = await api(`/bimbel/sessions/calendar?program_id=${programId}&from=2026-12-28&to=2027-01-11`);
  assert.equal(cal.status, 200, JSON.stringify(cal.body));
  assert.ok(cal.body.data.sessions.some((s) => String(s.id) === String(first.session_ids[0])));

  const dup = await api(`/bimbel/sessions/${first.session_ids[0]}/duplicate`, { method: 'POST', body: { date: '2027-02-01' } });
  assert.equal(dup.status, 201, JSON.stringify(dup.body));
  assert.notEqual(String(dup.body.data.session.id), String(first.session_ids[0]));
});

test('QA6AF-15 OpenAPI parse + route parity Bimbel', async () => {
  const output = execFileSync('python3', [path.join(repoRoot, 'scripts/check-openapi-bimbel.py')], {
    cwd: repoRoot, encoding: 'utf8'
  });
  assert.match(output, /OpenAPI parse PASS/);
  assert.match(output, /Bimbel route parity PASS/);
});
