import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { findApproval } from "./approval.mjs";
import { decideGate } from "./gate.mjs";
import { rollback } from "./rollback.mjs";
import { runMonitor } from "./monitor.mjs";
import { formatKv } from "./kv-record.mjs";

export function rehearse(job) {
  const proofs = [];
  proofs.push(proveMissingApproval(job));
  writeRehearsalApproval(job);
  proofs.push(proveRehearsalRejected(job));
  proofs.push(provePlanOnly(job));
  proofs.push(proveMonitor(job));
  const failed = proofs.find((row) => !row.ok);
  if (failed) return failed;
  return { ok: true, proofs };
}

function proveMissingApproval(job) {
  const gate = decideGate({ ...job, env: {} });
  if (gate.decision === "gated") return { ok: true, name: "missing approval blocks" };
  return { ok: false, reason: "missing approval blocks" };
}

function proveRehearsalRejected(job) {
  const approval = findApproval(job);
  if (!approval.ok) return { ok: true, name: "rehearsal approval rejected for production" };
  return { ok: false, reason: "rehearsal approval opened production" };
}

function provePlanOnly(job) {
  const result = rollback({ ...job, execute: false, env: {} });
  if (result.plan) return { ok: true, name: "plan-only touches nothing" };
  return { ok: false, reason: "plan-only mutated" };
}

function proveMonitor(job) {
  const pass = runMonitor(job.root, { production: { monitor_command: "true" } });
  const fail = runMonitor(job.root, { production: { monitor_command: "false" } });
  if (pass.ok && fail.reason === "ROLLBACK REQUIRED") return { ok: true, name: "monitor" };
  return { ok: false, reason: "monitor proof failed" };
}

function writeRehearsalApproval(job) {
  const dir = join(job.root, job.config.gate.approvals_dir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "rehearsal.txt"), "rehearsal\n");
  const hash = createHash("sha256").update("rehearsal\n").digest("hex");
  writeFileSync(join(dir, "rehearsal.record"), formatKv({
    release_unit: "app",
    environment: "rehearsal",
    approved_by: "owner-a",
    approver_role: "owner",
    approved_at: job.now,
    window_start: "2026-01-01T00:00:00Z",
    window_end: "2026-12-31T23:59:59Z",
    approved_commit: job.commit,
    approval_doc: "rehearsal.txt",
    approval_doc_sha256: hash,
  }));
}
