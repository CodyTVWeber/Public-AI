import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isMonitorRevertBlocked } from './revertDecision.mjs';

test('a leftover monitor-revert label still blocks auto-merge', () => {
  const blocked = isMonitorRevertBlocked({ labels: ['monitor-revert'] });
  assert.equal(blocked?.eligible, false);
  assert.match(blocked.reason, /monitor-revert/);
  assert.equal(isMonitorRevertBlocked({ labels: ['other'] }), null);
  assert.equal(isMonitorRevertBlocked(null), null);
  assert.equal(isMonitorRevertBlocked({}), null);
});
