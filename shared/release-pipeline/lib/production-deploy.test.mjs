import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { productionDeploy } from "./production-deploy.mjs";
import { applyDefaults } from "./defaults.mjs";

test("gated production deploy touches nothing", () => {
  const job = seed({ evidence: false });
  const result = productionDeploy({ ...job, execute: true });
  assert.equal(result.gated, true);
  assert.equal(existsSync(join(job.root, "deployed")), false);
});

test("plan-only production deploy touches nothing", () => {
  const job = seed({ evidence: true });
  const result = productionDeploy({ ...job, execute: false });
  assert.equal(result.plan, true);
  assert.equal(existsSync(join(job.root, "deployed")), false);
});

test("execute with auto_deploy off needs the execution guard", () => {
  const job = seed({ evidence: true });
  const result = productionDeploy({ ...job, execute: true, env: {} });
  assert.equal(result.ok, false);
  assert.match(result.reason, /operator/);
});

test("when_idle execute deploys on zero sessions", () => {
  const job = seed({ evidence: true, idle: true, sessions: "0" });
  const result = productionDeploy({ ...job, execute: true });
  assert.equal(result.ok, true);
  assert.equal(existsSync(join(job.root, "deployed")), true);
});

test("when_idle unknown count stops", () => {
  const job = seed({ evidence: true, idle: true, sessions: "unknown" });
  const result = productionDeploy({ ...job, execute: true });
  assert.equal(result.ok, false);
  assert.match(result.reason, /unknown/);
});

function seed(opts) {
  const root = mkdtempSync(join(tmpdir(), "rp-prod-"));
  mkdirSync(join(root, "release/gates"), { recursive: true });
  mkdirSync(join(root, "release/approvals"), { recursive: true });
  mkdirSync(join(root, "release/records"), { recursive: true });
  mkdirSync(join(root, "release/reports"), { recursive: true });
  writeFileSync(join(root, "release/pipeline.conf"), "GATE_BYPASS=on\n");
  if (opts.evidence !== false) writeEvidence(root);
  const sessions = opts.sessions || "0";
  return {
    root,
    commit: "abc1234deadbeef",
    now: "2026-06-01T00:00:00Z",
    env: readyEnv(),
    productionRunner: true,
    config: applyDefaults({
      production: {
        auto_deploy: opts.idle ? "when_idle" : "off",
        backup_command: "true",
        deploy_command: "touch deployed",
        monitor_command: "true",
      },
      gate: { require_staging_evidence: true },
      pre_deploy_report: {
        command: `printf 'active_sessions=${sessions}\\n'`,
        required: true,
        reports_dir: "release/reports",
      },
    }),
  };
}

function writeEvidence(root) {
  writeFileSync(join(root, "release/records/staging.evidence"), [
    "commit=abc1234deadbeef",
    "staging_head=abc1234deadbeef",
    "contained=true",
    "deploy=pass",
    "structure=pass",
    "system=pass",
    "api=SKIP",
  ].join("\n") + "\n");
}

function readyEnv() {
  return {
    RELEASE_OPERATOR: "operator-a",
    RELEASE_CONTROLLED_HOST: "1",
    RELEASE_TARGET: "prod",
    RELEASE_BACKUP: "backup",
  };
}
