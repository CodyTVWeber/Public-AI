import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RETRO_LABEL,
  RETRO_TITLE,
  trackedFingerprints,
  upsertRetroIssue,
} from '../lib/retro-issue.mjs';

function reportOf(fingerprints) {
  return {
    title: RETRO_TITLE,
    window: '7d',
    cadence: 'weekly',
    ship: 'issue-or-draft',
    destinations: {
      local: 'Install locally',
      public_ai: 'File on Public-AI',
    },
    findings: fingerprints.map((fingerprint) => ({
      fingerprint,
      count: 3,
      kinds: ['correction'],
      sources: ['cursor-cloud'],
      excerpts: [`No, fix ${fingerprint}`],
      proposal: `correction: ${fingerprint}`,
      safety: 'complex',
      reason: 'default-complex',
      destinations: {
        local: 'Install locally',
        public_ai: 'File on Public-AI',
      },
    })),
  };
}

function fakeApi(seed = []) {
  const issues = seed.map((row) => ({ ...row }));
  const comments = [];
  return {
    issues,
    comments,
    listOpen() {
      return issues.filter((row) => row.state === 'open');
    },
    create({ title, body, labels }) {
      const row = {
        number: issues.length + 1,
        title,
        body,
        labels,
        state: 'open',
      };
      issues.push(row);
      return row;
    },
    edit({ number, body }) {
      const row = issues.find((item) => item.number === number);
      row.body = body;
      return row;
    },
    comment({ number, body }) {
      const row = { number, body };
      comments.push(row);
      return row;
    },
  };
}

test('trackedFingerprints: reads Pattern headings and Tracked list', () => {
  const body = [
    '# Retro findings (rolling)',
    '',
    '## Pattern: use other branch',
    '',
    '## Tracked fingerprints',
    '- already known pattern',
    '- use other branch',
  ].join('\n');
  assert.deepEqual([...trackedFingerprints(body)].sort(), [
    'already known pattern',
    'use other branch',
  ]);
});

test('upsertRetroIssue: creates the rolling issue once', () => {
  const api = fakeApi();
  const result = upsertRetroIssue({ api, report: reportOf(['use other branch']) });
  assert.equal(result.action, 'create');
  assert.equal(api.issues.length, 1);
  assert.equal(api.issues[0].title, RETRO_TITLE);
  assert.deepEqual(api.issues[0].labels, [RETRO_LABEL]);
  assert.match(api.issues[0].body, /## Pattern: use other branch/);
  assert.match(api.comments[0].body, /use other branch/);
});

test('upsertRetroIssue: updates body and comments only new fingerprints', () => {
  const prior = [
    '# Retro findings (rolling)',
    '',
    '## Pattern: use other branch',
    '',
    '## Tracked fingerprints',
    '- use other branch',
  ].join('\n');
  const api = fakeApi([
    { number: 171, title: RETRO_TITLE, body: prior, labels: [RETRO_LABEL], state: 'open' },
  ]);
  const result = upsertRetroIssue({
    api,
    report: reportOf(['use other branch', 'prefer rebase merges']),
  });
  assert.equal(result.action, 'update');
  assert.equal(api.issues.length, 1);
  assert.match(api.issues[0].body, /prefer rebase merges/);
  assert.match(api.issues[0].body, /## Tracked fingerprints/);
  assert.match(api.issues[0].body, /- use other branch/);
  assert.match(api.issues[0].body, /- prefer rebase merges/);
  assert.equal(api.comments.length, 1);
  assert.match(api.comments[0].body, /prefer rebase merges/);
  assert.doesNotMatch(api.comments[0].body, /## Pattern: use other branch/);
  assert.deepEqual(result.newFingerprints, ['prefer rebase merges']);
});

test('upsertRetroIssue: finds open issue by stable title when label missing', () => {
  const api = fakeApi([
    {
      number: 88,
      title: RETRO_TITLE,
      body: '# Retro findings (rolling)\n\n## Tracked fingerprints\n',
      labels: [],
      state: 'open',
    },
  ]);
  const result = upsertRetroIssue({ api, report: reportOf(['fresh pattern']) });
  assert.equal(result.action, 'update');
  assert.equal(result.number, 88);
  assert.equal(api.issues.length, 1);
});
