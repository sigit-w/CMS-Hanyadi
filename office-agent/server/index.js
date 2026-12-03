import http from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';
import net from 'node:net';

const execFileAsync = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, '..');
const DIST = path.join(APP_ROOT, 'dist');
const REPO_ROOT = process.env.REPO_ROOT || '/opt/virtual-office-bank-soal';
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8084);

const OFFICE_USERNAME = process.env.OFFICE_USERNAME || 'admin';
const OFFICE_PASSWORD = process.env.OFFICE_PASSWORD || '';
const SESSION_SECRET =
  process.env.OFFICE_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL = 7 * 24 * 60 * 60;
const COOKIE_SECURE = process.env.OFFICE_COOKIE_SECURE !== '0';

const TZ = 'Asia/Jakarta';

export const AGENTS = [
  {
    id: 'pm',
    name: 'Rani',
    role: 'Project Manager',
    accent: '#f59e0b',
    zone: 'pm',
    area: 'pm-agent/ · docs/',
    prefixes: ['PM-', 'DOC-', 'REL-'],
    dirs: ['pm-agent/', 'docs/'],
  },
  {
    id: 'backend',
    name: 'Bima',
    role: 'Backend Engineer',
    accent: '#38bdf8',
    zone: 'backend',
    area: 'backend-agent/ · db/',
    prefixes: ['BE-', 'DEP-'],
    dirs: ['backend-agent/', 'db/', 'presentation-service/', 'scripts/'],
  },
  {
    id: 'frontend',
    name: 'Fajar',
    role: 'Frontend Engineer',
    accent: '#a78bfa',
    zone: 'frontend',
    area: 'frontend-agent/',
    prefixes: ['FE-', 'INF-'],
    dirs: ['frontend-agent/'],
  },
  {
    id: 'qa',
    name: 'Sari',
    role: 'QA Engineer',
    accent: '#34d399',
    zone: 'qa',
    area: 'qa-agent/',
    prefixes: ['QA-'],
    dirs: ['qa-agent/'],
  },
  {
    id: 'tryout',
    name: 'Tegar',
    role: 'Tryout Engineer',
    accent: '#f472b6',
    zone: 'tryout',
    area: 'tryout-agent/',
    prefixes: ['TRY-'],
    dirs: ['tryout-agent/'],
  },
  {
    id: 'research',
    name: 'Raka',
    role: 'Research Agent',
    accent: '#22d3ee',
    zone: 'research',
    area: 'n8n/ · research workflow',
    prefixes: ['RES-'],
    dirs: ['n8n/'],
  },
];

const AGENT_BY_ID = new Map(AGENTS.map((agent) => [agent.id, agent]));

const STATUS_RANK = {
  blocked: 0,
  in_progress: 1,
  review: 2,
  pending: 3,
  staging: 4,
  ready: 5,
  unknown: 6,
  done: 8,
  backlog: 9,
};

const STATUS_LABEL = {
  working: 'Bekerja',
  review: 'Review',
  blocked: 'Terblokir',
  idle: 'Siaga',
  offline: 'Offline',
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

function normalizeStatus(value) {
  const text = String(value || '').toLowerCase();
  if (text.includes('blocked')) return 'blocked';
  if (text.includes('in progress') || text.includes('in_progress') || text.includes('progress')) {
    return 'in_progress';
  }
  if (text === 'open' || text.includes('open')) return 'ready';
  if (text.includes('review')) return 'review';
  if (text.includes('pending')) return 'pending';
  if (text.includes('staging')) return 'staging';
  if (text.includes('ready')) return 'ready';
  if (text.includes('backlog')) return 'backlog';
  if (text.includes('done') || text.includes('go')) return 'done';
  return 'unknown';
}

export function parseStatusBoard(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const tasks = [];
  const byId = new Map();
  let phase = 'Roadmap';

  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      phase = line.replace(/^##\s+/, '').trim();
      continue;
    }
    if (!line.trim().startsWith('|')) continue;

    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length < 6) continue;

    const id = cells[0];
    if (!/^[A-Z]{2,12}-\d+$/.test(id)) continue;

    const owner = cells[1];
    const priority = cells[2];
    const statusRaw = cells[3];
    const dependency = cells[4];
    const note = cells.slice(5).join(' | ').trim();
    const status = normalizeStatus(statusRaw);
    const title = note && note !== '-' ? note : id;

    byId.set(id, {
      id,
      owner,
      priority,
      status,
      statusRaw,
      dependency,
      note,
      title,
      phase,
      index: tasks.length,
    });
    tasks.push({ id });
  }

  return [...byId.values()];
}

