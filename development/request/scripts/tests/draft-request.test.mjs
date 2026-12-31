import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'draft-request.mjs');

const ALIGNMENT = `# Alignment: Template gallery

## Task

Build a browsable template gallery with preview.

## Agreed

- Grid layout

## Open questions

- (non-blocking) Should search be fuzzy?

## Status

Aligned: yes
Confirmed by: product owner
Labels: feature, ui
`;

const SPEC = `# Spec: Template gallery

## Goal

Browse templates.

## Non-goals

- Authoring templates

## Acceptance criteria

- AC-1: the gallery lists every published template
- AC-2: a preview opens without leaving the gallery

## Design sources

| Source | Authority | Agreed deviations | Open questions |
| --- | --- | --- | --- |
| [frame](https://example.com/frame) | partial | none | empty state |

## Open questions

- (non-blocking) Should search be fuzzy?
- (non-blocking) Which sort order?
`;

function topic(alignment = ALIGNMENT, spec = SPEC) {
  const dir = mkdtempSync(join(tmpdir(), 'draft-'));
  mkdirSync(dir, { recursive: true });
  if (alignment !== null) writeFileSync(join(dir, 'alignment.md'), alignment);
  if (spec !== null) writeFileSync(join(dir, 'spec.md'), spec);
  return dir;
}

function run(args, env = {}) {
  return spawnSync('node', [tool, ...args], { encoding: 'utf8', env: { ...process.env, REQUEST_ATTRIBUTION: '', ...env } });
}

test('builds title, body, labels', () => {
  const dir = topic();
  const r = run([dir, '--agent', 'bot', '--user', 'someone']);
  rmSync(dir, { recursive: true });
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.title, 'Template gallery');
  assert.deepEqual(out.labels, ['feature', 'ui']);
  assert.match(out.body, /^🤖 _Posted by bot \(AI\) on behalf of @someone_\n/);
  assert.match(out.body, /## Summary\n\nBuild a browsable template gallery with preview\./);
  assert.match(out.body, /1\. the gallery lists every published template\n2\. a preview opens/);
  assert.match(out.body, /## Out of scope\n\n- Authoring templates/);
  assert.match(out.body, /- \[frame\]\(https:\/\/example.com\/frame\) \(partial\)/);
});

test('open questions deduped', () => {
  const dir = topic();
  const out = JSON.parse(run([dir]).stdout);
  rmSync(dir, { recursive: true });
  assert.equal(out.body.match(/Should search be fuzzy/g).length, 1);
  assert.match(out.body, /Which sort order/);
});

test('open questions drop already-answered parentheticals', () => {
  const answered =
    '- (non-blocking) which contract option to sign (Option X already approved by the client)\n';
  const dir = topic(
    ALIGNMENT.replace('- (non-blocking) Should search be fuzzy?\n', answered),
    SPEC.replace(
      '- (non-blocking) Should search be fuzzy?\n- (non-blocking) Which sort order?\n',
      answered + '- (non-blocking) Which sort order?\n',
    ),
  );
  const out = JSON.parse(run([dir]).stdout);
  rmSync(dir, { recursive: true });
  assert.doesNotMatch(out.body, /which contract option/);
  assert.match(out.body, /Which sort order/);
});

test('summary capped at 5 lines', () => {
  const task = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].join('\n');
  const dir = topic(ALIGNMENT.replace('Build a browsable template gallery with preview.', task));
  const out = JSON.parse(run([dir]).stdout);
  rmSync(dir, { recursive: true });
  assert.match(out.body, /\na\nb\nc\nd\ne\n/);
  assert.doesNotMatch(out.body, /\nf\n/);
});

test('attribution flag and env', () => {
  const dir = topic();
  assert.match(JSON.parse(run([dir, '--attribution', 'custom line']).stdout).body, /^custom line\n/);
  assert.match(JSON.parse(run([dir], { REQUEST_ATTRIBUTION: 'from env' }).stdout).body, /^from env\n/);
  rmSync(dir, { recursive: true });
});

test('markdown mode prints body only', () => {
  const dir = topic();
  const r = run([dir, '--markdown', '--attribution', 'x']);
  rmSync(dir, { recursive: true });
  assert.match(r.stdout, /^x\n\n## Summary/);
});

test('drafts before align is yes', () => {
  const dir = topic(ALIGNMENT.replace('Aligned: yes', 'Aligned: no'));
  const r = run([dir]);
  rmSync(dir, { recursive: true });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Testing Strategy/);
});

test('exit 3 when a blocking question is open', () => {
  const dir = topic(ALIGNMENT, SPEC.replace('(non-blocking) Which', '(blocking) Which'));
  const r = run([dir]);
  rmSync(dir, { recursive: true });
  assert.equal(r.status, 3);
  assert.match(r.stderr, /blocking/);
});

