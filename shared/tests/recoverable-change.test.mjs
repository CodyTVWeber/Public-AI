import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function read(rel) {
  return readFileSync(join(ROOT, rel), "utf8");
}

test("AC-1 recoverable-change names the four-step sequence", () => {
  const text = read("shared/recoverable-change.md");
  assert.match(text, /Isolated local bubble/);
  assert.match(text, /Evidence/);
  assert.match(text, /Backup/);
  assert.match(text, /Monitor/);
  assert.match(text, /realistic data/);
  assert.match(text, /need not be kept/);
  assert.match(text, /fix-forward/);
  assert.match(text, /hosted-database-changes/);
  assert.match(text, /disposable preview/);
  assert.match(text, /promote that same commit to PROD/);
});

test("AC-1b hosted-database-changes owns pipeline-only apply", () => {
  const text = read("shared/hosted-database-changes.md");
  assert.match(text, /CI\/CD is the only applier/);
  assert.match(text, /No manual apply/);
  assert.match(text, /Owner approval once before merge/);
  assert.match(text, /No emergency-credential/);
  assert.match(text, /Never auto-fixes|never auto-fix/i);
  assert.match(text, /Open/);
  assert.match(text, /check-migration-repair\.sh/);
  assert.match(text, /Repair-Approved-By/);
});

test("AC-2 risk-tiers names function and migration risk", () => {
  const text = read("repo/ai-risk/rules/risk-tiers.md");
  assert.match(text, /function/i);
  assert.match(text, /migration/i);
  assert.match(text, /data loss/);
  assert.match(text, /recoverable-change/);
});

test("AC-3 shipping and merge-policy keep deploy model and human review", () => {
  const shipping = read("repo/ai-risk/rules/shipping.md");
  const policy = read("repo/ai-risk/rules/merge-policy.md");
  assert.match(shipping, /recoverable-change/);
  assert.match(shipping, /hosted-database-changes/);
  assert.match(shipping, /preview/);
  assert.doesNotMatch(shipping, /Whoever may apply/);
  assert.match(policy, /human reviewer/);
  assert.match(policy, /Extremely risky/);
  assert.match(policy, /hosted-database-changes/);
  assert.doesNotMatch(policy, /Credential holder decides/);
});

test("AC-4 verify skills require the local bubble and evidence", () => {
  const verify = read("development/build/verify-change/verify-change.md");
  const database = read("development/build/verify-change/references/database.md");
  const recoverable = read("shared/recoverable-change.md");
  assert.match(verify, /recoverable-change/);
  assert.doesNotMatch(verify, /isolated local bubble|Isolated local bubble/);
  assert.match(recoverable, /Isolated local bubble/);
  assert.match(database, /realistic data/);
  assert.match(database, /logs/);
});

test("AC-5 monitor stays read-only except an isolated fake path", () => {
  const monitor = read("development/ship/monitor/monitor.md");
  assert.match(monitor, /recoverable-change/);
  assert.match(monitor, /fake or test account/);
  assert.match(monitor, /isolated from real data/);
});

test("AC-6 secure-by-default names whitelist and anonymous floor", () => {
  const text = read("shared/secure-by-default.md");
  assert.match(text, /whitelist/);
  assert.match(text, /[Aa]nonymous/);
  assert.match(text, /static/);
  assert.match(text, /Just-in-time|short-lived/);
  assert.match(text, /check-default-deny/);
});

test("AC-7 dark-endpoint records open questions without deciding", () => {
  const text = read("shared/dark-endpoint.md");
  assert.match(text, /Open questions/);
  assert.match(text, /developer set of pages|dev set of pages/);
  assert.match(text, /database branching/);
  assert.doesNotMatch(text, /Decision:/);
});

test("AC-10 copies stay in sync and AGENTS.md is not grown", () => {
  const copies = spawnSync("bash", [join(ROOT, "repo/setup-repo/scripts/check-copies.sh")], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.equal(copies.status, 0, copies.stdout + copies.stderr);
  const agents = read("AGENTS.md");
  assert.ok(agents.length <= 10764, "AGENTS.md grew past the size already on main");
});

test("AC-11 change-pipeline points at recoverable-change", () => {
  assert.match(read("shared/change-pipeline.md"), /recoverable-change/);
  assert.match(read("shared/pack-rules-index.md"), /recoverable-change/);
});
