import { existsSync } from "node:fs";
import { join } from "node:path";
import { readKv } from "./kv-record.mjs";

export function readEvidence(root, config) {
  const path = join(root, config.gate.records_dir, "staging.evidence");
  if (!existsSync(path)) return null;
  return readKv(path);
}

export function evidenceGate(record, commit) {
  if (!record) return "staging evidence missing";
  if (record.commit !== commit) return "staging evidence for another commit";
  if (record.contained !== "true") return "staging evidence not contained";
  if (record.deploy !== "pass") return "staging deploy failed";
  const failed = Object.entries(record).find(([key, value]) => key.startsWith("suite_") && value === "fail");
  if (failed) return "staging suite failed";
  return "";
}
