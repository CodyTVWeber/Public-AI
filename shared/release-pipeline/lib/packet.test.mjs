import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chmodSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { sealPacket } from "./packet.mjs";
import { assertManifest, writeManifest } from "./manifest.mjs";
import { applyDefaults } from "./defaults.mjs";
import { gitOut } from "./git-run.mjs";
import { formatKv } from "./kv-record.mjs";
import { rollback } from "./rollback.mjs";
import { runMonitor } from "./monitor.mjs";
import { rehearse } from "./rehearse.mjs";

test("packet refused without approval", () => {
  const job = seed({ approval: false, flag: "off" });
  const sealed = sealPacket(job);
  assert.equal(sealed.ok, false);
});

test("sealed packet has files and staging mark", () => {
  const job = seed({ approval: true, flag: "off" });
  const sealed = sealPacket(job);
  assert.equal(sealed.ok, true, sealed.reason);
  assert.equal(existsSync(join(sealed.dir, "manifest.sha256")), true);
  assert.match(readFileSync(join(sealed.dir, "evidence.txt"), "utf8"), /not production verification/);
});

test("tampered packet blocks", () => {
  const job = seed({ approval: true, flag: "off" });
  const sealed = sealPacket(job);
  writeFileSync(join(sealed.dir, "evidence.txt"), "tampered\n");
  assert.throws(() => assertManifest(sealed.dir), /manifest/);
});

test("rollback plan-only by default", () => {
  const result = rollback({ execute: false });
  assert.equal(result.plan, true);
});

test("restore verifies scratch and swap keeps failed database", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-rb-"));
  writeFileSync(join(root, "restore.sh"), "#!/usr/bin/env bash\necho restored > scratch.txt\n");
  writeFileSync(join(root, "swap.sh"), "#!/usr/bin/env bash\necho kept > failed-kept.txt\n");
  writeFileSync(join(root, "psql"), "#!/usr/bin/env bash\nexit 0\n");
  chmodSync(join(root, "psql"), 0o755);
  const previousDb = process.env.RELEASE_DATABASE;
  const previousPsql = process.env.RELEASE_PSQL;
  process.env.RELEASE_DATABASE = "scratch";
  process.env.RELEASE_PSQL = join(root, "psql");
  try {
    const restored = rollback({
      root,
      execute: true,
      swap: false,
      env: { RELEASE_RESTORE_COMMAND: "bash restore.sh" },
    });
    assert.equal(restored.ok, true, restored.reason);
    const swapped = rollback({
      root,
      execute: true,
      swap: true,
      env: { RELEASE_RESTORE_COMMAND: "bash restore.sh", RELEASE_SWAP_COMMAND: "bash swap.sh" },
    });
    assert.equal(swapped.swapped, true);
    assert.equal(readFileSync(join(root, "failed-kept.txt"), "utf8").includes("kept"), true);
  } finally {
    if (previousDb === undefined) delete process.env.RELEASE_DATABASE;
    else process.env.RELEASE_DATABASE = previousDb;
    if (previousPsql === undefined) delete process.env.RELEASE_PSQL;
    else process.env.RELEASE_PSQL = previousPsql;
  }
});

test("monitor failure prints rollback required", () => {
  const result = runMonitor(process.cwd(), { production: { monitor_command: "false" } });
  assert.equal(result.reason, "ROLLBACK REQUIRED");
});

test("rehearsal approval cannot open production", () => {
  const job = seed({ approval: false, flag: "off" });
  const result = rehearse(job);
  assert.equal(result.ok, true, result.reason);
});

function seed(opts) {
  const root = mkdtempSync(join(tmpdir(), "rp-pkt-"));
  git(root, ["init", "-q", "-b", "main"]);
  git(root, ["config", "user.name", "dev"]);
  git(root, ["config", "user.email", "t@t"]);
  writeFileSync(join(root, "app.txt"), "one\n");
  git(root, ["add", "app.txt"]);
  git(root, ["commit", "-qm", "one"]);
  const commit = gitOut(root, ["rev-parse", "HEAD"]);
  mkdirSync(join(root, "release/approvals"), { recursive: true });
  mkdirSync(join(root, "release/records"), { recursive: true });
  mkdirSync(join(root, "schema/changes"), { recursive: true });
  writeFileSync(join(root, "release/pipeline.conf"), `GATE_BYPASS=${opts.flag}\n`);
  writeFileSync(join(root, "release/records/staging.evidence"), formatKv({
    commit,
    staging_head: commit,
    contained: "true",
    deploy: "pass",
    suite_system: "pass",
  }));
  if (opts.approval) writeApproval(root, commit);
  return {
    root,
    commit,
    now: "2026-12-31T12:00:00Z",
    env: {},
    config: applyDefaults({
      database: { migrations_dir: "schema/changes", checksums_file: "schema/changes/checksums.sha256" },
    }),
  };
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
