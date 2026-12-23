import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

function hashed(name) {
  const content = readFileSync(join(root, name));
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
  const base = name.replace(/\.(js|css)$/, '');
  const ext = name.endsWith('.js') ? 'js' : 'css';
  const file = `${base}-${hash}.${ext}`;
  writeFileSync(join(out, file), content);
  return file;
}

const jsFile = hashed('app.js');
const cssFile = hashed('styles.css');
let html = readFileSync(join(root, 'index.html'), 'utf8');
html = html
  .replace(/\/styles\.css\?v=\d+/g, `/${cssFile}`)
  .replace(/\/app\.js\?v=\d+/g, `/${jsFile}`);
writeFileSync(join(out, 'index.html'), html);
cpSync(join(root, 'vendor'), join(out, 'vendor'), { recursive: true });
console.log(`built ${jsFile} ${cssFile} + vendor/katex`);
