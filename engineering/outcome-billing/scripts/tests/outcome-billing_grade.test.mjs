import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runScript } from "./outcome-billing_support.mjs";

const SCRIPT = "outcome-billing_grade.mjs";
const HERE = dirname(fileURLToPath(import.meta.url));

test("covered, partial, and absent sum the rubric", () => {
  const result = runScript(SCRIPT, {
    domains: [
      { id: "index", gap: "covered" },
      { id: "search", gap: "partial" },
      { id: "export", gap: "absent" },
    ],
  });
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout);
  assert.deepEqual(out.domains.map((row) => row.score), [0, 1, 2]);
  assert.equal(out.score_total, 3);
});

test("all covered scores zero", () => {
  const result = runScript(SCRIPT, { domains: [{ id: "index", gap: "covered" }] });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).score_total, 0);
});

test("unknown gap exits reject", () => {
  const result = runScript(SCRIPT, { domains: [{ id: "index", gap: "full" }] });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unknown gap/);
});

test("empty domain list exits reject", () => {
  const result = runScript(SCRIPT, { domains: [] });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /non-empty/);
});

test("duplicate id exits reject", () => {
  const result = runScript(SCRIPT, {
    domains: [
      { id: "index", gap: "covered" },
      { id: "index", gap: "absent" },
    ],
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /duplicate domain id/);
});

test("missing file exits usage", () => {
  const result = spawnSync(process.execPath, [join(HERE, "..", SCRIPT), "--file", join(HERE, "missing.json")], {
    encoding: "utf8",
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Cannot read/);
});