test('exit 3 when a file is missing', () => {
  const dir = topic(ALIGNMENT, null);
  const r = run([dir]);
  rmSync(dir, { recursive: true });
  assert.equal(r.status, 3);
});

test('exit 1 without acceptance criteria', () => {
  const dir = topic(ALIGNMENT, SPEC.replace(/- AC-\d+:.*\n/g, ''));
  const r = run([dir]);
  rmSync(dir, { recursive: true });
  assert.equal(r.status, 1);
});

test('includes bug writeup when bug.md exists', () => {
  const dir = topic();
  writeFileSync(join(dir, 'bug.md'), '# Bug: save drops\n\n## Issue description\n\nSave drops the row.\n');
  const out = JSON.parse(run([dir, '--attribution', 'x']).stdout);
  rmSync(dir, { recursive: true });
  assert.match(out.body, /## Bug\n\n## Issue description\n\nSave drops the row\./);
});

test('usage exits', () => {
  assert.equal(run([]).status, 2);
  assert.equal(run(['--bogus']).status, 2);
  const h = run(['--help']);
  assert.equal(h.status, 0);
  assert.match(h.stdout, /Usage: draft-request.mjs/);
});

test('ui request keeps UI leaves and omits absent ones', () => {
  const dir = topic();
  const body = JSON.parse(run([dir, '--attribution', 'x']).stdout).body;
  rmSync(dir, { recursive: true });
  assert.match(body, /## UI\n\n- Screens\n  - Build a browsable template gallery with preview\./);
  assert.match(body, /- States\n  - empty, loading, error, success/);
  assert.match(body, /## Testing Strategy\n\n- Deployed \/ External-Facing\n  - UI\n    - Flows/);
  assert.match(body, /Visual \/ UI-grader/);
  assert.match(body, /Accessibility/);
  assert.match(body, /Responsive & dark mode/);
  assert.match(body, /Exploratory UX/);
  assert.doesNotMatch(body, /\n  - API\n/);
  assert.doesNotMatch(body, /Unit Testing/);
  assert.doesNotMatch(body, /None/);
});

function neutral(title, task) {
  return ALIGNMENT
    .replace('Template gallery', title)
    .replace('Build a browsable template gallery with preview.', task)
    .replace('- Grid layout\n', '')
    .replace('Labels: feature, ui', 'Labels: feature');
}

test('api request keeps contract and errors', () => {
  const spec = `# Spec: Item create

## Goal

Create an item through the API.

## Non-goals

- Delete

## Acceptance criteria

- AC-1: POST /items creates an item
- AC-2: a denied token returns 403
`;
  const dir = topic(neutral('Item create', 'Create an item through the API.'), spec);
  const body = JSON.parse(run([dir, '--attribution', 'x']).stdout).body;
  rmSync(dir, { recursive: true });
  assert.match(body, /- API\n    - Contract\n      - POST \/items creates an item; a denied token returns 403/);
  assert.match(body, /- Auth\n      - allowed and denied callers/);
  assert.match(body, /Error states/);
  assert.doesNotMatch(body, /## UI/);
  assert.doesNotMatch(body, /None/);
});

test('logic request keeps a general unit leaf', () => {
  const spec = `# Spec: Boundary check

## Goal

Validate the boundary of the score.

## Non-goals

- Store the score

## Acceptance criteria

- AC-1: a score past the boundary is rejected
`;
  const dir = topic(neutral('Boundary check', 'Validate the boundary of the score.'), spec);
  const body = JSON.parse(run([dir, '--attribution', 'x']).stdout).body;
  rmSync(dir, { recursive: true });
  assert.match(body, /Unit Testing\n  - Domain invariants and boundaries/);
  assert.match(body, /not a file or function/);
  assert.doesNotMatch(body, /## UI/);
  assert.doesNotMatch(body, /None/);
});

test('omits testing strategy when nothing applies', () => {
  const spec = `# Spec: Config key

## Goal

Rename the config key.

## Non-goals

- Rename the file

## Acceptance criteria

- AC-1: the key reads the new name
`;
  const dir = topic(neutral('Config key', 'Rename the config key.'), spec);
  const body = JSON.parse(run([dir, '--attribution', 'x']).stdout).body;
  rmSync(dir, { recursive: true });
  assert.doesNotMatch(body, /Testing Strategy/);
  assert.doesNotMatch(body, /## UI/);
  assert.doesNotMatch(body, /None/);
});

test('brief alone is enough', () => {
  const dir = topic(null, null);
  writeFileSync(join(dir, 'brief.md'), `# Brief: Echo\n\n## Task\n\nEcho a line.\n\n## Acceptance criteria\n\n- AC-1: the line comes back unchanged\n`);
  const out = JSON.parse(run([dir, '--attribution', 'x']).stdout);
  rmSync(dir, { recursive: true });
  assert.equal(out.title, 'Echo');
  assert.match(out.body, /1\. the line comes back unchanged/);
});
