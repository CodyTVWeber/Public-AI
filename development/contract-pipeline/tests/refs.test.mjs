import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { run, tempDir } from "./support.mjs";

const CLEAN = `# Agreement

## §1 {1.} Purpose

See Section 2 and chunks K1 and K2. Deliverables E1 through E2 are listed below.

## §2 {2.} Scope

- E1: First deliverable.
- E2: Second deliverable.

\`\`\`
K1   Alpha
K2   Beta
\`\`\`

K1 and K2 cover E1 and E2 under Section 1.
`;

function docs(files) {
  const dir = tempDir();
  mkdirSync(join(dir, "docs"));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, "docs", name), text);
  return join(dir, "docs");
}

test("clean doc set is silent and exits 0", () => {
  const r = run("verify", "--refs", docs({ "a.md": CLEAN }));
  assert.equal(r.code, 0, r.stderr);
  assert.equal(r.stdout, "");
});

test("used but never defined is DANGLING", () => {
  const r = run("verify", "--refs", docs({ "a.md": CLEAN + "\nAlso see K9 and Section 7.\n" }));
  assert.equal(r.code, 1);
  const rows = r.stdout.trim().split("\n");
  assert.ok(rows.includes("K9 | a.md §2 | - | DANGLING"), r.stdout);
  assert.ok(rows.some((l) => l.startsWith("A §7 | ") && l.endsWith("| - | DANGLING")), r.stdout);
  assert.ok(rows.every((l) => l.endsWith("| DANGLING")));
});

test("defined but never used is DANGLING", () => {
  const r = run("verify", "--refs", docs({ "a.md": CLEAN + "\n- E3: Third deliverable.\n" }));
  assert.equal(r.code, 1);
  assert.equal(r.stdout.trim(), "E3 | - | a.md §2 | DANGLING");
});

test("--all prints OK and DANGLING rows in the four-column format", () => {
  const r = run("verify", "--refs", docs({ "a.md": CLEAN + "\nAlso see K9.\n" }), "--all");
  assert.equal(r.code, 1);
  const rows = r.stdout.trim().split("\n");
  assert.ok(rows.length > 3);
  for (const line of rows) assert.match(line, /^.+ \| .+ \| .+ \| (OK|DANGLING)$/);
  assert.ok(rows.includes("K1 | a.md §1; a.md §2 | a.md §2 | OK"), r.stdout);
  assert.ok(rows.includes("K9 | a.md §2 | - | DANGLING"), r.stdout);
});

test("ranges, wrapped section references and file names are handled", () => {
  const text = CLEAN + "\nUnder Section\n2 the file notes.zip and SHA-256 abc stay ignored.\n";
  const r = run("verify", "--refs", docs({ "a.md": text }), "--all", "--summary");
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.ok(!/notes|SHA/.test(r.stdout), r.stdout);
  assert.match(r.stderr, /dangling=0/);
});

test("missing path exits 3 and missing argument exits 2", () => {
  assert.equal(run("verify", "--refs", "/nonexistent-docs-dir").code, 3);
  assert.equal(run("verify", "--refs").code, 2);
});

test("markdown table row label is a definition", () => {
  const table = "# Tasks\n\n| ID | Task |\n|---|---|\n| K7 | Gather notes |\n| **K8** | Draft list |\n\nK7 and K8 feed the review.\n";
  const r = run("verify", "--refs", "--all", docs({ "t.md": table }));
  assert.equal(r.code, 0, r.stdout);
  assert.match(r.stdout, /^K7 \| t\.md Tasks \| t\.md Tasks \| OK$/m);
  assert.match(r.stdout, /^K8 \| t\.md Tasks \| t\.md Tasks \| OK$/m);
});
