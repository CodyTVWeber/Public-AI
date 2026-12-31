import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { findApproval, validateRecord } from "./approval.mjs";
import { applyDefaults } from "./defaults.mjs";
import { gitOut } from "./git-run.mjs";

test("valid approval in window covers commit", () => {
  const job = seed();
  const result = findApproval(job);
  assert.equal(result.ok, true);
});

test("missing field blocks", () => {
  const job = seed({ omit: "approved_by" });
  assert.match(validateRecord({ ...job, path: job.recordPath }).reason, /missing field/);
});

test("placeholder field blocks", () => {
  const job = seed({ approved_by: "TODO" });
  assert.match(validateRecord({ ...job, path: job.recordPath }).reason, /placeholder/);
});

test("wrong environment blocks", () => {
  const job = seed({ environment: "staging" });
  assert.match(validateRecord({ ...job, path: job.recordPath }).reason, /environment/);
});

test("wrong role blocks", () => {
  const job = seed({ approver_role: "guest" });
  assert.match(validateRecord({ ...job, path: job.recordPath }).reason, /role/);
});

test("denied approver blocks", () => {
  const job = seed({ approved_by: "release-bot" });
  assert.match(validateRecord({ ...job, path: job.recordPath }).reason, /denied/);
});

test("bad time format blocks", () => {
  const job = seed({ approved_at: "yesterday" });
  assert.match(validateRecord({ ...job, path: job.recordPath }).reason, /time format/);
});

test("inverted window blocks", () => {
  const job = seed({ window_start: "2026-12-31T12:00:00Z", window_end: "2026-12-31T11:00:00Z" });
  assert.match(validateRecord({ ...job, path: job.recordPath }).reason, /inverted/);
});

test("outside window blocks", () => {
  const job = seed();
  job.now = "2026-12-31T18:00:00Z";
  assert.match(findApproval(job).reason, /no valid|window/);
});

test("document outside folder blocks", () => {
  const job = seed({ approval_doc: "../outside.txt" });
  assert.match(validateRecord({ ...job, path: job.recordPath }).reason, /outside/);
});

test("document hash mismatch blocks", () => {
  const job = seed({ approval_doc_sha256: "00" });
  assert.match(validateRecord({ ...job, path: job.recordPath }).reason, /hash/);
});

test("other commit does not cover", () => {
  const job = seed();
  writeFileSync(join(job.root, "code.txt"), "later\n");
  git(job.root, ["add", "code.txt"]);
  git(job.root, ["commit", "-qm", "later"]);
  job.commit = gitOut(job.root, ["rev-parse", "HEAD"]);
  assert.equal(findApproval(job).ok, false);
});

test("covered path after approval still covers", () => {
  const job = seed();
  mkdirSync(join(job.root, "release/records"), { recursive: true });
  writeFileSync(join(job.root, "release/records/note"), "ok\n");
  git(job.root, ["add", "release/records/note"]);
  git(job.root, ["commit", "-qm", "record"]);
  job.commit = gitOut(job.root, ["rev-parse", "HEAD"]);
  assert.equal(findApproval(job).ok, true);
});

function seed(overrides = {}) {
  const root = mkdtempSync(join(tmpdir(), "rp-appr-"));
  git(root, ["init", "-q", "-b", "main"]);
  git(root, ["config", "user.name", "dev"]);
  git(root, ["config", "user.email", "t@t"]);
  writeFileSync(join(root, "app.txt"), "one\n");
  git(root, ["add", "app.txt"]);
  git(root, ["commit", "-qm", "one"]);
  const commit = gitOut(root, ["rev-parse", "HEAD"]);
  const dir = join(root, "release/approvals");
  mkdirSync(dir, { recursive: true });
  const doc = "approval.txt";
  writeFileSync(join(dir, doc), "approved\n");
  const hash = createHash("sha256").update("approved\n").digest("hex");
  const record = {
    release_unit: "app",
    environment: "production",
    approved_by: "owner-a",
    approver_role: "owner",
    approved_at: "2026-12-31T10:00:00Z",
    window_start: "2026-12-31T09:00:00Z",
    window_end: "2026-12-31T17:00:00Z",
    approved_commit: commit,
    approval_doc: doc,
    approval_doc_sha256: hash,
    ...overrides,
  };
  if (overrides.omit) delete record[overrides.omit];
  const recordPath = join(dir, "prod.record");
  writeFileSync(recordPath, Object.entries(record).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");
  return {
    root,
    config: applyDefaults({}),
    commit,
    now: "2026-12-31T12:00:00Z",
    recordPath,
  };
}

function git(root, args) {
  const ran = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  assert.equal(ran.status, 0, ran.stderr);
}
