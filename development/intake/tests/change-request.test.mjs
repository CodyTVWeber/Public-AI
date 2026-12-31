import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  YES,
  NO,
  UNKNOWN,
  isChangeRequest,
  emitChangeRequest,
} from '../change-request.mjs';
import { queuePath, readQueue } from '../signal.mjs';

describe('isChangeRequest', () => {
  test('empty text is no', () => {
    assert.equal(isChangeRequest('').verdict, NO);
    assert.equal(isChangeRequest('   ').verdict, NO);
    assert.equal(isChangeRequest(null).verdict, NO);
  });

  test('skill or AI-setup ask is yes', () => {
    assert.equal(isChangeRequest('this skill should print a coverage panel').verdict, YES);
    assert.equal(isChangeRequest('Update AGENTS.md to require privacy patterns').verdict, YES);
    assert.equal(isChangeRequest('add a hook that blocks force-push').verdict, YES);
    assert.equal(isChangeRequest('fix the intake pipeline so signals keep occurred_at').verdict, YES);
  });

  test('repo path or script ask is yes', () => {
    assert.equal(isChangeRequest('change shared/clean-code.md nesting rule').verdict, YES);
    assert.equal(isChangeRequest('the morning-brief script should hide recurring todos').verdict, YES);
    assert.equal(isChangeRequest('rename development/intake/signal.mjs helpers').verdict, YES);
  });

  test('personal item without code markers is no', () => {
    assert.equal(isChangeRequest('reply to the vendor about the lunch invite').verdict, NO);
    assert.equal(isChangeRequest('book the dentist next week').verdict, NO);
    assert.equal(isChangeRequest('pay the invoice from the supplier').verdict, NO);
    assert.equal(isChangeRequest('add milk to the grocery list').verdict, NO);
  });

  test('ambiguous text is unknown for AI fallback', () => {
    assert.equal(isChangeRequest('the coverage panel feels incomplete').verdict, UNKNOWN);
    assert.equal(isChangeRequest('something about the brief looks off').verdict, UNKNOWN);
  });
});

describe('emitChangeRequest', () => {
  test('appends only a deterministic yes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'change-req-'));
    const queue = queuePath(dir);
    const yes = emitChangeRequest({
      path: queue,
      fields: fields({
        title: 'this skill should list open cards by due date',
        source_id: 'email-1',
      }),
    });
    const no = emitChangeRequest({
      path: queue,
      fields: fields({
        title: 'reply to the vendor about the lunch invite',
        source_id: 'email-2',
      }),
    });
    const unknown = emitChangeRequest({
      path: queue,
      fields: fields({
        title: 'the coverage panel feels incomplete',
        source_id: 'email-3',
      }),
    });
    assert.equal(yes.emitted, true);
    assert.equal(yes.decision.verdict, YES);
    assert.equal(no.emitted, false);
    assert.equal(no.decision.verdict, NO);
    assert.equal(unknown.emitted, false);
    assert.equal(unknown.needs_ai, true);
    assert.equal(readQueue(queue).length, 1);
    rmSync(dir, { recursive: true, force: true });
  });

  test('AI yes appends with tier ai and why_no_script', () => {
    const dir = mkdtempSync(join(tmpdir(), 'change-req-ai-'));
    const queue = queuePath(dir);
    const got = emitChangeRequest({
      path: queue,
      fields: fields({
        title: 'the coverage panel feels incomplete',
        source_id: 'note-1',
      }),
      options: { ai: true, why_no_script: 'no deterministic change-request rule' },
    });
    assert.equal(got.emitted, true);
    assert.equal(got.row.tier, 'ai');
    assert.equal(got.row.payload.why_no_script, 'no deterministic change-request rule');
    rmSync(dir, { recursive: true, force: true });
  });
});

function fields(over) {
  return {
    source: 'email',
    kind: 'feature',
    title: over.title,
    summary: over.title,
    refs: [],
    created: '2026-03-01T00:00:00Z',
    updated: '2026-03-01T00:00:00Z',
    payload: { source_id: over.source_id },
    tier: 'parse',
  };
}
