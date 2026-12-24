import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import {
  adminHeaders,
  API_BASE,
  cookieHeader,
  participantLogin
} from './auth-helper.mjs';
import { query, pool } from '../../backend-agent/src/db.js';
import { config } from '../../backend-agent/src/config.js';

const ROOT = '/opt/bo-bimbel';
const TRYOUT_HTML = `${ROOT}/tryout-agent/index.html`;
const TRYOUT_JS = `${ROOT}/tryout-agent/app.js`;
const CMS_TRYOUT = `${ROOT}/frontend-agent/src/pages/TryoutManagement.jsx`;
const CMS_PARTICIPANTS = `${ROOT}/frontend-agent/src/pages/TryoutParticipantsPage.jsx`;

const suffix = crypto.randomBytes(4).toString('hex');
const prefix = `QA6AE-${suffix}`;
const paidName = `${prefix} Berbayar`;
const freeName = `${prefix} Gratis`;
const bankBefore = { bank_name: '', account_name: '', account_number: '' };
const bankTest = {
  bank_name: `Bank QA ${suffix}`,
  account_name: `Rekening QA ${suffix}`,
  account_number: `1234567890${suffix.slice(0, 4)}`
};

// Signature PNG cukup untuk lolos filter MIME multer; isi gambar tidak diproses backend.
const pngProof = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(96, 0x01)
]);

let sheetId;
let mapelCode;
let jenjangCode;
let paidEvent;
let freeEvent;
let paidRegistration;
let paidParticipant;
let paidCredentials;
let rejectedRegistration;
let siswaRegistration;
let siswaParticipant;

const createdRegistrationIds = [];
const createdParticipantIds = [];

function jakartaOffset(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

async function api(pathname, options = {}) {
  const { method = 'GET', body, headers = {}, form = null } = options;
  const response = await fetch(`${API_BASE}${pathname}`, {
    method,
    headers: form ? headers : { 'Content-Type': 'application/json', ...headers },
    body: form ?? (body === undefined ? undefined : JSON.stringify(body))
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, body: data, headers: response.headers };
}

async function adminApi(pathname, options = {}) {
  return api(pathname, { ...options, headers: await adminHeaders() });
}

function registrationForm(fields, file = null) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== '') form.set(key, String(value));
  }
  if (file === 'png') {
    form.set('payment_proof', new Blob([pngProof], { type: 'image/png' }), 'bukti.png');
  } else if (file === 'txt') {
    form.set('payment_proof', new Blob(['bukan gambar'], { type: 'text/plain' }), 'bukti.txt');
  }
  return form;
}

async function submitRegistration(slug, fields, file = null) {
  return api(`/api/v1/public/tryout-registration/${slug}`, {
    method: 'POST',
    form: registrationForm(fields, file)
  });
}

async function createTryout(name, feeAmount) {
  const response = await adminApi('/api/v1/tryouts', {
    method: 'POST',
    body: {
      name,
      jenjang: jenjangCode,
      starts_at: jakartaOffset(-1),
      ends_at: jakartaOffset(2),
      sessions: [{ mapel_code: mapelCode, sheet_ids: [sheetId] }],
      participant_ids: [],
      is_active: false,
      fee_amount: feeAmount
    }
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  const tryout = response.body.data.tryout;
  assert.ok(tryout.id, 'tryout id wajib ada');
  return tryout;
}

before(async () => {
  for (const base of [API_BASE, process.env.QA_PRESENTATION_BASE || 'http://127.0.0.1:8083']) {
    const response = await fetch(`${base}/health`);
    assert.equal(response.status, 200, `health ${base} gagal`);
  }

  const sheets = await query(
    `SELECT sh.id, m.code AS mapel_code, j.kode AS jenjang_kode
     FROM question_sheets sh
     JOIN mapels m ON m.id = sh.mapel_id
     JOIN jenjang j ON j.id = sh.jenjang_id
     WHERE sh.archived = false
       AND EXISTS (
         SELECT 1 FROM question_sheet_questions qsq
         JOIN questions q ON q.id = qsq.question_id
         WHERE qsq.sheet_id = sh.id AND q.status <> 'archived'
       )
     ORDER BY sh.id DESC LIMIT 1`
  );
  assert.ok(sheets.rows[0], 'Harus ada lembar soal aktif berisi soal untuk fixture QA-47');
  sheetId = Number(sheets.rows[0].id);
  mapelCode = sheets.rows[0].mapel_code;
  jenjangCode = sheets.rows[0].jenjang_kode;

  const bank = await adminApi('/api/v1/settings/bank-account');
  assert.equal(bank.status, 200, JSON.stringify(bank.body));
  Object.assign(bankBefore, bank.body.data.bank_account);
  const saved = await adminApi('/api/v1/settings/bank-account', { method: 'PUT', body: bankTest });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));

  paidEvent = await createTryout(paidName, 50000);
  freeEvent = await createTryout(freeName, 0);
});

