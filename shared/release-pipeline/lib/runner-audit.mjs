import { existsSync, readFileSync } from "node:fs";
import { runBash } from "./run-bash.mjs";
import { workflowLabels } from "./workflow-labels.mjs";

export function auditRunners(job) {
  const runners = listRunners(job);
  const labels = workflowLabels(job.root, job.config.runners.workflow_dir);
  const production = new Set(job.config.runners.production_only_labels);
  const notes = [];
  for (const label of unique(labels)) {
    const served = runners.filter((runner) => runner.labels.includes(label));
    if (production.has(label)) {
      const bad = served.filter((runner) => runner.scope !== "production");
      if (bad.length) return { ok: false, reason: `production-only label ${label} served by a test runner`, notes };
      if (!served.length) notes.push(`production job cannot run here: ${label}`);
      continue;
    }
    if (!served.length) return { ok: false, reason: `unserved label ${label}`, notes };
  }
  return { ok: true, runners, notes };
}

export function formatRunners(runners) {
  return runners.map((row) => `${row.name}\t${row.scope}\t${row.labels.join(",")}\t${row.last_seen}`).join("\n");
}

function listRunners(job) {
  if (job.runners) return job.runners;
  if (process.env.RELEASE_RUNNERS_FILE && existsSync(process.env.RELEASE_RUNNERS_FILE)) {
    return parseRunners(readFileSync(process.env.RELEASE_RUNNERS_FILE, "utf8"));
  }
  if (!job.config.runners.list_command) return [];
  const ran = runBash(job.root, job.config.runners.list_command);
  if (ran.status !== 0) return [];
  return parseRunners(ran.stdout || "");
}

function parseRunners(text) {
  return text.trim().split("\n").filter(Boolean).map(parseRow);
}

function parseRow(line) {
  const [name, scope, labels, last_seen] = line.split("\t");
  return { name, scope, labels: (labels || "").split(",").filter(Boolean), last_seen: last_seen || "" };
}

function unique(items) {
  return [...new Set(items)];
}
