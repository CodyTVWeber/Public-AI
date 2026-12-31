import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'emit-cards.mjs');

function bet(over = {}) {
  return `# Bet: faster checkout

## Outcome

Metric: checkout completion rate
Target: up from 60% to 70%
By: end of quarter

## Opportunities

| Id | Opportunity | Parent | Evidence | Target |
|---|---|---|---|---|
| O-1 | I lose my cart when I switch devices | none | interview 3 | yes |

## Solutions

| Id | Solution | Opportunity |
|---|---|---|
| S-1 | Saved carts | O-1 |
| S-2 | Email the cart | O-1 |
| S-3 | Guest cart link | O-1 |

## Assumption tests

| Id | Solution | Assumption | Kind | Test | Pass when | Result |
|---|---|---|---|---|---|---|
| A-1 | S-1 | People sign in on both devices | desirability | survey 20 users | 12 or more say yes | pass |

## Bet

Bet: S-1 saved carts
Why: A-1 passed
Kill if: fewer than 5% of carts restore in two weeks

## Draft cards

- Save cart on sign-in: persist the cart per account
- Guest restore link: open cart without an account

## Status

Mode: full
Confirmed by: ${over.confirmed ?? 'the product owner'}
`;
}

function run(args, input) {
  return spawnSync(process.execPath, [tool, ...args], {
    encoding: 'utf8',
    input,
  });
}

describe('emit-cards', () => {
  test('admits one signal per draft card', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-cards-'));
    const file = join(root, 'bet.md');
    try {
      writeFileSync(file, bet());
      const out = run([file, '--root', root]);
      assert.equal(out.status, 0, out.stderr);
      const rows = out.stdout.trim().split('\n').map((line) => JSON.parse(line));
      assert.equal(rows.length, 2);
      assert.equal(rows[0].source, 'discover');
      assert.equal(rows[0].kind, 'feature');
      assert.equal(rows[0].title, 'Save cart on sign-in');
      assert.equal(rows[0].summary, 'persist the cart per account');
      assert.equal(rows[0].tier, 'parse');
      assert.equal(rows[1].title, 'Guest restore link');
      const queue = readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim().split('\n');
      assert.equal(queue.length, 2);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('rejects an unconfirmed bet', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-cards-'));
    const file = join(root, 'bet.md');
    try {
      writeFileSync(file, bet({ confirmed: 'none' }));
      const out = run([file, '--root', root]);
      assert.equal(out.status, 1);
      assert.match(out.stderr, /Confirmed by/);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('rejects a bet with no draft cards', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-cards-'));
    const file = join(root, 'bet.md');
    try {
      writeFileSync(file, bet().replace(/## Draft cards\n\n[\s\S]*?\n## Status/, '## Draft cards\n\n## Status'));
      const out = run([file, '--root', root]);
      assert.equal(out.status, 1);
      assert.match(out.stderr, /no Draft cards/);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('usage when file is missing or args are bad', () => {
    assert.equal(run([]).status, 2);
    assert.equal(run(['--help']).status, 0);
    assert.equal(run([join(tmpdir(), 'missing-bet.md')]).status, 2);
  });

  test('title-only bullet uses the title as summary', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-cards-'));
    const file = join(root, 'bet.md');
    try {
      writeFileSync(
        file,
        bet().replace(
          '- Save cart on sign-in: persist the cart per account\n- Guest restore link: open cart without an account',
          '- One card only',
        ),
      );
      const out = run([file, '--root', root]);
      assert.equal(out.status, 0, out.stderr);
      const row = JSON.parse(out.stdout.trim());
      assert.equal(row.title, 'One card only');
      assert.equal(row.summary, 'One card only');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('skips non-bullets and empty titles; honors --queue', () => {
    const root = mkdtempSync(join(tmpdir(), 'emit-cards-'));
    const file = join(root, 'bet.md');
    const queue = join(root, 'custom.jsonl');
    try {
      writeFileSync(
        file,
        bet().replace(
          '- Save cart on sign-in: persist the cart per account\n- Guest restore link: open cart without an account',
          'note line\n- : missing title\n- Keep me: detail\n- Trailing:',
        ),
      );
      const out = run([file, '--queue', queue]);
      assert.equal(out.status, 0, out.stderr);
      const rows = out.stdout.trim().split('\n').map((line) => JSON.parse(line));
      assert.equal(rows.length, 2);
      assert.equal(rows[0].title, 'Keep me');
      assert.equal(rows[1].title, 'Trailing');
      assert.equal(rows[1].summary, 'Trailing');
      assert.equal(readFileSync(queue, 'utf8').trim().split('\n').length, 2);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('bad flags and bare --root are usage errors', () => {
    assert.equal(run(['--bogus']).status, 2);
    assert.equal(run(['--root']).status, 2);
  });
});
