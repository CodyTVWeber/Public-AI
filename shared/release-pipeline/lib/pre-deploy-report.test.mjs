import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { idleDecision, runReport } from "./pre-deploy-report.mjs";
import { applyDefaults } from "./defaults.mjs";

test("report saved before deploy", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-rep-"));
  writeFileSync(join(root, "report.sh"), "#!/usr/bin/env bash\necho active_sessions=0\necho db_connections=1\n");
  const config = applyDefaults({
    pre_deploy_report: { command: "bash report.sh", required: true, reports_dir: "release/reports" },
  });
  const result = runReport({ root, config, commit: "abc1234", now: "2026-12-31T12:00:00Z" });
  assert.equal(result.ok, true);
  assert.equal(existsSync(result.path), true);
});

test("failed required report blocks", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-rep-fail-"));
  const config = applyDefaults({ pre_deploy_report: { command: "false", required: true } });
  const result = runReport({ root, config, commit: "abc1234", now: "2026-12-31T12:00:00Z" });
  assert.equal(result.ok, false);
});

test("missing required command blocks", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-rep-miss-"));
  const config = applyDefaults({});
  config.pre_deploy_report.required = true;
  config.pre_deploy_report.command = "";
  const result = runReport({ root, config, commit: "abc1234", now: "2026-12-31T12:00:00Z" });
  assert.equal(result.ok, false);
});

test("when_idle deploys only on zero sessions", () => {
  const config = applyDefaults({ production: { auto_deploy: "when_idle" } });
  const gate = { decision: "deploy" };
  assert.equal(idleDecision({ config, gate, report: { active_sessions: "0" } }).auto, true);
  assert.equal(idleDecision({ config, gate, report: { active_sessions: "2" } }).auto, false);
});

test("unknown count stops", () => {
  const config = applyDefaults({ production: { auto_deploy: "when_idle" } });
  const idle = idleDecision({ config, gate: { decision: "deploy" }, report: {} });
  assert.equal(idle.auto, false);
  assert.match(idle.reason, /unknown/);
});

test("off never auto-deploys", () => {
  const config = applyDefaults({ production: { auto_deploy: "off" } });
  const idle = idleDecision({
    config,
    gate: { decision: "deploy" },
    report: { active_sessions: "0" },
  });
  assert.equal(idle.auto, false);
});
