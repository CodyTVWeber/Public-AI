import { signal, sourceId } from "../../development/intake/scripts/lib/signal.mjs";
import { sizeBodyParts, slimSize } from "./ai-health_sweep_size.mjs";
import { issuesBodyParts, slimIssues } from "./ai-health_issues.mjs";
import {
  cleanupOpen,
  complexityBodyParts,
  slimComplexityPayload,
} from "./ai-health_sweep_complexity.mjs";

export const ISSUE_TITLE = "repo-health: weekly sweep";
export const ISSUE_LABEL = "repo-health";
export const INTAKE_LINE =
  "Intake: failing signals feed health-sweep and clean-code automations (development/intake/intake-ci/references/cursor-automation.md).";

export function decideIssueAction(job) {
  const open = job.openIssue || null;
  const red = job.checks.some(isRedOrWarn)
    || scrutinizeOpen(job.size)
    || cleanupOpen(job.complexity);
  const fps = fingerprintSet(job.checks);
  const priorFps = priorFingerprints(job.priorBody || "");
  if (!red) return redClearAction(open, fps);
  if (!open) return { action: "create", comment: false, fingerprints: fps };
  return { action: "update", comment: setChanged(priorFps, fps), fingerprints: fps };
}

export function renderIssueBody(report, prior) {
  const base = prior || parsePrior(report.priorBody || "");
  return bodyParts(report, base).join("\n");
}

export function deltaVsPrior(current, prior) {
  const oldRows = prior?.checks || [];
  return (current.checks || []).map((check) => deltaRow(check, oldRows));
}

export function fingerprintSet(checks) {
  return new Set(failingSignals(checks).map((row) => row.fingerprint).sort());
}

export function failingSignals(checks) {
  return checks.filter(isRedOrWarn).map(signalOf);
}

export function fingerprintsChanged(prior, next) {
  return setChanged(prior, next);
}

export function parsePrior(body) {
  const match = String(body || "").match(/<!-- repo-health-json\n([\s\S]*?)\n-->/);
  if (!match) return { checks: [] };
  return parseJsonOr(match[1], { checks: [] });
}

export function priorFingerprints(body) {
  const match = String(body || "").match(/```json\n([\s\S]*?)\n```/);
  if (!match) return new Set();
  const rows = parseJsonOr(match[1], []);
  if (!Array.isArray(rows)) return new Set();
  return new Set(rows.map((row) => row.fingerprint).filter(Boolean));
}

export function summaryTable(checks) {
  const head = "| check | exit | fail | warn | duration_ms |";
  const sep = "| --- | ---: | ---: | ---: | ---: |";
  const rows = checks.map((row) =>
    `| ${row.name} | ${row.exit} | ${row.fail_count} | ${row.warn_count} | ${row.duration} |`);
  return [head, sep, ...rows].join("\n");
}

function bodyParts(report, base) {
  return [
    `# ${ISSUE_TITLE}`, "", INTAKE_LINE, "",
    ...sizeBodyParts(report.size, base.size || base), "",
    ...complexityBodyParts(report.complexity), "",
    ...issuesBodyParts(report.issues), "",
    ...checkSections(report, base), "",
    priorBlock(report), "",
  ];
}

function checkSections(report, base) {
  return [
    "## Summary", "", summaryTable(report.checks), "",
    "## Delta", "", deltaTable(deltaVsPrior(report, base)), "",
    ...jsonBlock("Failing signals", failingSignals(report.checks)), "",
    ...jsonBlock("Sprawl", report.sprawl || {}),
  ];
}

function scrutinizeOpen(size) {
  return (size?.scrutinize || []).length > 0;
}

function jsonBlock(title, value) {
  return [`## ${title}`, "", "```json", JSON.stringify(value, null, 2), "```"];
}

function redClearAction(open, fps) {
  if (!open) return { action: "none", comment: false, fingerprints: fps };
  return { action: "close", comment: true, fingerprints: fps };
}

function setChanged(prior, next) {
  return sortedSetText(prior) !== sortedSetText(next);
}

function sortedSetText(set) {
  return [...set].sort().join("\n");
}

function deltaRow(check, oldRows) {
  const old = oldRows.find((row) => row.name === check.name) || {};
  return {
    name: check.name,
    exit: cellDelta(old.exit, check.exit),
    fail_count: cellDelta(old.fail_count, check.fail_count),
    warn_count: cellDelta(old.warn_count, check.warn_count),
  };
}

function cellDelta(prior, current) {
  return { prior: numOrNull(prior), current, delta: deltaNum(prior, current) };
}

function signalOf(check) {
  const offenders = sortedJoin(check.top_offenders || []);
  return signal({
    source: "ci",
    source_id: sourceId([check.name, offenders]),
    kind: "bug",
    title: check.name,
    actual: offenders || `exit ${check.exit}`,
    expected: "exit 0 with no warnings",
    context: `fail_count=${check.fail_count}; warn_count=${check.warn_count}`,
  });
}

function sortedJoin(rows) {
  return rows.slice().sort().join("\n");
}

function isRedOrWarn(check) {
  return check.exit !== 0 || check.warn_count > 0 || check.fail_count > 0;
}

function priorBlock(report) {
  const slim = {
    checks: (report.checks || []).map(slimCheck),
    sprawl: report.sprawl || {},
    size: slimSize(report.size),
    complexity: slimComplexityPayload(report.complexity),
    issues: slimIssues(report.issues),
  };
  return ["<!-- repo-health-json", JSON.stringify(slim), "-->"].join("\n");
}

function slimCheck(row) {
  return {
    name: row.name,
    exit: row.exit,
    fail_count: row.fail_count,
    warn_count: row.warn_count,
    duration: row.duration,
  };
}

function deltaTable(rows) {
  const head = "| check | exit Δ | fail Δ | warn Δ |";
  const sep = "| --- | ---: | ---: | ---: |";
  const body = rows.map((row) =>
    `| ${row.name} | ${fmtDelta(row.exit)} | ${fmtDelta(row.fail_count)} | ${fmtDelta(row.warn_count)} |`);
  return [head, sep, ...body].join("\n");
}

function fmtDelta(cell) {
  if (cell.prior === null) return `${cell.current} (new)`;
  const sign = cell.delta > 0 ? "+" : "";
  return `${cell.current} (${sign}${cell.delta})`;
}

function numOrNull(value) {
  return typeof value === "number" ? value : null;
}

function deltaNum(prior, current) {
  if (typeof prior !== "number") return current;
  return current - prior;
}

function parseJsonOr(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}
