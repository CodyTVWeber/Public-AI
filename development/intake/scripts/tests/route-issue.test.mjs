import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const route = join(here, '..', 'route-issue.mjs');
const mock = join(here, '..', '..', '..', 'plan', 'align', 'scripts', 'check-mock.mjs');
const writeIssue = join(here, '..', 'write-issue.mjs');
const shape = join(here, '..', '..', '..', 'plan', 'align', 'assets', 'mock');

function issue(fields) {
  return [
    '# Bug: sample',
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
    '## Issue description',
    '',
    'Save drops the row.',
    '',
    '## Steps to reproduce',
    '',
    'Open gallery and click Save.',
    '',
    '## Expected outcome',
    '',
    fields.expected ?? 'The row stays.',
    '',
    '## Actual outcome',
    '',
    'The row disappears.',
    '',
    '## Impact of the issue',
    '',
    'A member cannot keep a chosen template.',
    '',
    '## Root-cause hypotheses',
    '',
    '### H1: client drops the id',
    '',
    '- Fix: keep the id in the form payload',
    '',
    '## What to monitor',
    '',
    'UI: chosen row after Save.',
    '',
    '## Evidence',
    '',
    '| Kind | Ref |',
    '| --- | --- |',
    '| script | docs/intake/2026-12-01-logs-sample/repro.sh |',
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

test('an empty expected outcome routes to align', () => {
  const got = runRoute(issue({ expected: '', gaps: 'expected' }));
  assert.equal(got.status, 0);
  assert.equal(JSON.parse(got.stdout).route, 'align');
});

test('the mock shape passes and a missing script routes to align', () => {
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
  assert.equal(got.status, 0);
  assert.equal(JSON.parse(got.stdout).route, 'align');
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
