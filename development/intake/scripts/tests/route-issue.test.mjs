import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const route = join(here, '..', 'route-issue.mjs');
const mock = join(here, '..', 'check-mock.mjs');
const writeIssue = join(here, '..', 'write-issue.mjs');
const shape = join(here, '..', '..', 'assets', 'mock');

function issue(fields) {
  return [
    '# Issue: sample',
    '',
    'Date: 2026-12-01',
    '',
    '## Source',
    '',
    '- source: logs',
    '- source_id: abc',
    '- kind: bug',
    `- greenfield: ${fields.greenfield || 'no'}`,
    '',
    '## Expected behavior',
    '',
    'answers',
    '',
    '## Actual behavior',
    '',
    'throws',
    '',
    '## Desired behavior',
    '',
    fields.desired ?? 'answers',
    '',
    '## Steps to reproduce',
    '',
    '### Should happen',
    '',
    'a response',
    '',
    '### Did happen',
    '',
    'a throw',
    '',
    '## How it occurred',
    '',
    'no catch',
    '',
    '## Recreate',
    '',
    fields.recreate || 'possible',
    '',
    '## Gaps',
    '',
    fields.gaps || 'none',
    '',
  ].join('\n');
}

function runRoute(text, withMock) {
  const dir = mkdtempSync(join(tmpdir(), 'issue-'));
  const file = join(dir, '2026-12-01-logs-sample.md');
  writeFileSync(file, text);
  if (withMock) cpSync(shape, file.replace(/\.md$/, ''), { recursive: true });
  const got = spawnSync(process.execPath, [route, file], { encoding: 'utf8' });
  rmSync(dir, { recursive: true });
  return got;
}

test('a complete issue routes to plan', () => {
  const got = runRoute(issue({}));
  assert.equal(got.status, 0);
  assert.equal(JSON.parse(got.stdout).route, 'plan');
});

test('an empty desired behavior routes to align', () => {
  const got = runRoute(issue({ desired: '', gaps: 'desired' }));
  assert.equal(got.status, 0);
  assert.equal(JSON.parse(got.stdout).route, 'align');
});

test('the mock shape passes and a missing script does not route to plan', () => {
  const shapeRun = spawnSync(process.execPath, [mock, shape], { encoding: 'utf8' });
  assert.equal(shapeRun.status, 0);
  const dir = mkdtempSync(join(tmpdir(), 'issue-'));
  const file = join(dir, '2026-12-01-logs-sample.md');
  writeFileSync(file, issue({ greenfield: 'yes' }));
  const folder = file.replace(/\.md$/, '');
  mkdirSync(folder);
  cpSync(join(shape, 'index.html'), join(folder, 'index.html'));
  cpSync(join(shape, 'app.css'), join(folder, 'app.css'));
  const got = spawnSync(process.execPath, [route, file], { encoding: 'utf8' });
  rmSync(dir, { recursive: true });
  assert.equal(got.status, 3);
  assert.equal(JSON.parse(got.stdout).route, 'blocked');
});

test('write-issue leaves a thin issue on the align route', () => {
  const dir = mkdtempSync(join(tmpdir(), 'issue-'));
  const signal = join(dir, 'signal.json');
  writeFileSync(signal, JSON.stringify({
    source: 'logs',
    source_id: 'abc',
    kind: 'bug',
    title: 'api boom',
    actual: 'throws',
  }));
  const wrote = spawnSync(process.execPath, [writeIssue, '--signal', signal, '--date', '2026-12-01', '--dir', dir], { encoding: 'utf8' });
  assert.equal(wrote.status, 0);
  const routed = spawnSync(process.execPath, [route, wrote.stdout.trim()], { encoding: 'utf8' });
  rmSync(dir, { recursive: true });
  assert.equal(routed.status, 0);
  assert.equal(JSON.parse(routed.stdout).route, 'align');
});
