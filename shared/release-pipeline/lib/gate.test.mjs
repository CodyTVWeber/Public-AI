import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { decideGate } from "./gate.mjs";
import { applyDefaults } from "./defaults.mjs";
import { gitOut } from "./git-run.mjs";
import { formatKv } from "./kv-record.mjs";

test("missing flag is gated", () => {
  const job = seed();
  const decision = decideGate(job);
  assert.equal(decision.decision, "gated");
});

test("invalid flag is gated", () => {
  const job = seed({ flag: "maybe" });
  assert.equal(decideGate(job).decision, "gated");
});

test("flag on deploys", () => {
  const job = seed({ flag: "on", evidence: true });
  assert.equal(decideGate(job).decision, "deploy");
});

test("env bypass ignored", () => {
  const job = seed({ flag: "off", evidence: true });
  job.env = { GATE_BYPASS: "on" };
  assert.equal(decideGate(job).decision, "gated");
});

test("valid approval deploys", () => {
  const job = seed({ flag: "off", evidence: true, approval: true });
  assert.equal(decideGate(job).decision, "deploy");
});

test("no approval gated", () => {
  const job = seed({ flag: "off", evidence: true });
  assert.equal(decideGate(job).reason, "no valid covering approval");
});

test("path overrides in CI gate", () => {
  const job = seed({ flag: "on", evidence: true });
  job.env = { CI: "true", RELEASE_FLAG_FILE: "other.conf" };
  assert.equal(decideGate(job).decision, "gated");
});

test("missing evidence gates", () => {
  const job = seed({ flag: "on" });
  assert.match(decideGate(job).reason, /evidence missing/);
});

test("other commit evidence gates", () => {
  const job = seed({ flag: "on", evidence: true, evidenceCommit: "deadbeef" });
  assert.match(decideGate(job).reason, /another commit/);
});

test("not contained evidence gates", () => {
  const job = seed({ flag: "on", evidence: true, contained: "false" });
  assert.match(decideGate(job).reason, /not contained/);
});

test("failed deploy evidence gates", () => {
  const job = seed({ flag: "on", evidence: true, deploy: "fail" });
  assert.match(decideGate(job).reason, /deploy failed/);
});

test("failed suite evidence gates", () => {
  const job = seed({ flag: "on", evidence: true, suite: "fail" });
  assert.match(decideGate(job).reason, /suite failed/);
});

test("gate writes outputs and log", () => {
  const job = seed({ flag: "off", evidence: true });
  const decision = decideGate(job);
  assert.equal(decision.decision, "gated");
  const log = readFileSync(join(job.root, "release/gates/gate.log"), "utf8");
  assert.match(log, /decision=gated/);
});

function seed(opts = {}) {
  const root = mkdtempSync(join(tmpdir(), "rp-gate-"));
  git(root, ["init", "-q", "-b", "main"]);
  git(root, ["config", "user.name", "dev"]);
  git(root, ["config", "user.email", "t@t"]);
  writeFileSync(join(root, "app.txt"), "one\n");
  git(root, ["add", "app.txt"]);
  git(root, ["commit", "-qm", "one"]);
  const commit = gitOut(root, ["rev-parse", "HEAD"]);
  mkdirSync(join(root, "release/approvals"), { recursive: true });
  mkdirSync(join(root, "release/records"), { recursive: true });
  mkdirSync(join(root, "release"), { recursive: true });
  if (opts.flag) writeFileSync(join(root, "release/pipeline.conf"), `GATE_BYPASS=${opts.flag}\n`);
  if (opts.evidence) writeEvidence(root, commit, opts);
  if (opts.approval) writeApproval(root, commit);
  return {
    root,
    config: applyDefaults({}),
    commit,
    now: "2026-12-31T12:00:00Z",
    env: {},
  };
}

function writeEvidence(root, commit, opts) {
  writeFileSync(join(root, "release/records/staging.evidence"), formatKv({
    commit: opts.evidenceCommit || commit,
    staging_head: commit,
    contained: opts.contained || "true",
    deploy: opts.deploy || "pass",
    suite_system: opts.suite || "pass",
  }));
}

function writeApproval(root, commit) {
  const dir = join(root, "release/approvals");
  writeFileSync(join(dir, "approval.txt"), "approved\n");
  const hash = createHash("sha256").update("approved\n").digest("hex");
  writeFileSync(join(dir, "prod.record"), formatKv({
    release_unit: "app",
    environment: "production",
    approved_by: "owner-a",
    approver_role: "owner",
    approved_at: "2026-12-31T10:00:00Z",
    window_start: "2026-12-31T09:00:00Z",
    window_end: "2026-12-31T17:00:00Z",
    approved_commit: commit,
    approval_doc: "approval.txt",
    approval_doc_sha256: hash,
  }));
}

function git(root, args) {
  const ran = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  assert.equal(ran.status, 0, ran.stderr);
}
