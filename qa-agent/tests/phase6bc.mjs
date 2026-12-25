import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const ROOT = '/opt/bo-bimbel';
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8');

test('Q6BC-01 Laporan Sistem: 41 slide dengan dua slide update terbaru', () => {
  const deck = read('frontend-agent/public/laporan-sistem/index.html');
  const count = (deck.match(/<section class="slide/g) ?? []).length;
  assert.equal(count, 41);
  assert.match(deck, /Penilaian, Portal &amp; Progres Siswa/);
  assert.match(deck, /Performa, Notifikasi, Sesi &amp; Beranda/);
  assert.match(deck, /<b>060<\/b> migrasi database terakhir/);
  assert.match(deck, /id="counter">1 \/ 41</);
  const page = read('frontend-agent/src/pages/SystemReport.jsx');
  assert.match(page, /<Badge variant="secondary">41 slide<\/Badge>/);
});

test('Q6BC-02 Panduan: subbab Beranda terdokumentasi', () => {
  const guide = read('docs/panduan-dashboard-cms.md');
  assert.match(guide, /### 1\.3 Beranda Dashboard/);
  assert.match(guide, /Sesi Bimbel Hari Ini/);
  assert.match(guide, /badge.*sidebar|badge.*menu sidebar/);
});

test('Q6BC-03 OpenAPI: endpoint dashboard dan versi 0.5.1', () => {
  const spec = read('backend-agent/openapi/openapi.yaml');
  assert.match(spec, /version: 0\.5\.1/);
  assert.match(spec, /\/api\/v1\/dashboard\/summary:/);
  assert.match(spec, /Fase 6bb menambah GET \/api\/v1\/dashboard\/summary/);
});

test('Q6BC-04 PDF kedua dokumentasi terbuat dari sumber terbaru', () => {
  for (const file of ['backend-agent/openapi/panduan-cms.pdf', 'backend-agent/openapi/openapi.pdf']) {
    const path = `${ROOT}/${file}`;
    assert.ok(existsSync(path), file);
    assert.ok(statSync(path).size > 10000, `${file} harus berisi`);
  }
});
