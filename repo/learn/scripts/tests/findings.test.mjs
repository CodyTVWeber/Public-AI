import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, reportMarkdown, DESTINATIONS } from '../lib/findings.mjs';
import { fromHit } from '../lib/opportunity.mjs';

function row(sourceId) {
  const hit = { turn: 1, role: 'user', kind: 'correction', excerpt: 'No, use the other branch.' };
  return fromHit(hit, {
    source: 'chat-transcript',
    source_id: sourceId,
    occurred_at: '2026-01-15T10:00:00.000Z',
    raw_ref: `/tmp/fake/${sourceId}.jsonl`,
  });
}

function lookbackOf(ids, files) {
  const opportunities = ids.map(row);
  const cluster = {
    fingerprint: opportunities[0].fingerprint,
    count: opportunities.length,
    kinds: ['correction'],
    sources: ['chat-transcript'],
    ids: opportunities.map((item) => item.id),
    proposal: {
      target: 'public-ai-files',
      hint: 'correction: use other branch',
      files,
    },
  };
  return { opportunities, clusters: [cluster], access: [] };
}

const range = {
  start: '2026-01-13T00:00:00.000Z',
  end: '2026-01-20T00:00:00.000Z',
  spec: '7d',
};

test('report title uses the rolling retro title', () => {
  const report = buildReport(lookbackOf(['a', 'b', 'c']), { cadence: 'weekly', range });
  assert.equal(report.title, 'Retro findings (rolling)');
  assert.equal(report.window_label, '2026-01-13 to 2026-01-20');
  assert.equal(report.cadence, 'weekly');
  assert.equal(report.findings[0].safety, 'complex');
  assert.equal(report.ship, 'issue-or-draft');
});

test('wording one rule ships safe-pr', () => {
  const report = buildReport(lookbackOf(['a', 'b', 'c'], ['AGENTS.md']), { cadence: 'daily', range });
  assert.equal(report.findings[0].safety, 'safe');
  assert.equal(report.ship, 'safe-pr');
});

test('markdown lists both destinations', () => {
  const report = buildReport(lookbackOf(['a', 'b', 'c']), { cadence: 'daily', range });
  const md = reportMarkdown(report);
  assert.match(md, /Local: /);
  assert.match(md, /Public-AI: /);
  assert.equal(md.includes(DESTINATIONS.local), true);
  assert.equal(md.includes(DESTINATIONS.public_ai), true);
});
