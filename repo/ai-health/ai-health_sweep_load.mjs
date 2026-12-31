import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseYaml } from "../automations/automations_parse-yaml.mjs";

export const CONFIG_REL = ".automation.yml";
export const SWEEP_KEY = "sweep_checks";
export const DEFAULT_TIMEOUT_SEC = 600;

export function loadSweepChecks(root, readText = defaultRead) {
  const config = parseYaml(readText(join(root, CONFIG_REL)));
  const names = sweepNames(config);
  return names.map((name) => checkOf(config.checks || {}, name));
}

function sweepNames(config) {
  const job = config.jobs?.health_sweep || {};
  const listed = job[SWEEP_KEY];
  if (Array.isArray(listed) && listed.length) return listed;
  return Object.keys(config.checks || {}).sort();
}

function checkOf(checks, name) {
  const row = checks[name];
  if (!row || typeof row.run !== "string" || !row.run.trim()) {
    throw new Error(`sweep check missing run: ${name}`);
  }
  return {
    name,
    run: row.run.trim(),
    cwd: row.cwd || ".",
    timeout_seconds: row.timeout_seconds || DEFAULT_TIMEOUT_SEC,
  };
}

function defaultRead(path) {
  return readFileSync(path, "utf8");
}