export function parseGateMarkdown(markdown) {
  const source = String(markdown || '');
  const idMatch = source.match(/\bREL-(\d+)\b/);
  if (!idMatch) return null;
  const phaseMatch =
    source.match(/\bFase\s+([0-9a-z]+)\b/i) ||
    source.match(/phase([0-9a-z]+)-release-gate/i);
  const decisionMatch =
    source.match(/Keputusan\s*:\s*\*{0,2}\s*(NO-GO|GO)\b/i) ||
    source.match(/Keputusan[^\n]*?\b(NO-GO|GO)\b/i) ||
    source.match(/^\|\s*Status\s*\|\s*\*{0,2}\s*(NO-GO|GO)\b/im) ||
    source.match(/^\s*Status\s*:\s*\*{0,2}\s*(NO-GO|GO)\b/im);
  return {
    id: `REL-${idMatch[1]}`,
    number: Number(idMatch[1]),
    decision: decisionMatch ? decisionMatch[1].toUpperCase() : 'UNKNOWN',
    phase: phaseMatch ? phaseMatch[1].toLowerCase() : '',
  };
}

export function mapFileToAgents(file) {
  const normalized = String(file || '').replaceAll('\\', '/');
  const ids = new Set();
  if (
    normalized.startsWith('backend-agent/') ||
    normalized.startsWith('db/') ||
    normalized.startsWith('presentation-service/') ||
    normalized.startsWith('scripts/')
  ) {
    ids.add('backend');
  }
  if (normalized.startsWith('frontend-agent/')) ids.add('frontend');
  if (normalized.startsWith('qa-agent/')) ids.add('qa');
  if (normalized.startsWith('tryout-agent/')) ids.add('tryout');
  if (
    normalized.startsWith('pm-agent/') ||
    normalized.startsWith('docs/') ||
    normalized === 'README.md' ||
    normalized.startsWith('office-agent/')
  ) {
    ids.add('pm');
  }
  if (normalized.startsWith('n8n/') || /research/i.test(normalized)) ids.add('research');
  return [...ids];
}

function parseGitLog(raw) {
  const commits = [];
  let current = null;
  for (const line of String(raw || '').split('\n')) {
    if (line.startsWith('@@')) {
      if (current) commits.push(current);
      const [hash, date, author, ...subjectParts] = line.slice(2).split('\x1f');
      current = {
        hash,
        date,
        author,
        subject: subjectParts.join('\x1f'),
        files: [],
      };
    } else if (line.trim() && current) {
      current.files.push(line.trim());
    }
  }
  if (current) commits.push(current);
  return commits;
}

function parseDirty(raw) {
  return String(raw || '')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      let file = line.slice(3).trim();
      if (file.includes(' -> ')) file = file.split(' -> ').pop();
      return { code: line.slice(0, 2).trim(), file };
    });
}

async function git(args, timeout = 6000) {
  try {
    const { stdout } = await execFileAsync('git', ['-C', REPO_ROOT, ...args], {
      timeout,
      maxBuffer: 4 * 1024 * 1024,
    });
    return stdout.trim();
  } catch {
    return '';
  }
}

async function readGates() {
  const dir = path.join(REPO_ROOT, 'qa-agent', 'reports');
  try {
    const files = await readdir(dir);
    const gateFiles = files.filter((file) => file.endsWith('-release-gate.md'));
    const gates = [];
    for (const file of gateFiles) {
      const full = path.join(dir, file);
      const [markdown, info] = await Promise.all([
        readFile(full, 'utf8').catch(() => ''),
        stat(full).catch(() => null),
      ]);
      const parsed = parseGateMarkdown(markdown);
      if (!parsed) continue;
      gates.push({
        ...parsed,
        file: `qa-agent/reports/${file}`,
        at: info ? info.mtime.toISOString() : null,
      });
    }
    return gates.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  } catch {
    return [];
  }
}

