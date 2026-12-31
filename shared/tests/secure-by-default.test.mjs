import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const RULE = join(ROOT, "shared", "secure-by-default.md");
const README = join(ROOT, "shared", "README.md");
const INDEX = join(ROOT, "shared", "pack-rules-index.md");

function ruleText() {
  return readFileSync(RULE, "utf8");
}

test("AC-1 opaque service callers keep platform JWT gate off", () => {
  const text = ruleText();
  assert.match(text, /opaque/);
  assert.match(text, /verify_jwt\s*=\s*false|JWT gate off/i);
  assert.match(text, /pg_cron|pg_net|edge-to-edge|service-to-service/i);
});

test("AC-2 schedule guidance requires secret on API key header", () => {
  const text = ruleText();
  assert.match(text, /secret key/i);
  assert.match(text, /API key header|apikey header/i);
  assert.match(text, /disable|gate off/i);
});

test("AC-3 rule stays free of vendor documentation hosts", () => {
  assert.doesNotMatch(ruleText(), /https?:\/\/[a-z0-9.-]+\.(com|io|app|dev|net)\//i);
});

test("AC-4 handler must validate secret before work", () => {
  const text = ruleText();
  assert.match(text, /handler/i);
  assert.match(text, /MUST|must/);
  assert.match(text, /validat/i);
  assert.match(text, /secret|service-role|service_role|auth:\s*'secret'/);
});

test("AC-5 user-only callers keep platform JWT gate on", () => {
  const text = ruleText();
  assert.match(text, /signed-in|user/i);
  assert.match(text, /verify_jwt\s*=\s*true|JWT gate on/i);
});

test("AC-6 indexes and copies in sync", () => {
  assert.match(readFileSync(README, "utf8"), /secure-by-default\.md/);
  assert.match(readFileSync(INDEX, "utf8"), /secure-by-default/);
  const check = spawnSync("bash", [join(ROOT, "repo", "setup-repo", "scripts", "check-copies.sh")], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.equal(check.status, 0, check.stdout + check.stderr);
});

test("AC-7 docs gates are runnable scripts", () => {
  for (const rel of [
    "shared/lint-docs.sh",
    "shared/check-links.sh",
    "repo/check-privacy.sh",
    "repo/run-all.sh",
  ]) {
    assert.ok(existsSync(join(ROOT, rel)), `missing ${rel}`);
  }
});
