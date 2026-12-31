import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { appendEscalation } from '../adapters/escalate.mjs';

describe('escalate adapter', () => {
  it('appends the escalation locally and returns an empty object', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'factory-escalate-')), 'escalations.jsonl');
    const row = { fingerprint: 'fp', title: 'Recurring error', attempts: 2 };
    assert.deepEqual(appendEscalation(row, path), {});
    assert.equal(readFileSync(path, 'utf8').trim(), JSON.stringify(row));
  });
});
