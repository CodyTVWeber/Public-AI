import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function writeEvidence(root, config, record) {
  const path = join(root, config.gate.records_dir, "staging.evidence");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, formatEvidence(record));
  return path;
}

export function formatEvidence(record) {
  const lines = [
    `commit=${record.commit}`,
    `staging_head=${record.staging_head}`,
    `contained=${record.contained}`,
    `deploy=${record.deploy}`,
  ];
  for (const [name, result] of Object.entries(record.suites || {})) {
    lines.push(`suite_${name}=${result.status}`);
  }
  return `${lines.join("\n")}\n`;
}

export function evidencePassing(record) {
  if (!record) return false;
  if (record.deploy !== "pass") return false;
  if (record.contained !== "true") return false;
  return Object.values(record.suites || {}).every((row) => row.status === "pass" || row.status === "SKIP");
}
