import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { allowedSlugs } from "./ai-health_allow.mjs";
import { packScript, runBash } from "./ai-health_spawn.mjs";

export function gateBatch(job) {
  const body = job.body || "";
  if (!safeBody(job.root, body)) return { ok: false, reason: "allowlist" };
  return privacyScan(job.root, body);
}

function safeBody(root, body) {
  const allowed = allowedSlugs(root);
  return body.split("\n").every((line) => safeLine(line, allowed));
}

function safeLine(line, allowed) {
  if (!line) return true;
  if (line.startsWith("#")) return headingOk(line);
  if (line === "none") return true;
  if (/^(correction|rework) \d+$/.test(line)) return true;
  return usageOk(line, allowed) || effectOk(line, allowed) || pairOk(line, allowed) || allowed.has(line);
}

function headingOk(line) {
  return /^#+ (ai-health \d{4}-\d{2}|Usage|Effectiveness|Zero-hit files|Combine candidates|Learn signals)$/.test(line);
}

function usageOk(line, allowed) {
  const match = line.match(/^(\S+) n=(\d+) est=(\d+)$/);
  return Boolean(match && allowed.has(match[1]));
}

function effectOk(line, allowed) {
  const match = line.match(/^(\S+) avg=(\d+\.\d+) fail=(\d+\.\d+) flag=(true|false)$/);
  return Boolean(match && allowed.has(match[1]));
}

function pairOk(line, allowed) {
  const match = line.match(/^(\S+) (\S+) sessions=(\d+)$/);
  return Boolean(match && allowed.has(match[1]) && allowed.has(match[2]));
}

function privacyScan(root, body) {
  const script = packScript(root, "repo/check-privacy.sh");
  if (!script) return { ok: false, reason: "privacy-script-missing" };
  const dir = mkdtempSync(join(tmpdir(), "ai-health-gate-"));
  const file = join(dir, "body.txt");
  writeFileSync(file, body);
  const ran = runBash({ script, args: ["--strict", "--message", file], cwd: root });
  if (ran.status !== 0) return { ok: false, reason: "privacy" };
  return { ok: true, reason: "" };
}