async function httpCheck(id, label, url, detail) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1400) });
    return {
      id,
      label,
      state: response.ok ? 'up' : 'down',
      detail: `${detail} · HTTP ${response.status}`,
    };
  } catch {
    return { id, label, state: 'down', detail };
  }
}

function tcpCheck(id, label, host, port, detail) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const done = (state) => {
      socket.destroy();
      resolve({ id, label, state, detail });
    };
    socket.setTimeout(900);
    socket.once('connect', () => done('up'));
    socket.once('timeout', () => done('down'));
    socket.once('error', () => done('down'));
  });
}

async function readServices() {
  const [api, presentation, n8n] = await Promise.all([
    httpCheck('api', 'REST API', 'http://127.0.0.1:8082/health', 'bank-soal-api · :8082'),
    httpCheck(
      'presentation',
      'Presentation',
      'http://127.0.0.1:8083/health',
      'renderer soal · :8083',
    ),
    tcpCheck('n8n', 'n8n Automation', '127.0.0.1', 5678, 'workflow · :5678'),
  ]);
  return [
    { id: 'office', label: 'Office 3D', state: 'up', detail: 'UI ini · :8084' },
    api,
    presentation,
    n8n,
  ];
}

function taskMatches(agent, task) {
  return agent.prefixes.some((prefix) => task.id.startsWith(prefix));
}

function buildAgentData(agent, tasks, commits, dirtyFiles, gates, services) {
  const agentTasks = tasks.filter((task) => taskMatches(agent, task));
  const activeTasks = agentTasks
    .filter((task) => task.status !== 'done' && task.status !== 'backlog')
    .sort(
      (a, b) =>
        (STATUS_RANK[a.status] ?? 7) - (STATUS_RANK[b.status] ?? 7) || b.index - a.index,
    );

  const latestDone = [...agentTasks].sort((a, b) => b.index - a.index)[0] || null;
  const effectiveActive = activeTasks.filter(
    (task) => !latestDone || task.index > latestDone.index,
  );
  let currentTask = effectiveActive[0] || latestDone || null;
  let currentCompleted = Boolean(currentTask && currentTask.status === 'done');

  const agentCommits = commits.filter((commit) =>
    commit.files.some((file) => mapFileToAgents(file).includes(agent.id)),
  );
  const agentDirty = dirtyFiles.filter((file) =>
    mapFileToAgents(file.file).includes(agent.id),
  );

  const counts = {
    total: agentTasks.length,
    done: agentTasks.filter((task) => task.status === 'done').length,
    active: activeTasks.length,
    blocked: agentTasks.filter((task) => task.status === 'blocked').length,
    uncommitted: agentDirty.length,
  };

  let status = 'idle';
  if (currentTask && !currentCompleted) {
    if (currentTask.status === 'blocked') status = 'blocked';
    else if (currentTask.status === 'review' || currentTask.status === 'pending') status = 'review';
    else status = 'working';
  }
  if (agentDirty.length > 0 && status === 'idle') status = 'working';
  if (agent.id === 'backend' && services.find((service) => service.id === 'api')?.state === 'down') {
    status = 'blocked';
  }

  if (!currentTask && agentDirty.length > 0) {
    currentTask = {
      id: 'WIP',
      title: 'Perubahan belum di-commit',
      status: 'in_progress',
      priority: '-',
      phase: 'Working tree',
      note: agentDirty.map((file) => file.file).join(', '),
      statusRaw: 'in_progress',
    };
    currentCompleted = false;
  }

  const recentGates = [...gates]
    .filter((gate) => {
      if (agent.id === 'qa') return true;
      if (agent.id === 'pm') return true;
      return false;
    })
    .slice(0, 3);

  return {
    id: agent.id,
    name: agent.name,
    role: agent.role,
    accent: agent.accent,
    zone: agent.zone,
    area: agent.area,
    status,
    statusLabel: STATUS_LABEL[status],
    currentTask,
    currentCompleted,
    counts,
    recentCommits: agentCommits.slice(0, 4).map((commit) => ({
      hash: commit.hash,
      date: commit.date,
      subject: commit.subject,
      files: commit.files.length,
    })),
    recentGates,
    lastActivityAt: agentCommits[0]?.date || null,
    topTasks: [...agentTasks]
      .sort((a, b) => b.index - a.index)
      .slice(0, 6)
      .map((task) => ({
        id: task.id,
        title: task.title,
        status: task.status,
        priority: task.priority,
        phase: task.phase,
      })),
  };
}

