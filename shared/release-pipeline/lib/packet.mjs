import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checksumLines } from "./checksums.mjs";
import { findApproval } from "./approval.mjs";
import { decideGate } from "./gate.mjs";
import { writeManifest } from "./manifest.mjs";

export function sealPacket(job) {
  const gate = decideGate(job);
  if (gate.decision !== "deploy") return { ok: false, reason: "packet refused without approval" };
  const approval = findApproval(job);
  const dir = join(job.root, job.config.packet.output_dir);
  mkdirSync(dir, { recursive: true });
  writeSections(job, dir, approval.record || {});
  copyRecords(job, dir);
  writeManifest(dir);
  if (packetHasPlaceholder(dir)) return { ok: false, reason: "unfilled placeholders" };
  return { ok: true, dir };
}

export function packetHasPlaceholder(dir) {
  return readdirSync(dir).some((name) => fileHasPlaceholder(join(dir, name)));
}

function writeSections(job, dir, record) {
  writeFileSync(join(dir, "instructions.txt"), instructions(job.config));
  writeFileSync(join(dir, "configuration.txt"), configuration(job.config));
  writeFileSync(join(dir, "evidence.txt"), "staging evidence, not production verification\n");
  writeFileSync(join(dir, "migrations.txt"), migrations(job));
  writeFileSync(join(dir, "rollback.txt"), "plan-only rollback; execute restores scratch then swap\n");
  writeFileSync(join(dir, "checklist.txt"), `acceptance items for ${record.release_unit || "unit"}\n`);
}

function copyRecords(job, dir) {
  copyIf(join(job.root, job.config.gate.approvals_dir, "prod.record"), join(dir, "approval.record"));
  copyIf(join(job.root, job.config.gate.records_dir, "staging.evidence"), join(dir, "staging.evidence"));
  const report = join(job.root, job.config.pre_deploy_report.reports_dir, `${job.commit}.report`);
  copyIf(report, join(dir, "pre-deploy.report"));
}

function copyIf(from, to) {
  if (existsSync(from)) copyFileSync(from, to);
}

function instructions(config) {
  const steps = config.manual_steps.map((step) => `${step.step} role=${step.role}`);
  return `${["deployment instructions", ...steps].join("\n")}\n`;
}

function configuration(config) {
  return `${["variable names only", ...Object.values(config.execute)].join("\n")}\n`;
}

function migrations(job) {
  const dir = join(job.root, job.config.database.migrations_dir);
  return `${checksumLines(dir).join("\n")}\n`;
}

function fileHasPlaceholder(path) {
  if (!path.endsWith(".txt") && !path.endsWith(".record")) return false;
  const text = readFileSync(path, "utf8");
  return text.includes("{{") || text.includes("TODO");
}