after(async () => {
  const events = await query(
    `SELECT id FROM tryout_events WHERE name LIKE $1`,
    [`${prefix}%`]
  );
  const eventIds = events.rows.map((row) => Number(row.id));
  if (eventIds.length) {
    const regs = await query(
      `SELECT id, participant_id, payment_proof_filename
       FROM tryout_registrations WHERE event_id = ANY($1::bigint[])`,
      [eventIds]
    );
    const participantIds = [...new Set(regs.rows
      .map((row) => row.participant_id)
      .filter(Boolean)
      .map(Number))];
    if (participantIds.length) {
      await query('DELETE FROM auth_sessions WHERE participant_id = ANY($1::bigint[])', [participantIds]);
      await query('DELETE FROM tryout_participants WHERE id = ANY($1::bigint[])', [participantIds]);
    }
    for (const row of regs.rows) {
      if (row.payment_proof_filename) {
        await unlink(path.join(config.uploadDir, row.payment_proof_filename)).catch(() => {});
      }
    }
    await query('DELETE FROM tryout_events WHERE id = ANY($1::bigint[])', [eventIds]);
  }
  await query(
    'DELETE FROM tryout_participants WHERE lower(nama) LIKE lower($1)',
    [`${prefix}%`]
  );
  await adminApi('/api/v1/settings/bank-account', { method: 'PUT', body: bankBefore }).catch(() => {});
  await pool.end();
});

test('Q6AE-01 migrasi 039/040 terpasang', async () => {
  const columns = await query(
    `SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema = 'public'
       AND ((table_name = 'tryout_events' AND column_name = 'fee_amount')
         OR (table_name = 'tryout_registrations' AND column_name IN (
              'payment_status', 'payment_proof_url', 'status_token', 'participant_id',
              'password_plain', 'pin_plain', 'jenis')))
     ORDER BY table_name, column_name`
  );
  const found = new Set(columns.rows.map((row) => `${row.table_name}.${row.column_name}`));
  for (const key of [
    'tryout_events.fee_amount',
    'tryout_registrations.payment_status',
    'tryout_registrations.payment_proof_url',
    'tryout_registrations.status_token',
    'tryout_registrations.participant_id',
    'tryout_registrations.password_plain',
    'tryout_registrations.pin_plain',
    'tryout_registrations.jenis'
  ]) {
    assert.ok(found.has(key), `Kolom ${key} belum ada`);
  }
  const relations = await query(
    `SELECT to_regclass('public.tryout_registrations') IS NOT NULL AS registrations,
            to_regclass('public.app_settings') IS NOT NULL AS settings`
  );
  assert.equal(relations.rows[0].registrations, true);
  assert.equal(relations.rows[0].settings, true);
  const checks = await query(
    `SELECT conname FROM pg_constraint
     WHERE conname IN ('tryout_events_fee_amount_check', 'tryout_registrations_status_check',
                       'tryout_registrations_jenis_check')`
  );
  assert.equal(checks.rows.length, 3);
});

