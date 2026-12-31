import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { parseJson } from "./parse-json.mjs";
import { textLooksOffline } from "./supply-chain-registry.mjs";
import { levelRank, LEVELS } from "./check-npm-audit_args.mjs";

const EXIT_OK = 0;
const EXIT_FAIL = 1;
const TOP_ADVISORIES = 10;

export function runAuditDirs(ctx) {
  const reports = [];
  for (const dir of ctx.config.dirs) {
    const report = auditOneDir(ctx, dir);
    if (report.offline) {
      ctx.deps.stdout.write("npm-audit: registry unreachable; skipped\n");
      return EXIT_OK;
    }
    if (report.error) return failMessage(ctx.deps, report.error);
    reports.push(report);
  }
  return publishReports(ctx, reports);
}

function auditOneDir(ctx, dir) {
  const cwd = resolve(ctx.deps.cwd || process.cwd(), dir);
  const ran = ctx.deps.spawnAudit({
    cwd,
    level: ctx.config.level,
  });
  if (looksOffline(ran)) return { offline: true };
  const parsed = parseJson(ran.stdout || "");
  if (!parsed) return { error: `npm-audit: malformed JSON from ${dir}` };
  if (parsed.error && looksOfflinePayload(parsed)) return { offline: true };
  return summarizeAudit({ dir, parsed, level: ctx.config.level });
}

function summarizeAudit(opts) {
  const counts = opts.parsed.metadata?.vulnerabilities || emptyCounts();
  const advisories = collectAdvisories(opts.parsed);
  const threshold = levelRank(opts.level);
  const failing = advisories.filter((row) => levelRank(row.severity) >= threshold);
  return {
    dir: opts.dir,
    counts,
    advisories: failing.slice(0, TOP_ADVISORIES),
    fail: failing.length > 0 || countsAtOrAbove(counts, threshold),
  };
}

function collectAdvisories(parsed) {
  if (parsed.vulnerabilities && typeof parsed.vulnerabilities === "object") {
    return Object.values(parsed.vulnerabilities).map(advisoryFromVuln).filter(Boolean);
  }
  if (parsed.advisories && typeof parsed.advisories === "object") {
    return Object.values(parsed.advisories).map(advisoryFromLegacy).filter(Boolean);
  }
  return [];
}

function advisoryFromVuln(row) {
  if (!row || typeof row !== "object") return null;
  const via = Array.isArray(row.via) ? row.via.find((item) => item && item.title) : null;
  return {
    name: row.name || via?.name || "unknown",
    severity: row.severity || via?.severity || "low",
    title: via?.title || row.name || "vulnerability",
    url: via?.url || "",
  };
}

function advisoryFromLegacy(row) {
  if (!row || typeof row !== "object") return null;
  return {
    name: row.module_name || row.name || "unknown",
    severity: row.severity || "low",
    title: row.title || "vulnerability",
    url: row.url || "",
  };
}

function countsAtOrAbove(counts, threshold) {
  return LEVELS.some((level, index) => index >= threshold && Number(counts[level] || 0) > 0);
}

function emptyCounts() {
  return { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 };
}

function publishReports(ctx, reports) {
  if (ctx.args.json) {
    ctx.deps.stdout.write(`${JSON.stringify({ reports }, null, 2)}\n`);
  } else {
    for (const report of reports) writeReport(ctx.deps, report);
  }
  return reports.some((report) => report.fail) ? EXIT_FAIL : EXIT_OK;
}

function writeReport(deps, report) {
  const counts = report.counts;
  deps.stdout.write(
    `npm-audit ${report.dir}: low=${counts.low || 0} moderate=${counts.moderate || 0} high=${counts.high || 0} critical=${counts.critical || 0}\n`,
  );
  for (const row of report.advisories) {
    const url = row.url ? ` ${row.url}` : "";
    deps.stdout.write(`  ${row.name} ${row.severity}: ${row.title}${url}\n`);
  }
}

function looksOffline(ran) {
  return textLooksOffline(`${ran.stdout || ""}\n${ran.stderr || ""}`);
}

function looksOfflinePayload(parsed) {
  const code = parsed.error?.code || parsed.error?.errno || parsed.code;
  return textLooksOffline(String(code || parsed.error || ""));
}

export function defaultSpawnAudit(opts) {
  return spawnSync(
    "npm",
    ["audit", "--json", `--audit-level=${opts.level}`],
    { cwd: opts.cwd, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 },
  );
}

function failMessage(deps, message) {
  deps.stderr.write(`${message}\n`);
  return EXIT_FAIL;
}

export { EXIT_OK, EXIT_FAIL };
