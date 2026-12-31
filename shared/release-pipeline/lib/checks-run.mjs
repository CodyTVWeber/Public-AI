import { loadConfig } from "./load-config.mjs";
import { runBash } from "./run-bash.mjs";

export function runChecks(root, config = loadConfig(root)) {
  const results = [];
  for (const check of config.checks) {
    const result = runOne(root, check);
    results.push(result);
    if (result.status !== 0) return { ok: false, results };
  }
  return { ok: true, results };
}

export function formatChecks(report) {
  return report.results.map(formatOne).join("");
}

function runOne(root, check) {
  const ran = runBash(root, check.run);
  return {
    name: check.name,
    required: check.required !== false,
    status: ran.status === 0 ? 0 : ran.status || 1,
    stdout: ran.stdout || "",
    stderr: ran.stderr || "",
  };
}

function formatOne(row) {
  const mark = row.status === 0 ? "pass" : "fail";
  return `${mark} ${row.name}\n`;
}