export async function buildOfficeData() {
  const [statusRaw, branch, head, headSubject, dirtyRaw, logRaw, gates, services] =
    await Promise.all([
      readFile(path.join(REPO_ROOT, 'pm-agent', 'progress', 'status-board.md'), 'utf8').catch(
        () => '',
      ),
      git(['rev-parse', '--abbrev-ref', 'HEAD']),
      git(['rev-parse', '--short', 'HEAD']),
      git(['log', '-1', '--pretty=%s']),
      git(['status', '--porcelain']),
      git([
        'log',
        '-n',
        '18',
        '--date=iso-strict',
        '--pretty=format:@@%h%x1f%ad%x1f%an%x1f%s',
        '--name-only',
      ]),
      readGates(),
      readServices(),
    ]);

  const tasks = parseStatusBoard(statusRaw);
  const commits = parseGitLog(logRaw);
  const dirtyFiles = parseDirty(dirtyRaw);
  const agents = AGENTS.map((agent) =>
    buildAgentData(agent, tasks, commits, dirtyFiles, gates, services),
  );

  const activities = [
    ...commits.slice(0, 9).map((commit) => ({
      type: 'commit',
      at: commit.date,
      title: commit.subject,
      meta: `${commit.hash} · ${commit.author}`,
      agentIds: [...new Set(commit.files.flatMap((file) => mapFileToAgents(file)))],
    })),
    ...gates.slice(0, 7).map((gate) => ({
      type: 'gate',
      at: gate.at,
      title: `${gate.id} ${gate.decision}`,
      meta: gate.phase ? `Fase ${gate.phase}` : 'Release gate',
      agentIds: ['pm', 'qa'],
    })),
  ]
    .sort((a, b) => (b.at || '').localeCompare(a.at || ''))
    .slice(0, 12);

  const doneCount = tasks.filter((task) => task.status === 'done').length;
  const activeAgents = agents.filter((agent) =>
    ['working', 'review', 'blocked'].includes(agent.status),
  ).length;
  const latestGate = gates[0] || null;

  return {
    generatedAt: new Date().toISOString(),
    timezone: TZ,
    repo: {
      root: REPO_ROOT,
      branch: branch || 'unknown',
      head: head || 'unknown',
      headSubject: headSubject || '',
      dirty: dirtyFiles.length,
    },
    summary: {
      agents: agents.length,
      tasks: tasks.length,
      done: doneCount,
      active: activeAgents,
      blocked: agents.filter((agent) => agent.status === 'blocked').length,
      gates: gates.length,
      lastGate: latestGate,
      dirty: dirtyFiles.length,
    },
    services,
    gates: gates.slice(0, 8),
    activities,
    agents,
  };
}

let cache = { at: 0, data: null };

async function getOfficeData(force = false) {
  if (!force && cache.data && Date.now() - cache.at < 5000) return cache.data;
  const data = await buildOfficeData();
  cache = { at: Date.now(), data };
  return data;
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === req.headers.host;
  } catch {
    return false;
  }
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const piece = part.trim();
    if (!piece) continue;
    const index = piece.indexOf('=');
    if (index === -1) continue;
    out[piece.slice(0, index)] = decodeURIComponent(piece.slice(index + 1));
  }
  return out;
}

function createSession(username) {
  const payload = Buffer.from(
    JSON.stringify({
      u: username,
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL,
    }),
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function readSession(req) {
  const token = parseCookies(req).office_session;
  if (!token || !token.includes('.')) return null;
  const [payload, signature] = token.split('.');
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(signature || '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

const loginAttempts = new Map();

function clientIp(req) {
  return (
    String(req.headers['cf-connecting-ip'] || '').trim() ||
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

function isRateLimited(ip) {
  const entry = loginAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    loginAttempts.delete(ip);
    return false;
  }
  return entry.count >= 5;
}

function recordFailure(ip) {
  const entry = loginAttempts.get(ip);
  if (!entry || Date.now() > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: Date.now() + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function setSessionCookie(res, token, remember = true) {
  const secure = COOKIE_SECURE ? '; Secure' : '';
  const maxAge = remember ? `; Max-Age=${SESSION_TTL}` : '';
  res.setHeader(
    'Set-Cookie',
    `office_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${maxAge}${secure}`,
  );
}

function clearSessionCookie(res) {
  const secure = COOKIE_SECURE ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `office_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`,
  );
}

function readJsonBody(req, limit = 8192) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        finish({});
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        finish(text ? JSON.parse(text) : {});
      } catch {
        finish({});
      }
    });
    req.on('error', () => finish({}));
  });
}

