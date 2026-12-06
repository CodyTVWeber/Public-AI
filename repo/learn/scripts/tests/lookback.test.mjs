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
  const result = run(['--fixtures', '--source', 'grok-bot', '--source', 'chat-transcript']);
  assert.equal(result.status, 0);
  const out = JSON.parse(result.stdout);
  assert.ok(out.opportunities.length >= 1);
  const grok = out.access.find((row) => row.source === 'grok-bot');
  assert.equal(grok?.confirmed, false);
});

test('unknown source exits 2', () => {
  assert.equal(run(['--source', 'missing']).status, 2);
});