test('Q6AE-02 Pengaturan Umum rekening tampil di halaman publik', async () => {
  const settings = await adminApi('/api/v1/settings/bank-account');
  assert.equal(settings.status, 200, JSON.stringify(settings.body));
  assert.equal(settings.body.data.bank_account.bank_name, bankTest.bank_name);
  assert.equal(settings.body.data.bank_account.account_name, bankTest.account_name);
  assert.equal(settings.body.data.bank_account.account_number, bankTest.account_number);

  const info = await api(`/api/v1/public/tryout-registration/${paidEvent.slug}`);
  assert.equal(info.status, 200, JSON.stringify(info.body));
  assert.equal(info.body.data.tryout.name, paidName);
  assert.equal(info.body.data.tryout.fee_amount, 50000);
  assert.equal(info.body.data.tryout.jenjang_kode, jenjangCode);
  assert.ok(info.body.data.tryout.session_count >= 1);
  assert.deepEqual(info.body.data.bank_account, {
    bank_name: bankTest.bank_name,
    account_name: bankTest.account_name,
    account_number: bankTest.account_number
  });

  const freeInfo = await api(`/api/v1/public/tryout-registration/${freeEvent.slug}`);
  assert.equal(freeInfo.status, 200, JSON.stringify(freeInfo.body));
  assert.equal(freeInfo.body.data.tryout.fee_amount, 0);
  assert.equal(freeInfo.body.data.bank_account, null);

  const unknown = await api('/api/v1/public/tryout-registration/qa6ae-tidak-ada');
  assert.equal(unknown.status, 404, JSON.stringify(unknown.body));
});

test('Q6AE-03 Buat/ubah tryout menyimpan biaya dan URL pendaftaran', async () => {
  assert.equal(paidEvent.fee_amount, 50000);
  assert.equal(paidEvent.registration_url, `${config.publicTryoutBaseUrl}/daftar/${paidEvent.slug}`);
  assert.equal(freeEvent.fee_amount, 0);
  assert.ok(paidEvent.slug && freeEvent.slug);

  const patched = await adminApi(`/api/v1/tryouts/${paidEvent.id}`, {
    method: 'PATCH',
    body: {
      name: paidName,
      starts_at: jakartaOffset(-1),
      ends_at: jakartaOffset(3),
      fee_amount: 75000
    }
  });
  assert.equal(patched.status, 200, JSON.stringify(patched.body));
  assert.equal(patched.body.data.tryout.fee_amount, 75000);
  const info = await api(`/api/v1/public/tryout-registration/${paidEvent.slug}`);
  assert.equal(info.body.data.tryout.fee_amount, 75000);

  const restored = await adminApi(`/api/v1/tryouts/${paidEvent.id}`, {
    method: 'PATCH',
    body: {
      name: paidName,
      starts_at: jakartaOffset(-1),
      ends_at: jakartaOffset(2),
      fee_amount: 50000
    }
  });
  assert.equal(restored.status, 200, JSON.stringify(restored.body));
});

test('Q6AE-04 Validasi pendaftaran publik: bukti wajib dan tipe file dibatasi', async () => {
  const before = await query(
    'SELECT count(*)::int AS total FROM tryout_registrations WHERE event_id = $1',
    [paidEvent.id]
  );
  const base = {
    nama: `${prefix} Invalid`,
    sekolah: 'SMP QA 6AE',
    wa_orang_tua: '081234567890'
  };
  const noProof = await submitRegistration(paidEvent.slug, base);
  assert.equal(noProof.status, 400, JSON.stringify(noProof.body));
  assert.match(noProof.body.error.message, /Bukti pembayaran/i);

  const wrongProof = await submitRegistration(paidEvent.slug, base, 'txt');
  assert.equal(wrongProof.status, 400, JSON.stringify(wrongProof.body));

  const noName = await submitRegistration(paidEvent.slug, { ...base, nama: '' }, 'png');
  assert.equal(noName.status, 400, JSON.stringify(noName.body));

  const badWa = await submitRegistration(paidEvent.slug, { ...base, wa_orang_tua: '123' }, 'png');
  assert.equal(badWa.status, 400, JSON.stringify(badWa.body));

  const unknown = await submitRegistration('qa6ae-tidak-ada', base, 'png');
  assert.equal(unknown.status, 404, JSON.stringify(unknown.body));

  const after = await query(
    'SELECT count(*)::int AS total FROM tryout_registrations WHERE event_id = $1',
    [paidEvent.id]
  );
  assert.equal(after.rows[0].total, before.rows[0].total, 'Pendaftaran invalid tidak boleh tersimpan');

  const freeNoProof = await submitRegistration(freeEvent.slug, {
    nama: `${prefix} Gratis Tanpa Bukti`,
    sekolah: 'SMP QA 6AE',
    wa_orang_tua: '081234567891'
  });
  assert.equal(freeNoProof.status, 201, JSON.stringify(freeNoProof.body));
  createdRegistrationIds.push(freeNoProof.body.data.registration.id);
  assert.equal(freeNoProof.body.data.registration.fee_amount, 0);
});

