import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildClusters } from '../lib/aggregate-lib.mjs';
import { fromHit } from '../lib/opportunity.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const aggregate = join(here, '..', 'aggregate.mjs');

function row(sourceId) {
  const hit = { turn: 1, role: 'user', kind: 'correction', excerpt: 'No, use the other branch.' };
  return fromHit(hit, {
    source: 'chat-transcript',
    source_id: sourceId,
    occurred_at: '',
    raw_ref: `/tmp/fake/${sourceId}.jsonl`,
  });
}

test('min three emits public-ai-files proposal', () => {
  const rows = ['proposal-one', 'proposal-two', 'proposal-three'].map(row);
  const { clusters } = buildClusters(rows, 3);
  const match = clusters.find((cluster) => cluster.count === 3);
  assert.equal(match?.proposal?.target, 'public-ai-files');
  assert.match(match?.proposal?.hint ?? '', /correction/);
});

test('min three with two rows keeps proposal null', () => {
  const { clusters } = buildClusters(['pair-one', 'pair-two'].map(row), 3);
  const match = clusters.find((cluster) => cluster.fingerprint === row('pair-one').fingerprint);
  assert.equal(match?.proposal, null);
});

test('aggregate cli reads opportunity jsonl on stdin', () => {
  const lines = ['proposal-one', 'proposal-two', 'proposal-three'].map(row).map((r) => JSON.stringify(r));
  const result = spawnSync('node', [aggregate, '--min', '3'], {
    input: `${lines.join('\n')}\n`,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0);
  const out = JSON.parse(result.stdout);
  assert.ok(out.clusters.some((cluster) => cluster.proposal?.target === 'public-ai-files'));
});