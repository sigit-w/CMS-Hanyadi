import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const TRYOUT_DIR = '/opt/bo-bimbel/tryout-agent';
const html = readFileSync(`${TRYOUT_DIR}/index.html`, 'utf8');
const js = readFileSync(`${TRYOUT_DIR}/app.js`, 'utf8');
const css = readFileSync(`${TRYOUT_DIR}/styles.css`, 'utf8');
const boIndex = readFileSync('/opt/bo-bimbel/frontend-agent/index.html', 'utf8');

test('Q6AG-01 panel navigator soal tampil dengan legend dan chip nomor mobile', () => {
  assert.match(html, /id="questionPanel"/);
  assert.doesNotMatch(html, /<section class="panel" hidden>/);
  assert.match(html, /navigator-legend/);
  assert.match(html, /legend-dot is-answered/);
  assert.match(css, /\.question-panel\s*\{[^}]*position:\s*sticky/);
  assert.match(css, /\.question-button \.question-number\s*\{[^}]*display:\s*none/);
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*\.question-button \.question-number\s*\{[^}]*display:\s*block/);
  assert.match(js, /className = 'question-number'/);
  assert.match(js, /aria-label.*Soal/);
});

test('Q6AG-02 indikator status simpan mengikuti autosave CBT dan draft lokal', () => {
  assert.match(html, /id="saveStatus"/);
  assert.match(js, /function setSaveStatus\(/);
  assert.match(js, /Menyimpan jawaban/);
  assert.match(js, /Jawaban tersimpan/);
  assert.match(js, /Gagal menyimpan jawaban/);
  assert.match(js, /Tersimpan di perangkat ini/);
  assert.match(css, /\.save-status\.save-error/);
});

test('Q6AG-03 draft lokal non-CBT per username+slug+session dan hanya untuk soal yang dikenal', () => {
  assert.match(js, /tryout-draft:/);
  assert.match(js, /function persistLocalDraft\(/);
  assert.match(js, /function restoreLocalDraft\(/);
  assert.match(js, /function clearLocalDraft\(/);
  assert.match(js, /localStorage\.setItem\(key/);
  assert.match(js, /localStorage\.removeItem\(key\)/);
  assert.match(js, /known\.has\(qid\)/);
  assert.match(js, /if \(!state\.username \|\| state\.cbtMode\) return null;/);
});

test('Q6AG-04 gambar soal bisa diperbesar dengan klik', () => {
  assert.match(js, /Klik untuk memperbesar gambar/);
  assert.match(js, /classList\.toggle\('zoomed'\)/);
  assert.match(css, /\.question-image\.zoomed/);
});

test('Q6AG-05 meta/favicon dan versi aset tersinkron', () => {
  for (const marker of ['name="description"', 'name="theme-color"', 'rel="icon"']) {
    assert.ok(html.includes(marker), `Marker Tryout "${marker}" tidak ditemukan`);
  }
  assert.match(html, /styles\.css\?v=\d+/);
  assert.match(html, /app\.js\?v=\d+/);
  for (const marker of ['name="description"', 'name="theme-color"', 'rel="icon"']) {
    assert.ok(boIndex.includes(marker), `Marker BO "${marker}" tidak ditemukan`);
  }
});

test('Q6AG-06 tidak ada jalur hasil/kunci baru ke peserta pada perubahan ini', () => {
  assert.doesNotMatch(js, /attempts\/summary/);
  assert.doesNotMatch(js, /correct_key/);
});
