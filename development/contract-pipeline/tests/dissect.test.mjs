import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT, SYNTHETIC_RFP, dissected, readJson, run, tempDir } from "./support.mjs";

const SCRIPTS = ["dissect", "clarify", "plan", "implement", "verify", "generate"];

test("counts by section and stable ids", () => {
  const { doc } = dissected();
  assert.equal(doc.counts.total, 15);
  assert.deepEqual([doc.counts.hard, doc.counts.soft], [14, 1]);
  assert.deepEqual(doc.counts.by_section, { S00: 1, S01: 1, S02: 8, S03: 5 });
  assert.deepEqual(doc.counts.by_subsection, { "S02.1": 3, "S02.2": 2 });
  const ids = doc.requirements.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes("RFP-S02.1-003"));
  assert.ok(doc.requirements.every((r) => r.hash));
});

test("same input gives identical output", () => {
  const other = tempDir();
  run("dissect", SYNTHETIC_RFP, "--out", other);
  assert.deepEqual(readJson(join(other, "requirements.json")), dissected().doc);
});

test("wrapped lines, glued headings and table rows", () => {
  const texts = dissected().doc.requirements.map((r) => r.text);
  assert.ok(texts.includes("The vendor shall document third-party services."));
  assert.ok(!texts.some((t) => t.startsWith("Extra Notes")));
  assert.ok(texts.some((t) => t.startsWith("Done Built")));
});

test("every script prints help and exits 0", () => {
  for (const script of SCRIPTS) {
    const { code, stdout } = run(script, "--help");
    assert.equal(code, 0, script);
    assert.match(stdout, new RegExp(`^usage: ${script}\\.mjs`), script);
  }
});

test("usage and input errors use documented exit codes", () => {
  assert.equal(run("dissect", SYNTHETIC_RFP).code, 2);
  assert.equal(run("dissect", "missing.txt", "--out", tempDir()).code, 3);
  assert.equal(run("verify", "--bogus").code, 2);
});

test("repo has no Python and no npm manifests", () => {
  const files = readdirSync(ROOT, { recursive: true }).filter((f) => !f.startsWith(".git"));
  assert.deepEqual(files.filter((f) => /\.py$|__pycache__|package(-lock)?\.json$/.test(f)), []);
});
