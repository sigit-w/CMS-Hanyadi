import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6AX-01 menu Download tidak lagi di sidebar App', () => {
  const app = read('frontend-agent/src/App.jsx');
  assert.doesNotMatch(app, /Download Dok API/);
  assert.doesNotMatch(app, /Download Panduan Dashboard/);
  assert.doesNotMatch(app, /\/api\/v1\/docs\/openapi\.pdf/);
  assert.match(app, /<MapelManagement can=\{can\} \/>/);
});

test('Q6AX-02 section Dokumentasi pindah ke Pengaturan Umum dengan gate docs.read', () => {
  const page = read('frontend-agent/src/pages/MapelManagement.jsx');
  assert.match(page, /Dokumentasi/);
  assert.match(page, /\/api\/v1\/docs\/openapi\.pdf/);
  assert.match(page, /\/api\/v1\/docs\/panduan-cms\.pdf/);
  assert.match(page, /Download Dok API/);
  assert.match(page, /Download Panduan Dashboard/);
  assert.match(page, /can\?\.\('docs\.read'\)/);
});
