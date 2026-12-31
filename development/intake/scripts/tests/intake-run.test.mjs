import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { queuePath, readQueue } from '../../signal.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const tool = join(here, '..', 'intake-run.mjs');
const detect = join(here, '..', '..', 'intake-deps', 'scripts', 'detect-outdated.mjs');

test('help exits 0 and missing config exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run([]).status, 2);
  assert.equal(run(['--config']).status, 2);
});

test('runs configured sources through intake-pull', () => {
  const root = mkdtempSync(join(tmpdir(), 'run-'));
  try {
    const feed = join(root, 'outdated.jsonl');
    writeFileSync(feed, '{"package":"example-lib","current":"old","wanted":"newer"}\n');
    const config = join(root, 'config.json');
    writeFileSync(
      config,
      JSON.stringify({
        sources: [{ name: 'deps', command: [process.execPath, detect, '--input', feed] }],
      }),
    );
    const got = run(['--config', config, '--root', root]);
    assert.equal(got.status, 0, got.stderr);
    const summary = JSON.parse(got.stdout.trim());
    assert.equal(summary.ok, true);
    assert.equal(readQueue(queuePath(root)).length, 1);
    assert.equal(readQueue(queuePath(root))[0].source, 'deps');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('via check-signal admits printed signal objects', () => {
  const root = mkdtempSync(join(tmpdir(), 'run-'));
  try {
    const printer = join(root, 'print.mjs');
    writeFileSync(
      printer,
      `process.stdout.write(JSON.stringify({
        source: 'deps',
        kind: 'chore',
        title: 'example-lib',
        summary: 'newer',
        tier: 'pull',
        payload: { source_id: 'example-lib', actual: 'newer' },
        refs: [],
        created: '2026-01-06T00:00:00Z',
        updated: '2026-01-06T00:00:00Z'
      }) + '\\n');\n`,
    );
    const config = join(root, 'config.json');
    writeFileSync(
      config,
      JSON.stringify({
        sources: [{ name: 'deps', via: 'check-signal', command: [process.execPath, printer] }],
      }),
    );
    const got = run(['--config', config, '--root', root]);
    assert.equal(got.status, 0, got.stderr);
    assert.equal(readQueue(queuePath(root))[0].title, 'example-lib');
  } finally {
    rmSync(root, { recursive: true });
  }
});

function run(args) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
}
