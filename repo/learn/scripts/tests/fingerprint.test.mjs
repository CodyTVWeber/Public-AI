import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentFingerprint } from '../../../../shared/fingerprint.mjs';

test('fingerprint: short human correction stays readable normalized content', () => {
  assert.equal(contentFingerprint('No, use the other branch.', 'correction'), 'use other branch');
});

test('fingerprint: same correction text shares one key', () => {
  const a = contentFingerprint('No, use the other branch.', 'correction');
  const b = contentFingerprint('No, use the other branch.', 'correction');
  assert.equal(a, b);
});

test('fingerprint: different long bodies do not share an opening-only key', () => {
  const left = contentFingerprint(
    '<system_notification source="github" pr="https://example.com/o/r/pull/1" action="merged">PR merged again</system_notification>',
    'frustration',
  );
  const right = contentFingerprint(
    '<system_notification source="github" pr="https://example.com/o/r/pull/2" action="merged">PR merged again</system_notification>',
    'frustration',
  );
  assert.notEqual(left, right);
  assert.notEqual(left, 'system notification source github pr https github com');
});
