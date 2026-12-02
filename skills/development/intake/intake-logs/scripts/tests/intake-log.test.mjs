import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-log.mjs');
const pattern = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'pattern.json');

function run(args, input = '') {
  return spawnSync('node', [tool, '--config', pattern, ...args], {
    encoding: 'utf8',
    input,
  });
}

test('admitted error line prints ticket and spawn and writes files', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'intake-'));
  const line = '{"level":"error","message":"unhandled boom","service":"api"}\n';
  const r = run(['--out', outDir], line);
  assert.equal(r.status, 0);
  const files = readdirSync(outDir);
  rmSync(outDir, { recursive: true });
  assert.equal(files.filter((f) => f.startsWith('ticket-')).length, 1);
  assert.equal(files.filter((f) => f.startsWith('spawn-')).length, 1);
  const out = JSON.parse(r.stdout.trim());
  assert.equal(out.ticket.source, 'logs');
  assert.equal(out.ticket.kind, 'bug');
  assert.equal(out.ticket.title, 'api: unhandled boom');
  assert.equal(out.ticket.source_id, out.ticket.fingerprint);
  assert.match(out.ticket.fingerprint, /^[a-f0-9]{64}$/);
  assert.equal(out.spawn.flow, 'plan-implement-review');
  assert.deepEqual(out.spawn.phases, ['plan', 'implement', 'review']);
});

test('info level yields empty stdout and no files', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'intake-'));
  const r = run(['--out', outDir], '{"level":"info","message":"unhandled boom"}\n');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
  assert.deepEqual(readdirSync(outDir), []);
  rmSync(outDir, { recursive: true });
});

test('error without pattern and non-json yield empty stdout', () => {
  for (const input of ['{"level":"error","message":"disk full"}\n', 'not json\n']) {
    const outDir = mkdtempSync(join(tmpdir(), 'intake-'));
    const r = run(['--out', outDir], input);
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.deepEqual(readdirSync(outDir), []);
    rmSync(outDir, { recursive: true });
  }
});

test('help exits 0 and bad flag exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run(['--nope']).status, 2);
});