import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isMonitorRevertBlocked, shouldOpenRevertPr } from './revertDecision.mjs';

test('shouldOpenRevertPr opens only on a failed monitor with a sha', () => {
  assert.equal(shouldOpenRevertPr({ monitorFailed: false, sha: 'abc' }).open, false);
  assert.equal(shouldOpenRevertPr({ monitorFailed: true }).open, false);
  assert.equal(shouldOpenRevertPr({ monitorFailed: true, sha: 'abc', alreadyOpen: true }).open, false);
  const open = shouldOpenRevertPr({ monitorFailed: true, sha: 'abc' });
  assert.equal(open.open, true);
  assert.match(open.reason, /monitor failed/);
});

test('a leftover monitor-revert label still blocks auto-merge', () => {
  const blocked = isMonitorRevertBlocked({ labels: ['monitor-revert'] });
  assert.equal(blocked?.eligible, false);
  assert.match(blocked.reason, /monitor-revert/);
  assert.equal(isMonitorRevertBlocked({ labels: ['other'] }), null);
  assert.equal(isMonitorRevertBlocked(null), null);
  assert.equal(isMonitorRevertBlocked({}), null);
});
