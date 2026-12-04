#!/usr/bin/env node
// Build-check backend: rekursif `node --check` semua file JS di backend-agent/src.
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');

function walk(dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
  }
  return files;
}

const files = walk(srcDir).sort();
let failed = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (result.status !== 0) {
    failed += 1;
    console.error(`FAIL syntax: ${path.relative(root, file)}`);
  }
}

console.log(`Checked ${files.length} file(s) under ${path.relative(root, srcDir)}/`);
if (failed > 0) {
  console.error(`Build check FAILED: ${failed} file(s)`);
  process.exit(1);
}
console.log('Build check PASS');
