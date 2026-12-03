import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStatusBoard, parseGateMarkdown, mapFileToAgents } from './index.js';

test('parseStatusBoard membaca task, status, dan fase', () => {
  const markdown = `
## Fase 6ae — Pendaftaran

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| QA-47 | QA | P0 | done / GO | BE-50 | Sepuluh skenario lolos |
| BE-50 | Backend | P0 | in_progress | PM-35 | Endpoint publik |

## Fase 6z — Import

| Task ID | Owner | Prioritas | Status | Dependency | Catatan |
|---|---|---|---|---|---|
| QA-46 | QA | P0 | blocked | BE-49 | Menunggu perbaikan |
`;

  const tasks = parseStatusBoard(markdown);
  assert.equal(tasks.length, 3);
  assert.deepEqual(
    tasks.map((task) => [task.id, task.status, task.phase]),
    [
      ['QA-47', 'done', 'Fase 6ae — Pendaftaran'],
      ['BE-50', 'in_progress', 'Fase 6ae — Pendaftaran'],
      ['QA-46', 'blocked', 'Fase 6z — Import'],
    ],
  );
});

test('parseGateMarkdown membaca nomor, fase, dan keputusan', () => {
  const gate = parseGateMarkdown(`# REL-37 — Release Gate Fase 6ae

Keputusan: **REL-37 GO**
`);
  assert.deepEqual(gate, {
    id: 'REL-37',
    number: 37,
    decision: 'GO',
    phase: '6ae',
  });
  assert.equal(parseGateMarkdown('# Tanpa gate'), null);

  assert.deepEqual(
    parseGateMarkdown(
      `# REL-24 — Release Gate RBAC\n\n| Item | Nilai |\n|---|---|\n| Status | GO |\n`,
    ),
    { id: 'REL-24', number: 24, decision: 'GO', phase: '' },
  );
});

test('mapFileToAgents memetakan file ke agent yang tepat', () => {
  assert.deepEqual(mapFileToAgents('backend-agent/src/tryoutRoutes.js'), ['backend']);
  assert.deepEqual(mapFileToAgents('frontend-agent/src/App.jsx'), ['frontend']);
  assert.deepEqual(mapFileToAgents('qa-agent/tests/phase6ae.mjs'), ['qa']);
  assert.deepEqual(mapFileToAgents('tryout-agent/app.js'), ['tryout']);
  assert.deepEqual(mapFileToAgents('pm-agent/progress/status-board.md'), ['pm']);
  assert.deepEqual(mapFileToAgents('n8n/research-agent.workflow.json'), ['research']);
});
