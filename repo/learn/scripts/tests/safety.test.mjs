import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifySafety, shipMode } from '../lib/safety.mjs';

function cluster(extra) {
  return {
    kinds: ['preference'],
    proposal: { hint: 'always fetch first', files: ['shared/frustration-fix-agent.md'] },
    ...extra,
  };
}

test('wording one rule is safe', () => {
  const got = classifySafety(cluster());
  assert.equal(got.safety, 'safe');
  assert.equal(got.reason, 'wording-one-rule');
});

test('missing files defaults to complex', () => {
  const got = classifySafety(cluster({ proposal: { hint: 'always fetch first' } }));
  assert.equal(got.safety, 'complex');
  assert.equal(got.reason, 'default-complex');
});

test('skill hint is complex', () => {
  const got = classifySafety(cluster({ proposal: { hint: 'edit the harvest skill', files: ['AGENTS.md'] } }));
  assert.equal(got.reason, 'skill-or-script');
});

test('hook kind is complex', () => {
  const got = classifySafety(cluster({ kinds: ['hook'] }));
  assert.equal(got.reason, 'hook-or-error');
});

test('ship is issue-or-draft unless every finding is safe', () => {
  assert.equal(shipMode([{ safety: 'complex' }]), 'issue-or-draft');
  assert.equal(shipMode([{ safety: 'safe' }, { safety: 'complex' }]), 'issue-or-draft');
  assert.equal(shipMode([{ safety: 'safe' }]), 'safe-pr');
  assert.equal(shipMode([]), 'issue-or-draft');
});