function send(res, status, body, headers = {}) {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': payload.length,
    ...headers,
  });
  res.end(payload);
}

function sendJson(res, status, value, headers = {}) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(body);
}

function redirect(res, location) {
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

async function serveFile(req, res, filePath, cacheControl) {
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return false;
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': cacheControl,
      'Last-Modified': info.mtime.toUTCString(),
    });
    if (req.method === 'HEAD') {
      res.end();
      return true;
    }
    createReadStream(filePath).pipe(res);
    return true;
  } catch {
    return false;
  }
}

async function serveStatic(req, res, pathname, authenticated) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const candidate = path.resolve(DIST, relative);
  if (!candidate.startsWith(DIST + path.sep) && candidate !== path.join(DIST, 'index.html')) {
    return false;
  }
  const isAsset = pathname.startsWith('/assets/');
  const cacheControl = isAsset
    ? 'public, max-age=31536000, immutable'
    : 'no-cache, no-store, must-revalidate';
  if (await serveFile(req, res, candidate, cacheControl)) return true;

  const hasExtension = path.extname(pathname) !== '';
  if (!hasExtension && authenticated) {
    return serveFile(req, res, path.join(DIST, 'index.html'), 'no-cache, no-store, must-revalidate');
  }
  return false;
}

function loginPage() {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#f7f2e8">
<title>Masuk · Hanyadi Virtual Office</title>
<style>
  :root{--bg:#f7f2e8;--panel:rgba(255,252,245,.88);--line:rgba(120,96,66,.2);--text:#2f2922;--muted:#6f6557;--accent:#0d9488;--accent2:#b45309;--danger:#be123c;color-scheme:light}
  *{box-sizing:border-box}html,body{height:100%}body{margin:0;background:radial-gradient(1200px 700px at 15% 10%,rgba(215,195,164,.45),transparent 55%),radial-gradient(900px 600px at 85% 85%,rgba(226,210,178,.5),transparent 55%),var(--bg);color:var(--text);font-family:"Segoe UI",system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif;display:grid;place-items:center;padding:24px;overflow-x:hidden}
  body:before{content:"";position:fixed;inset:0;background-image:linear-gradient(rgba(120,96,66,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(120,96,66,.06) 1px,transparent 1px);background-size:44px 44px;mask-image:radial-gradient(circle at 50% 45%,#000 10%,transparent 78%);pointer-events:none}
  .orb{position:fixed;border-radius:50%;filter:blur(50px);opacity:.35;pointer-events:none;animation:float 9s ease-in-out infinite}
  .orb.a{width:280px;height:280px;background:#e8d5b5;top:-80px;left:-70px}
  .orb.b{width:240px;height:240px;background:#f0e0c8;bottom:-80px;right:-50px;animation-delay:-3s}
  @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(16px)}}
  .shell{width:min(430px,100%);position:relative;z-index:1}
  .brand{display:flex;align-items:center;gap:12px;margin:0 0 18px 4px}
  .mark{width:44px;height:44px;border-radius:13px;display:grid;place-items:center;background:linear-gradient(145deg,#0d9488,#115e59);box-shadow:0 12px 30px rgba(13,148,136,.22);font-weight:800;font-size:19px;color:#fffdf8;letter-spacing:-1px}
  .brand h1{font-size:16px;margin:0;letter-spacing:.2px}.brand p{margin:2px 0 0;color:var(--muted);font-size:12px}
  .card{background:linear-gradient(180deg,rgba(255,252,245,.95),rgba(250,245,235,.96));border:1px solid var(--line);border-radius:22px;padding:30px 28px 26px;box-shadow:0 30px 80px rgba(78,63,41,.16),inset 0 1px 0 rgba(255,255,255,.7);backdrop-filter:blur(14px)}
  .eyebrow{display:inline-flex;align-items:center;gap:8px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);margin-bottom:10px}
  .dot{width:7px;height:7px;border-radius:50%;background:#15803d;box-shadow:0 0 0 4px rgba(21,128,61,.12)}
  h2{margin:0 0 6px;font-size:25px;letter-spacing:-.6px}
  .lead{margin:0 0 24px;color:var(--muted);font-size:13.5px;line-height:1.6}
  label{display:block;font-size:12px;font-weight:600;color:#4a4034;margin:0 0 7px}
  .field{position:relative;margin-bottom:16px}
  input{width:100%;background:#fffdf8;border:1px solid rgba(120,96,66,.26);color:var(--text);border-radius:12px;padding:13px 14px;font:inherit;font-size:14px;outline:none;transition:border-color .18s,box-shadow .18s}
  input:focus{border-color:rgba(13,148,136,.65);box-shadow:0 0 0 4px rgba(13,148,136,.12)}
  input::placeholder{color:#8c8172}
  .toggle{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:var(--muted);font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;padding:8px;border-radius:8px}
  .toggle:hover{color:var(--accent)}
  .row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:2px 0 20px;font-size:12px;color:var(--muted)}
  .remember{display:flex;align-items:center;gap:8px}.remember input{width:auto;accent-color:var(--accent)}
  button.submit{width:100%;border:0;border-radius:12px;padding:13px 16px;font:inherit;font-weight:800;font-size:14px;letter-spacing:.2px;color:#fffdf8;background:linear-gradient(135deg,#0d9488,#115e59);cursor:pointer;box-shadow:0 16px 40px rgba(13,148,136,.2);transition:transform .16s,filter .16s}
  button.submit:hover{transform:translateY(-1px);filter:brightness(1.05)}
  button.submit:disabled{opacity:.65;cursor:wait;transform:none}
  .error{min-height:20px;margin:14px 0 0;font-size:12.5px;color:var(--danger);text-align:center}
  .foot{margin-top:18px;display:flex;align-items:center;justify-content:center;gap:8px;color:#85796a;font-size:11.5px;text-align:center}
  .foot b{color:#4a4034;font-weight:600}
  @media(max-width:480px){.card{padding:24px 20px}.brand h1{font-size:15px}}
</style>
</head>
<body>
<div class="orb a"></div><div class="orb b"></div>
<main class="shell">
  <div class="brand">
    <div class="mark">H</div>
    <div><h1>Hanyadi Virtual Office</h1><p>Ruang kerja agent · internal</p></div>
  </div>
  <section class="card">
    <div class="eyebrow"><span class="dot"></span>Akses terbatas</div>
    <h2>Masuk ke office</h2>
    <p class="lead">Pantau agent PM, Backend, Frontend, QA, Tryout, dan Research secara real-time.</p>
    <form id="login-form" novalidate>
      <div class="field">
        <label for="username">Username</label>
        <input id="username" name="username" type="text" autocomplete="username" spellcheck="false" placeholder="admin" required>
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" placeholder="Masukkan password" required autofocus>
        <button class="toggle" id="toggle-password" type="button" aria-label="Tampilkan password">Lihat</button>
      </div>
      <div class="row">
        <label class="remember" for="remember"><input id="remember" type="checkbox" checked> Ingat sesi 7 hari</label>
        <span>HTTPS · aman</span>
      </div>
      <button class="submit" id="submit" type="submit">Masuk ke Virtual Office</button>
      <p class="error" id="error" role="alert"></p>
    </form>
  </section>
  <div class="foot"><b>office.hanyadi.web.id</b><span>·</span><span>monitoring agent &amp; rilis</span></div>
</main>
<script>
(function(){
  var form=document.getElementById('login-form');
  var error=document.getElementById('error');
  var submit=document.getElementById('submit');
  var password=document.getElementById('password');
  var toggle=document.getElementById('toggle-password');
  toggle.addEventListener('click',function(){
    var show=password.type==='password';
    password.type=show?'text':'password';
    toggle.textContent=show?'Sembunyi':'Lihat';
  });
  form.addEventListener('submit',async function(event){
    event.preventDefault();
    error.textContent='';
    var username=document.getElementById('username').value.trim();
    var pass=password.value;
    if(!username||!pass){error.textContent='Username dan password wajib diisi.';return;}
    submit.disabled=true;
    submit.textContent='Memeriksa...';
    try{
      var response=await fetch('/api/login',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        credentials:'same-origin',
        body:JSON.stringify({username:username,password:pass,remember:document.getElementById('remember').checked})
      });
      var data=await response.json().catch(function(){return {};});
      if(response.ok){
        submit.textContent='Berhasil. Membuka office...';
        window.location.replace('/');
        return;
      }
      error.textContent=data.error||'Login gagal. Coba lagi.';
      password.value='';
      password.focus();
    }catch(err){
      error.textContent='Tidak dapat menghubungi server. Periksa koneksi Anda.';
    }
    submit.disabled=false;
    submit.textContent='Masuk ke Virtual Office';
  });
})();
</script>
</body>
</html>`;
}

async function handleLogin(req, res) {
  if (!sameOrigin(req)) {
    sendJson(res, 403, { error: 'Origin tidak valid.' });
    return;
  }
  const ip = clientIp(req);
  if (isRateLimited(ip)) {
    sendJson(res, 429, { error: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.' });
    return;
  }
  if (!OFFICE_PASSWORD) {
    sendJson(res, 503, { error: 'Login belum dikonfigurasi oleh administrator.' });
    return;
  }
  const body = await readJsonBody(req);
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  if (!safeEqual(username, OFFICE_USERNAME) || !safeEqual(password, OFFICE_PASSWORD)) {
    recordFailure(ip);
    await new Promise((resolve) => setTimeout(resolve, 350));
    sendJson(res, 401, { error: 'Username atau password salah.' });
    return;
  }
  loginAttempts.delete(ip);
  setSessionCookie(res, createSession(username), Boolean(body.remember));
  sendJson(res, 200, { ok: true });
}

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === '/health') {
      sendJson(res, 200, { ok: true, service: 'hanyadi-virtual-office' });
      return;
    }

    if (pathname === '/api/login' && req.method === 'POST') {
      await handleLogin(req, res);
      return;
    }

    if (pathname === '/api/logout' && req.method === 'POST') {
      clearSessionCookie(res);
      sendJson(res, 200, { ok: true });
      return;
    }

    const session = readSession(req);

    if (pathname === '/api/session' && req.method === 'GET') {
      sendJson(res, 200, {
        authenticated: Boolean(session),
        username: session?.u || null,
      });
      return;
    }

    if (pathname === '/login' && (req.method === 'GET' || req.method === 'HEAD')) {
      if (session) {
        redirect(res, '/');
        return;
      }
      send(res, 200, loginPage(), {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      return;
    }

    if (pathname === '/api/office' && req.method === 'GET') {
      if (!session) {
        sendJson(res, 401, { error: 'Sesi tidak valid. Silakan login.' });
        return;
      }
      const data = await getOfficeData(url.searchParams.get('refresh') === '1');
      sendJson(res, 200, data);
      return;
    }

    if (pathname === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (pathname.startsWith('/assets/')) {
      if (await serveStatic(req, res, pathname, Boolean(session))) return;
      send(res, 404, 'Not found');
      return;
    }

    if (!session) {
      if (pathname.startsWith('/api/')) {
        sendJson(res, 401, { error: 'Sesi tidak valid. Silakan login.' });
        return;
      }
      redirect(res, '/login');
      return;
    }

    if (await serveStatic(req, res, pathname, true)) return;

    if (req.method === 'GET') {
      const served = await serveStatic(req, res, '/', true);
      if (served) return;
    }
    send(res, 404, 'Not found');
  } catch (error) {
    console.error('[office] request error', error);
    if (!res.headersSent) sendJson(res, 500, { error: 'Internal server error' });
    else res.end();
  }
});

function start() {
  if (!OFFICE_PASSWORD) {
    console.warn(
      '[office] OFFICE_PASSWORD belum diatur. Form login akan menolak semua percobaan.',
    );
  }
  server.listen(PORT, HOST, () => {
    console.log(`[office] Hanyadi Virtual Office listening on http://${HOST}:${PORT}`);
  });
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) start();

export { server };
