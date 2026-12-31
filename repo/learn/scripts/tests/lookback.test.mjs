import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const lookback = join(here, '..', 'lookback.mjs');

function run(args) {
  return spawnSync('node', [lookback, ...args], { encoding: 'utf8' });
}

test('fixtures prints opportunities and grok-bot access', () => {
  const result = run(['--fixtures']);
  assert.equal(result.status, 0);
  const out = JSON.parse(result.stdout);
  assert.ok(out.opportunities.length >= 1);
  const grok = out.access.find((row) => row.source === 'grok-bot');
  assert.equal(grok && grok.confirmed, false);
});

test('unknown source exits 2', () => {
  assert.equal(run(['--source', 'missing']).status, 2);
});

test('unknown cadence exits 2', () => {
  assert.equal(run(['--fixtures', '--cadence', 'monthly']).status, 2);
});

test('report markdown uses rolling Retro findings title', () => {
  const result = run(['--fixtures', '--report', '--as-of', '2026-01-20T00:00:00.000Z', '--window', '30d']);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^# Retro findings \(rolling\)/);
  assert.match(result.stdout, /Local: /);
  assert.match(result.stdout, /Public-AI: /);
});

test('json report ship is issue-or-draft by default', () => {
  const result = run(['--fixtures', '--as-of', '2026-01-20T00:00:00.000Z', '--window', '30d']);
  assert.equal(result.status, 0);
  const out = JSON.parse(result.stdout);
  assert.equal(out.report.ship, 'issue-or-draft');
  assert.equal(out.report.title, 'Retro findings (rolling)');
});