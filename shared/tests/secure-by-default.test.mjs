import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const RULE = join(ROOT, "shared", "secure-by-default.md");
const MIRROR = join(ROOT, "repo", "setup-repo", "assets", "rules", "secure-by-default.md");
const README = join(ROOT, "shared", "README.md");
const INDEX = join(ROOT, "shared", "pack-rules-index.md");
const QUOTE =
  "The function receives the secret key on the apikey header. To accept it, disable verify_jwt and use auth: 'secret'.";
const CANONICAL = "https://supabase.com/docs/guides/functions/schedule-functions";

function ruleText() {
  return readFileSync(RULE, "utf8");
}

test("AC-1 opaque sb_secret service callers keep verify_jwt = false", () => {
  const text = ruleText();
  assert.match(text, /sb_secret/);
  assert.match(text, /verify_jwt\s*=\s*false/);
  assert.match(text, /pg_cron|pg_net|edge-to-edge|service-to-service/i);
});

test("AC-2 exact Supabase quote present", () => {
  assert.ok(ruleText().includes(QUOTE), "missing exact schedule-functions quote");
});

test("AC-3 canonical schedule-functions URL present", () => {
  assert.ok(ruleText().includes(CANONICAL), "missing canonical URL");
});

test("AC-4 handler must validate secret before work", () => {
  const text = ruleText();
  assert.match(text, /handler/i);
  assert.match(text, /MUST|must/);
  assert.match(text, /validat/i);
  assert.match(text, /secret|service-role|service_role|auth:\s*'secret'/);
});

test("AC-5 user-only callers keep verify_jwt = true", () => {
  const text = ruleText();
  assert.match(text, /signed-in|user/i);
  assert.match(text, /verify_jwt\s*=\s*true/);
});

test("AC-6 mirror and indexes in sync", () => {
  assert.ok(existsSync(MIRROR), "missing setup-repo mirror");
  assert.equal(readFileSync(RULE, "utf8"), readFileSync(MIRROR, "utf8"));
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

test("AC-8 plan forbids merge to main", () => {
  const plan = readFileSync(
    join(ROOT, "docs", "plans", "2026", "12", "2026-12-17_secure-by-default-edge-auth.md"),
    "utf8",
  );
  assert.match(plan, /[Dd]o not merge/);
  assert.match(plan, /Out of scope[\s\S]*[Mm]erge/);
});
