import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'emit-rfp.mjs');

function run(args) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
}

describe('emit-rfp', () => {
  test('admits one RFP signal onto the queue', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-rfp-'));
    const file = join(root, 'sample-rfp.txt');
    try {
      writeFileSync(file, '# Widget RFP\n\n1. Scope\nThe vendor shall deliver widgets.\n');
      const out = run([file, '--root', root]);
      assert.equal(out.status, 0, out.stderr);
      const row = JSON.parse(out.stdout.trim());
      assert.equal(row.source, 'rfp');
      assert.equal(row.kind, 'feature');
      assert.equal(row.title, 'Widget RFP');
      assert.equal(row.tier, 'parse');
      assert.equal(row.payload.greenfield, true);
      assert.ok(row.refs[0].endsWith('sample-rfp.txt'));
      const queue = readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim().split('\n');
      assert.equal(queue.length, 1);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('uses --title when set', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-rfp-'));
    const file = join(root, 'plain.txt');
    try {
      writeFileSync(file, '1. Scope\nVendor shall deliver.\n');
      const out = run([file, '--root', root, '--title', 'Named package']);
      assert.equal(out.status, 0, out.stderr);
      assert.equal(JSON.parse(out.stdout.trim()).title, 'Named package');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('rejects an empty RFP', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-rfp-'));
    const file = join(root, 'empty.txt');
    try {
      writeFileSync(file, '   \n');
      const out = run([file, '--root', root]);
      assert.equal(out.status, 3);
      assert.match(out.stderr, /empty RFP/);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('usage and missing file', () => {
    assert.equal(run([]).status, 2);
    assert.equal(run(['--help']).status, 0);
    assert.equal(run([join(tmpdir(), 'missing-rfp.txt')]).status, 3);
  });

  test('dedupes the same RFP content on a second emit', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-rfp-'));
    const file = join(root, 'same.txt');
    try {
      writeFileSync(file, '# Same\nBody line\n');
      assert.equal(run([file, '--root', root]).status, 0);
      const second = run([file, '--root', root]);
      assert.equal(second.status, 0, second.stderr);
      const queue = readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim().split('\n');
      assert.equal(queue.length, 1);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('falls back to basename when no heading; honors --queue', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-rfp-'));
    const file = join(root, 'plain-name.txt');
    const queue = join(root, 'q.jsonl');
    try {
      writeFileSync(file, 'Vendor shall deliver widgets.\n');
      const out = run([file, '--queue', queue]);
      assert.equal(out.status, 0, out.stderr);
      const row = JSON.parse(out.stdout.trim());
      assert.equal(row.title, 'plain-name');
      assert.equal(readFileSync(queue, 'utf8').trim().split('\n').length, 1);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('bad flags are usage errors', () => {
    assert.equal(run(['--bogus']).status, 2);
    assert.equal(run(['--title']).status, 2);
  });
});