test('Q6AE-05 Submit berbayar menjadi pending, belum bisa login', async () => {
  const nama = `${prefix} Umum`;
  const wa = '081298765432';
  const submitted = await submitRegistration(paidEvent.slug, {
    nama,
    sekolah: 'SMA QA 6AE',
    wa_orang_tua: wa
  }, 'png');
  assert.equal(submitted.status, 201, JSON.stringify(submitted.body));
  const registration = submitted.body.data.registration;
  paidRegistration = registration;
  createdRegistrationIds.push(registration.id);
  assert.equal(registration.status, 'pending');
  assert.equal(registration.fee_amount, 50000);
  assert.match(registration.status_token, /^[a-f0-9]{48}$/);
  assert.match(registration.payment_proof_url, /^\/api\/v1\/uploads\//);

  const stored = await query(
    `SELECT participant_id, payment_status, jenis, pin_hash, pin_plain,
            password_hash, password_plain, payment_proof_filename
     FROM tryout_registrations WHERE id = $1`,
    [registration.id]
  );
  const row = stored.rows[0];
  assert.equal(row.participant_id, null);
  assert.equal(row.payment_status, 'pending');
  assert.equal(row.jenis, 'umum');
  assert.match(row.pin_hash, /^scrypt\$/);
  assert.match(row.pin_plain, /^\d{9}$/);
  assert.notEqual(row.pin_plain, wa);
  assert.equal(row.password_hash, null);
  assert.ok(row.payment_proof_filename, 'Bukti harus tersimpan');

  const status = await api(`/api/v1/public/tryout-registration/status/${registration.status_token}`);
  assert.equal(status.status, 200, JSON.stringify(status.body));
  assert.equal(status.body.data.registration.status, 'pending');
  assert.equal(status.body.data.credentials, null);

  const failedLogin = await participantLogin(nama, wa, paidEvent.session_slug);
  assert.equal(failedLogin.status, 401, 'Peserta pending tidak boleh login');

  const list = await adminApi(`/api/v1/tryouts/${paidEvent.id}/registrations`);
  assert.equal(list.status, 200, JSON.stringify(list.body));
  const listed = list.body.data.registrations.find((item) => item.id === registration.id);
  assert.ok(listed, 'Registrasi pending harus tampil di CMS');
  assert.equal(listed.payment_status, 'pending');
  assert.equal(listed.participant_id, null);
  assert.equal(listed.attached, false);
  assert.ok(listed.payment_proof_url);

  const participants = await adminApi(`/api/v1/tryouts/${paidEvent.id}/participants`);
  assert.equal(participants.status, 200, JSON.stringify(participants.body));
  assert.ok(!participants.body.data.participants.some((item) => item.nama === nama && item.registration),
    'Pending belum boleh dilampirkan sebagai peserta');
});

test('Q6AE-06 Konfirmasi membuat akun, melampirkan sesi, dan kredensial bisa login', async () => {
  const confirmed = await adminApi(
    `/api/v1/tryouts/${paidEvent.id}/registrations/${paidRegistration.id}/confirm`,
    { method: 'POST', body: {} }
  );
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
  const registration = confirmed.body.data.registration;
  paidParticipant = registration.participant_id;
  paidCredentials = { username: registration.username, secret: registration.pin_plain };
  createdParticipantIds.push(paidParticipant);
  assert.equal(registration.payment_status, 'confirmed');
  assert.ok(registration.participant_id, 'participant_id wajib terisi');
  assert.equal(registration.attached, true);
  assert.ok(registration.username);
  assert.match(registration.pin_plain, /^\d{9}$/);
  assert.notEqual(registration.pin_plain, '081298765432');

  const stored = await query(
    `SELECT p.id, p.jenis, p.sumber_pendaftaran, p.tryout_registration_id, p.username,
            p.pin_hash, p.pin_plain,
            (SELECT count(*)::int FROM tryout_session_participants sp
             WHERE sp.participant_id = p.id) AS membership_count
     FROM tryout_participants p WHERE p.id = $1`,
    [paidParticipant]
  );
  const participant = stored.rows[0];
  assert.equal(participant.jenis, 'umum');
  assert.equal(participant.sumber_pendaftaran, 'mandiri');
  assert.equal(Number(participant.tryout_registration_id), paidRegistration.id);
  assert.match(participant.pin_hash, /^scrypt\$/);
  assert.match(participant.pin_plain, /^\d{9}$/);
  assert.notEqual(participant.pin_plain, '081298765432');
  assert.equal(participant.membership_count, 1);

  const status = await api(`/api/v1/public/tryout-registration/status/${paidRegistration.status_token}`);
  assert.equal(status.status, 200, JSON.stringify(status.body));
  assert.equal(status.body.data.registration.status, 'confirmed');
  assert.equal(status.body.data.credentials.username, paidCredentials.username);
  assert.equal(status.body.data.credentials.secret, paidCredentials.secret);
  assert.equal(status.body.data.credentials.label, 'PIN');

  const logged = await participantLogin(paidCredentials.username, paidCredentials.secret, paidEvent.session_slug);
  assert.equal(logged.status, 200, JSON.stringify(await logged.json().catch(() => ({}))));
  const cookie = cookieHeader(logged);
  const me = await api('/api/v1/auth/me', { headers: { Cookie: cookie } });
  assert.equal(me.status, 200, JSON.stringify(me.body));
  assert.deepEqual(me.body.data.roles, ['peserta']);

  const participants = await adminApi(`/api/v1/tryouts/${paidEvent.id}/participants`);
  const listed = participants.body.data.participants.find((item) => item.id === paidParticipant);
  assert.ok(listed, 'Peserta terkonfirmasi harus tampil');
  assert.equal(listed.registration.payment_status, 'confirmed');
  assert.equal(listed.username, paidCredentials.username);
});

test('Q6AE-07 Konfirmasi idempotent, tolak berfungsi, status akhir tidak bisa dibalik', async () => {
  const membershipBefore = await query(
    'SELECT count(*)::int AS total FROM tryout_session_participants WHERE participant_id = $1',
    [paidParticipant]
  );
  const repeated = await adminApi(
    `/api/v1/tryouts/${paidEvent.id}/registrations/${paidRegistration.id}/confirm`,
    { method: 'POST', body: {} }
  );
  assert.equal(repeated.status, 200, JSON.stringify(repeated.body));
  assert.equal(repeated.body.data.registration.participant_id, paidParticipant);
  assert.equal(repeated.body.data.registration.username, paidCredentials.username);
  assert.equal(repeated.body.data.registration.pin_plain, paidCredentials.secret);
  const membershipAfter = await query(
    'SELECT count(*)::int AS total FROM tryout_session_participants WHERE participant_id = $1',
    [paidParticipant]
  );
  assert.equal(membershipAfter.rows[0].total, membershipBefore.rows[0].total);

  const rejectConfirmed = await adminApi(
    `/api/v1/tryouts/${paidEvent.id}/registrations/${paidRegistration.id}/reject`,
    { method: 'POST', body: { reason: 'tidak boleh' } }
  );
  assert.equal(rejectConfirmed.status, 409, JSON.stringify(rejectConfirmed.body));

  const rejectedSubmit = await submitRegistration(paidEvent.slug, {
    nama: `${prefix} Ditolak`,
    sekolah: 'SMA QA 6AE',
    wa_orang_tua: '081277777777'
  }, 'png');
  assert.equal(rejectedSubmit.status, 201, JSON.stringify(rejectedSubmit.body));
  rejectedRegistration = rejectedSubmit.body.data.registration;
  createdRegistrationIds.push(rejectedRegistration.id);

  const rejected = await adminApi(
    `/api/v1/tryouts/${paidEvent.id}/registrations/${rejectedRegistration.id}/reject`,
    { method: 'POST', body: { reason: 'Bukti tidak valid' } }
  );
  assert.equal(rejected.status, 200, JSON.stringify(rejected.body));
  assert.equal(rejected.body.data.registration.payment_status, 'rejected');
  assert.equal(rejected.body.data.registration.participant_id, null);
  assert.equal(rejected.body.data.registration.rejection_reason, 'Bukti tidak valid');

  const status = await api(`/api/v1/public/tryout-registration/status/${rejectedRegistration.status_token}`);
  assert.equal(status.status, 200, JSON.stringify(status.body));
  assert.equal(status.body.data.registration.status, 'rejected');
  assert.equal(status.body.data.credentials, null);

  const confirmRejected = await adminApi(
    `/api/v1/tryouts/${paidEvent.id}/registrations/${rejectedRegistration.id}/confirm`,
    { method: 'POST', body: {} }
  );
  assert.equal(confirmRejected.status, 409, JSON.stringify(confirmRejected.body));

  const failedLogin = await participantLogin(`${prefix} Ditolak`, '081277777777', paidEvent.session_slug);
  assert.equal(failedLogin.status, 401, 'Pendaftaran ditolak tidak boleh login');
});

test('Q6AE-08 Tryout gratis tanpa bukti dan akun siswa mendapat password', async () => {
  const nama = `${prefix} Siswa`;
  const email = `qa6ae+${suffix}@example.com`;
  const submitted = await submitRegistration(freeEvent.slug, {
    nama,
    sekolah: 'SMA QA 6AE',
    email,
    kelas: 10,
    wa_orang_tua: '081266666666'
  });
  assert.equal(submitted.status, 201, JSON.stringify(submitted.body));
  siswaRegistration = submitted.body.data.registration;
  createdRegistrationIds.push(siswaRegistration.id);
  assert.equal(siswaRegistration.fee_amount, 0);

  const confirmed = await adminApi(
    `/api/v1/tryouts/${freeEvent.id}/registrations/${siswaRegistration.id}/confirm`,
    { method: 'POST', body: {} }
  );
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
  const registration = confirmed.body.data.registration;
  siswaParticipant = registration.participant_id;
  createdParticipantIds.push(siswaParticipant);
  assert.equal(registration.payment_status, 'confirmed');
  assert.equal(registration.jenis, 'siswa');
  assert.ok(registration.username, 'Username peserta wajib dibuat');
  assert.equal(registration.password_plain, null);
  assert.match(registration.pin_plain, /^\d{9}$/);
  assert.notEqual(registration.pin_plain, '081266666666');

  const stored = await query(
    `SELECT p.jenis, p.sumber_pendaftaran, p.tryout_registration_id, p.email,
            p.pin_hash, p.pin_plain,
            (SELECT count(*)::int FROM tryout_session_participants sp
             WHERE sp.participant_id = p.id) AS membership_count
     FROM prospektus p WHERE p.id = $1`,
    [siswaParticipant]
  );
  const row = stored.rows[0];
  assert.ok(row, 'Peserta hasil konfirmasi pendaftaran wajib tersimpan sebagai prospektus, bukan siswa');
  assert.equal(row.jenis, 'umum');
  assert.equal(row.sumber_pendaftaran, 'mandiri');
  assert.equal(Number(row.tryout_registration_id), siswaRegistration.id);
  assert.equal(row.email, null);
  assert.match(row.pin_hash, /^scrypt\$/);
  assert.match(row.pin_plain, /^\d{9}$/);
  assert.notEqual(row.pin_plain, '081266666666');
  assert.equal(row.membership_count, 1);
  const inSiswa = await query('SELECT id FROM siswa WHERE id = $1', [siswaParticipant]);
  assert.equal(inSiswa.rows.length, 0, 'Konfirmasi pendaftaran tidak boleh membuat baris di tabel siswa');

  const status = await api(`/api/v1/public/tryout-registration/status/${siswaRegistration.status_token}`);
  assert.equal(status.status, 200, JSON.stringify(status.body));
  assert.equal(status.body.data.credentials.username, registration.username);
  assert.equal(status.body.data.credentials.secret, registration.pin_plain);
  assert.equal(status.body.data.credentials.label, 'PIN');

  const logged = await participantLogin(registration.username, registration.pin_plain, freeEvent.session_slug);
  assert.equal(logged.status, 200, JSON.stringify(await logged.json().catch(() => ({}))));
  const me = await api('/api/v1/auth/me', { headers: { Cookie: cookieHeader(logged) } });
  assert.equal(me.status, 200, JSON.stringify(me.body));
  assert.deepEqual(me.body.data.roles, ['peserta']);
});

test('Q6AE-11 Pendaftar peserta didik bimbel tertaut ke akun siswa existing lewat username + WA', async () => {
  await query("DELETE FROM tryout_registrations WHERE email = 'qa-cocok@qa.test'");
  await query("DELETE FROM siswa WHERE email = 'qa-cocok@qa.test'");
  const wa = '081377788899';
  const inserted = await query(
    `INSERT INTO siswa
       (nama, jenis, email, password_hash, password_plain, kelas, sekolah, wa_orang_tua, jenjang_id, username, sumber_pendaftaran)
     VALUES ('QA Siswa Cocok', 'siswa', 'qa-cocok@qa.test', 'dummy-hash', 'rahasia123', 5, 'SD QA', $1,
             (SELECT id FROM jenjang WHERE kode = $2), 'SDTESTQA11', 'admin')
     RETURNING id`,
    [wa, jenjangCode]
  );
  const siswaId = inserted.rows[0].id;
  createdParticipantIds.push(siswaId);

  const submitted = await submitRegistration(freeEvent.slug, {
    nama: 'QA Siswa Cocok',
    sekolah: 'SD QA',
    wa_orang_tua: wa,
    email: 'qa-cocok@qa.test',
    kelas: '5',
    is_bimbel_student: 'true',
    bimbel_identifier: 'sdtestqa11'
  });
  assert.equal(submitted.status, 201, JSON.stringify(submitted.body));
  const regId = submitted.body.data.registration.id;
  createdRegistrationIds.push(regId);

  const storedReg = (await query(
    'SELECT is_bimbel_student, bimbel_identifier, matched_siswa_id, participant_id FROM tryout_registrations WHERE id = $1',
    [regId]
  )).rows[0];
  assert.equal(storedReg.is_bimbel_student, true);
  assert.equal(Number(storedReg.matched_siswa_id), Number(siswaId));
  assert.equal(storedReg.participant_id, null);

  const confirmed = await adminApi(
    `/api/v1/tryouts/${freeEvent.id}/registrations/${regId}/confirm`,
    { method: 'POST', body: {} }
  );
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
  const registration = confirmed.body.data.registration;
  assert.equal(Number(registration.participant_id), Number(siswaId));
  assert.equal(registration.payment_status, 'confirmed');
  assert.equal(registration.attached, true);

  const inProspektus = await query('SELECT id FROM prospektus WHERE tryout_registration_id = $1', [regId]);
  assert.equal(inProspektus.rows.length, 0, 'Pendaftar yang tertaut ke siswa existing tidak boleh dibuatkan akun prospektus baru');

  const status = await api(`/api/v1/public/tryout-registration/status/${submitted.body.data.registration.status_token}`);
  assert.equal(status.status, 200, JSON.stringify(status.body));
  assert.equal(status.body.data.credentials.secret, 'rahasia123');
  assert.equal(status.body.data.credentials.label, 'Password');

  const wrongSubmitted = await submitRegistration(freeEvent.slug, {
    nama: 'QA Siswa Cocok',
    sekolah: 'SD QA',
    wa_orang_tua: '081311122233',
    is_bimbel_student: 'true',
    bimbel_identifier: 'SDTESTQA11'
  });
  assert.equal(wrongSubmitted.status, 201, JSON.stringify(wrongSubmitted.body));
  createdRegistrationIds.push(wrongSubmitted.body.data.registration.id);
  const wrongReg = (await query(
    'SELECT matched_siswa_id FROM tryout_registrations WHERE id = $1',
    [wrongSubmitted.body.data.registration.id]
  )).rows[0];
  assert.equal(wrongReg.matched_siswa_id, null, 'WA tidak cocok tidak boleh menautkan akun siswa');
});

test('Q6AE-09 Endpoint admin terlindungi dan endpoint publik tidak bocor', async () => {
  const noAuthList = await api(`/api/v1/tryouts/${paidEvent.id}/registrations`);
  assert.equal(noAuthList.status, 401, JSON.stringify(noAuthList.body));

  const noAuthConfirm = await api(
    `/api/v1/tryouts/${paidEvent.id}/registrations/${paidRegistration.id}/confirm`,
    { method: 'POST', body: {} }
  );
  assert.equal(noAuthConfirm.status, 401, JSON.stringify(noAuthConfirm.body));

  const noAuthSettings = await api('/api/v1/settings/bank-account');
  assert.equal(noAuthSettings.status, 401, JSON.stringify(noAuthSettings.body));

  const invalidToken = await api('/api/v1/public/tryout-registration/status/not-a-token');
  assert.equal(invalidToken.status, 404, JSON.stringify(invalidToken.body));

  const unknownToken = await api('/api/v1/public/tryout-registration/status/' + 'a'.repeat(48));
  assert.equal(unknownToken.status, 404, JSON.stringify(unknownToken.body));

  const publicInfo = await api(`/api/v1/public/tryout-registration/${paidEvent.slug}`);
  assert.equal(publicInfo.status, 200);
  assert.equal(publicInfo.body.data.registration, undefined);
  assert.equal(publicInfo.body.data.registrations, undefined);
  assert.equal(publicInfo.body.data.participants, undefined);

  const missingTryout = await adminApi('/api/v1/tryouts/999999999/registrations');
  assert.equal(missingTryout.status, 404, JSON.stringify(missingTryout.body));
});

test('Q6AE-10 Marker UI pendaftaran, CMS, dan aset produksi', () => {
  const html = readFileSync(TRYOUT_HTML, 'utf8');
  const js = readFileSync(TRYOUT_JS, 'utf8');
  const cms = readFileSync(CMS_TRYOUT, 'utf8');
  const participants = readFileSync(CMS_PARTICIPANTS, 'utf8');

  for (const marker of [
    'registerForm', 'regNama', 'regSekolah', 'regEmail', 'regKelas', 'regWa',
    'regProof', 'statusToken', 'styles.css?v=', 'app.js?v=', 'regBimbelStudent', 'regBimbelUsername', 'regBimbelName'
  ]) {
    assert.ok(html.includes(marker), `Marker halaman pendaftaran "${marker}" tidak ditemukan`);
  }
  for (const marker of [
    "first === 'daftar'", 'handleRegister', 'payment_proof', 'status_token', 'credentials',
    'Kredensial login', 'Username'
  ]) {
    assert.ok(js.includes(marker), `Marker JS pendaftaran "${marker}" tidak ditemukan`);
  }
  for (const marker of [
    'Biaya Pendaftaran', 'URL Pendaftaran', 'fee_amount', 'registration_url',
    'Salin URL pendaftaran'
  ]) {
    assert.ok(cms.includes(marker), `Marker CMS tryout "${marker}" tidak ditemukan`);
  }
  for (const marker of [
    'Konfirmasi', 'Tolak', 'payment_status', 'Lihat bukti', 'password_plain', 'pin_plain'
  ]) {
    assert.ok(participants.includes(marker), `Marker CMS peserta "${marker}" tidak ditemukan`);
  }
});
