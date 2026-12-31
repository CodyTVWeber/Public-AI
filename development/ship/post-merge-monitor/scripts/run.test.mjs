import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { runPostMergeMonitor } from './run.mjs';
import { queuePath, readQueue } from '../../../intake/signal.mjs';

const tool = join(dirname(fileURLToPath(import.meta.url)), 'run.mjs');

test('a passing run emits no signal and opens no revert', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pmm-run-'));
  try {
    const result = await runPostMergeMonitor({
      MONITOR_SHA: 'abc1234deadbeef',
      SKIP_DEPLOY: 'true',
      SKIP_SMOKE: 'true',
      SKIP_HEALTH: 'true',
      INTAKE_ROOT: root,
    });
    assert.equal(result.ok, true);
    assert.equal(readQueue(queuePath(root)).length, 0);
    assert.equal(result.revert?.opened, false);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a forced-fail dry-run exercises the revert path without remotes', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pmm-run-'));
  const requestPath = join(root, 'revert.json');
  try {
    const result = await runPostMergeMonitor({
      MONITOR_SHA: 'abc1234deadbeef',
      SKIP_DEPLOY: 'true',
      SKIP_HEALTH: 'true',
      PRODUCTION_APP_URL: 'https://example.test',
      SMOKE_ROUTES: '/',
      INTAKE_ROOT: root,
      GITHUB_TOKEN: 't',
      GITHUB_REPOSITORY: 'example/app',
      MONITOR_REVERT_DRY_RUN: 'true',
      REVERT_REQUEST_PATH: requestPath,
    }, {
      fetch: async (url) => {
        if (String(url).includes('example.test')) {
          return { ok: false, status: 500, text: async () => 'down', json: async () => [] };
        }
        if (String(url).includes('/pulls')) {
          return { ok: true, status: 200, json: async () => [{ number: 4 }] };
        }
        return { ok: true, status: 201, json: async () => ({}) };
      },
    });
    assert.equal(result.ok, false);
    assert.equal(result.revert.opened, true);
    assert.equal(readQueue(queuePath(root)).length, 1);
    const payload = JSON.parse(readFileSync(requestPath, 'utf8'));
    assert.equal(payload.sha, 'abc1234deadbeef');
    assert.match(payload.title, /Revert merge/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a failed run with an injected createRevertPr opens a revert', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pmm-run-'));
  try {
    const result = await runPostMergeMonitor({
      MONITOR_SHA: 'abc1234deadbeef',
      SKIP_DEPLOY: 'true',
      SKIP_HEALTH: 'true',
      PRODUCTION_APP_URL: 'https://example.test',
      SMOKE_ROUTES: '/',
      INTAKE_ROOT: root,
      GITHUB_TOKEN: 't',
      GITHUB_REPOSITORY: 'example/app',
    }, {
      createRevertPr: async () => ({ url: 'https://example.test/pr/9', number: 9 }),
      fetch: async (url) => {
        if (String(url).includes('example.test') && !String(url).includes('/pr/')) {
          return { ok: false, status: 500, text: async () => 'down', json: async () => [] };
        }
        if (String(url).includes('/pulls')) {
          return { ok: true, status: 200, json: async () => [{ number: 4 }] };
        }
        return { ok: true, status: 201, json: async () => ({}) };
      },
    });
    assert.equal(result.ok, false);
    assert.equal(result.revert.opened, true);
    assert.equal(result.revert.url, 'https://example.test/pr/9');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a missing sha throws', async () => {
  await assert.rejects(() => runPostMergeMonitor({}), /MONITOR_SHA or GITHUB_SHA/);
});

test('GITHUB_SHA, a step summary, and a PR comment run on failure', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pmm-run-'));
  try {
    const summary = join(root, 'summary.md');
    const comments = [];
    const result = await runPostMergeMonitor({
      GITHUB_SHA: 'abc1234deadbeef',
      SKIP_DEPLOY: 'true',
      SKIP_HEALTH: 'true',
      PRODUCTION_APP_URL: 'https://example.test',
      SMOKE_ROUTES: '/',
      INTAKE_ROOT: root,
      GITHUB_STEP_SUMMARY: summary,
      GITHUB_TOKEN: 't',
      GITHUB_REPOSITORY: 'example/app',
      MONITOR_REVERT_DRY_RUN: 'true',
      REVERT_REQUEST_PATH: join(root, 'revert.json'),
    }, {
      now: () => 1,
      fetch: async (url, init) => {
        if (String(url).includes('example.test')) {
          return { ok: false, status: 500, text: async () => 'down', json: async () => [] };
        }
        if (String(url).includes('/pulls')) {
          return { ok: true, status: 200, json: async () => [{ number: 4 }] };
        }
        comments.push(init.body);
        return { ok: true, status: 201, json: async () => ({}) };
      },
    });
    assert.equal(result.ok, false);
    assert.match(readFileSync(summary, 'utf8'), /Post-merge monitor/);
    assert.equal(comments.length, 1);
    assert.match(comments[0], /signals.jsonl/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a failed deploy skips later stages and still emits', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pmm-run-'));
  try {
    const result = await runPostMergeMonitor({
      MONITOR_SHA: 'abc1234deadbeef',
      DEPLOY_CHECK_COMMAND: 'exit 1',
      INTAKE_ROOT: root,
    });
    assert.equal(result.ok, false);
    assert.equal(readQueue(queuePath(root)).length, 1);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('the CLI exits 0 on a skipped passing run', () => {
  const root = mkdtempSync(join(tmpdir(), 'pmm-cli-'));
  try {
    const got = spawnSync(process.execPath, [tool], {
      encoding: 'utf8',
      env: {
        ...process.env,
        MONITOR_SHA: 'abc1234deadbeef',
        SKIP_DEPLOY: 'true',
        SKIP_SMOKE: 'true',
        SKIP_HEALTH: 'true',
        INTAKE_ROOT: root,
      },
    });
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout).ok, true);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('the CLI exits 1 when sha is missing', () => {
  const env = { ...process.env };
  delete env.MONITOR_SHA;
  delete env.GITHUB_SHA;
  const got = spawnSync(process.execPath, [tool], { encoding: 'utf8', env });
  assert.equal(got.status, 1);
  assert.match(got.stderr, /MONITOR_SHA or GITHUB_SHA/);
});
