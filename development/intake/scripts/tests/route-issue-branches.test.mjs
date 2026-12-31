import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const route = join(here, '..', 'route-issue.mjs');
const shape = join(here, '..', '..', '..', 'plan', 'align', 'assets', 'mock');

test('help exits 0 and a missing file exits 2', () => {
  assert.equal(spawnSync(process.execPath, [route, '--help'], { encoding: 'utf8' }).status, 0);
  assert.equal(spawnSync(process.execPath, [route], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [route, '--nope'], { encoding: 'utf8' }).status, 2);
});

test('a complete non-bug routes to plan', () => {
  const got = runRoute(featureIssue({}));
  assert.equal(got.status, 0);
  assert.equal(JSON.parse(got.stdout).route, 'plan');
});

test('a non-bug with recreate or gaps or an empty field routes to align', () => {
  assert.equal(JSON.parse(runRoute(featureIssue({ recreate: 'needs-context' })).stdout).route, 'align');
  assert.equal(JSON.parse(runRoute(featureIssue({ gaps: 'steps' })).stdout).route, 'align');
  assert.equal(JSON.parse(runRoute(featureIssue({ expected: '' })).stdout).route, 'align');
});

test('a complete non-bug without a kind line still routes to plan', () => {
  const noKind = featureIssue({}).replace('- kind: feature\n', '');
  assert.equal(JSON.parse(runRoute(noKind).stdout).route, 'plan');
});

test('a non-bug missing source recreate or gaps routes to align', () => {
  const noSource = featureIssue({}).replace(/## Source[\s\S]*?(?=## Expected)/, '');
  const noRecreate = featureIssue({}).replace(/## Recreate[\s\S]*?(?=## Gaps)/, '');
  const noGaps = featureIssue({}).replace(/## Gaps[\s\S]*$/, '');
  assert.equal(JSON.parse(runRoute(noSource).stdout).route, 'plan');
  assert.equal(JSON.parse(runRoute(noRecreate).stdout).route, 'align');
  assert.equal(JSON.parse(runRoute(noGaps).stdout).route, 'align');
});

test('a greenfield issue with the mock shape routes to plan', () => {
  const got = runRoute(featureIssue({ greenfield: 'yes' }), true);
  assert.equal(got.status, 0);
  assert.equal(JSON.parse(got.stdout).route, 'plan');
});

function featureIssue(fields) {
  return [
    '# Issue: export csv',
    '',
    '## Source',
    '',
    '- source: logs',
    '- source_id: abc',
    '- kind: feature',
    `- greenfield: ${fields.greenfield || 'no'}`,
    '',
    '## Expected behavior',
    '',
    fields.expected ?? 'csv downloads',
    '',
    '## Actual behavior',
    '',
    'no button',
    '',
    '## Desired behavior',
    '',
    'csv downloads',
    '',
    '## Steps to reproduce',
    '',
    '### Should happen',
    '',
    'csv downloads',
    '',
    '### Did happen',
    '',
    'no button',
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
  const file = join(dir, '2026-12-01-logs-export.md');
  writeFileSync(file, text);
  if (withMock) cpSync(shape, file.replace(/\.md$/, ''), { recursive: true });
  const got = spawnSync(process.execPath, [route, file], { encoding: 'utf8' });
  rmSync(dir, { recursive: true });
  return got;
}
