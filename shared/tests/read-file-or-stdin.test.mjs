import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readFileOrStdin } from '../read-file-or-stdin.mjs';

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', 'read-file-or-stdin.mjs');

function fromStdin(source) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', source], {
    encoding: 'utf8',
    input: 'beta\n',
  });
}

test('returns the file when file is set', () => {
  const dir = mkdtempSync(join(tmpdir(), 'read-file-'));
  const file = join(dir, 'row.txt');
  writeFileSync(file, 'alpha\n');
  try {
    assert.equal(readFileOrStdin({ file }), 'alpha\n');
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('throws when the file is missing', () => {
  assert.throws(() => readFileOrStdin({ file: join(tmpdir(), 'read-file-missing.txt') }));
});

test('returns stdin when file is unset', () => {
  const source = `import { readFileOrStdin } from ${JSON.stringify(mod)}; process.stdout.write(readFileOrStdin({}));`;
  const got = fromStdin(source);
  assert.equal(got.status, 0, got.stderr);
  assert.equal(got.stdout, 'beta\n');
});

test('returns empty when stdin cannot be read', () => {
  const source = [
    'import { closeSync } from "node:fs";',
    `import { readFileOrStdin } from ${JSON.stringify(mod)};`,
    'closeSync(0);',
    'process.stdout.write(readFileOrStdin({}));',
  ].join('\n');
  const got = fromStdin(source);
  assert.equal(got.status, 0, got.stderr);
  assert.equal(got.stdout, '');
});
