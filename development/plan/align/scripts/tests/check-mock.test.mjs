import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, cpSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const tool = join(here, '..', 'check-mock.mjs');
const shape = join(here, '..', '..', 'assets', 'mock');

function run(dir) {
  return spawnSync(process.execPath, [tool, dir], { encoding: 'utf8' });
}

test('shipped mock shape passes', () => {
  const got = run(shape);
  assert.equal(got.status, 0);
  assert.equal(JSON.parse(got.stdout).ok, true);
});

test('missing dir fails', () => {
  const got = run(join(tmpdir(), 'check-mock-missing'));
  assert.equal(got.status, 1);
  assert.match(got.stderr, /missing/);
});

test('wrong file set fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mock-'));
  cpSync(shape, dir, { recursive: true });
  writeFileSync(join(dir, 'extra.txt'), 'x\n');
  const got = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(got.status, 1);
  assert.match(got.stderr, /files/);
});

test('inline style fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mock-'));
  cpSync(shape, dir, { recursive: true });
  const html = readFileSync(join(dir, 'index.html'), 'utf8').replace('</head>', '<style>x{}</style></head>');
  writeFileSync(join(dir, 'index.html'), html);
  const got = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(got.status, 1);
  assert.match(got.stderr, /style/);
});

test('missing css or js link fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mock-'));
  cpSync(shape, dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), '<!DOCTYPE html><html><head></head><body><main></main><script src="app.js"></script></body></html>\n');
  const got = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(got.status, 1);
  assert.match(got.stderr, /links/);
});

test('extra script tag fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mock-'));
  cpSync(shape, dir, { recursive: true });
  const html = readFileSync(join(dir, 'index.html'), 'utf8').replace(
    '<script src="app.js"></script>',
    '<script src="app.js"></script><script src="extra.js"></script>',
  );
  writeFileSync(join(dir, 'index.html'), html);
  const got = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(got.status, 1);
  assert.match(got.stderr, /script/);
});

test('file over line cap fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mock-'));
  cpSync(shape, dir, { recursive: true });
  writeFileSync(join(dir, 'app.js'), `${'x\n'.repeat(81)}`);
  const got = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(got.status, 1);
  assert.match(got.stderr, /lines/);
});

test('help exits 0', () => {
  const got = spawnSync(process.execPath, [tool, '-h'], { encoding: 'utf8' });
  assert.equal(got.status, 0);
});
