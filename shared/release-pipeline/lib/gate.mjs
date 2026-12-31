import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { findApproval } from "./approval.mjs";
import { bypassState } from "./bypass-flag.mjs";
import { evidenceGate, readEvidence } from "./staging-evidence.mjs";

export function decideGate(job) {
  const decision = decisionFor(job);
  writeOutputs(decision);
  appendLog(job, decision);
  return decision;
}

function decisionFor(job) {
  if (pathOverridesInCi(job.env)) return gated("path overrides in CI");
  const evidenceReason = stagingReason(job);
  if (evidenceReason) return gated(evidenceReason);
  const bypass = bypassState(job.root, job.config);
  if (bypass === "on") return deploy("bypass on");
  if (bypass !== "off") return gated(`bypass ${bypass}`);
  const approval = findApproval(job);
  if (approval.ok) return deploy("valid approval");
  return gated(approval.reason || "no valid covering approval");
}

function stagingReason(job) {
  if (!job.config.gate.require_staging_evidence) return "";
  return evidenceGate(readEvidence(job.root, job.config), job.commit);
}

function pathOverridesInCi(env) {
  if (!inCi(env)) return false;
  return OVERRIDE_KEYS.some((key) => Boolean(env[key]));
}

function inCi(env) {
  return env.CI === "true" || env.GITHUB_ACTIONS === "true" || env.FORGEJO_ACTIONS === "true";
}

function deploy(reason) {
  return { decision: "deploy", reason };
}

function gated(reason) {
  return { decision: "gated", reason };
}

function writeOutputs(decision) {
  const body = `decision=${decision.decision}\nreason=${decision.reason}\n`;
  process.stdout.write(body);
  for (const file of [process.env.GITHUB_OUTPUT, process.env.FORGEJO_OUTPUT]) {
    if (file) appendFileSync(file, body);
  }
}

function appendLog(job, decision) {
  const path = join(job.root, job.config.gate.log_file);
  mkdirSync(dirname(path), { recursive: true });
  const line = `commit=${job.commit} time=${job.now} decision=${decision.decision} reason=${decision.reason}\n`;
  appendFileSync(path, line);
}

const OVERRIDE_KEYS = [
  "RELEASE_CONFIG",
  "RELEASE_APPROVALS_DIR",
  "RELEASE_FLAG_FILE",
  "RELEASE_RECORDS_DIR",
];
