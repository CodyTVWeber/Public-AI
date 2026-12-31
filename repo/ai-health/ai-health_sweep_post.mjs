import { runCmd, whichBin } from "./ai-health_spawn.mjs";
import { ISSUE_LABEL, ISSUE_TITLE } from "./ai-health_sweep_issue.mjs";

const ACTION_CREATE = "create";
const ACTION_UPDATE = "update";
const ACTION_CLOSE = "close";
const ACTION_NONE = "none";
const REASON_GH_FAILED = "gh-failed";
const BODY_FLAG = "--body";

export function applyIssueAction(job) {
  if (job.dryRun) return { applied: false, reason: "dry-run", decision: job.decision };
  const bin = whichBin("gh");
  if (!bin) return { applied: false, reason: "gh-absent", decision: job.decision };
  ensureLabel({ bin, cwd: job.root });
  return dispatch({ ...job, bin });
}

export function findOpenSweepIssue(job) {
  const bin = job.bin || whichBin("gh");
  if (!bin) return null;
  const listed = runCmd({
    bin,
    args: ["issue", "list", "--label", ISSUE_LABEL, "--state", "open", "--json", "number,title,body"],
    cwd: job.root,
  });
  return findTitle(parseJsonList(listed.stdout), ISSUE_TITLE);
}

function dispatch(job) {
  if (job.decision.action === ACTION_NONE) {
    return { applied: false, reason: ACTION_NONE, decision: job.decision };
  }
  if (job.decision.action === ACTION_CREATE) return createIssue(job);
  if (job.decision.action === ACTION_UPDATE) return updateIssue(job);
  if (job.decision.action === ACTION_CLOSE) return closeIssue(job);
  return { applied: false, reason: "unknown", decision: job.decision };
}

function createIssue(job) {
  const ran = runCmd({
    bin: job.bin,
    args: ["issue", "create", "--title", ISSUE_TITLE, "--label", ISSUE_LABEL, BODY_FLAG, job.body],
    cwd: job.root,
  });
  return ghResult(ran, job.decision);
}

function updateIssue(job) {
  const number = String(job.openIssue.number);
  const edited = runCmd({
    bin: job.bin,
    args: ["issue", "edit", number, BODY_FLAG, job.body],
    cwd: job.root,
  });
  if (edited.status !== 0) return ghResult(edited, job.decision);
  if (job.decision.comment) postComment({ bin: job.bin, cwd: job.root, number, text: "Failing fingerprints changed." });
  return { applied: true, reason: "", decision: job.decision };
}

function closeIssue(job) {
  const number = String(job.openIssue.number);
  postComment({ bin: job.bin, cwd: job.root, number, text: "All checks green; closing weekly sweep issue." });
  const ran = runCmd({
    bin: job.bin,
    args: ["issue", "close", number, "--reason", "completed"],
    cwd: job.root,
  });
  return ghResult(ran, job.decision);
}

function postComment(job) {
  runCmd({
    bin: job.bin,
    args: ["issue", "comment", job.number, BODY_FLAG, job.text],
    cwd: job.cwd,
  });
}

function ensureLabel(job) {
  const listed = runCmd({
    bin: job.bin,
    args: ["label", "list", "--json", "name"],
    cwd: job.cwd,
  });
  const names = parseJsonList(listed.stdout).map((row) => row.name);
  if (names.includes(ISSUE_LABEL)) return;
  runCmd({
    bin: job.bin,
    args: ["label", "create", ISSUE_LABEL, "--description", "Weekly full-repo health sweep", "--color", "0E8A16"],
    cwd: job.cwd,
  });
}

function ghResult(ran, decision) {
  return { applied: ran.status === 0, reason: ran.status === 0 ? "" : REASON_GH_FAILED, decision };
}

function parseJsonList(text) {
  try {
    const rows = JSON.parse(text || "[]");
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function findTitle(rows, title) {
  return rows.find((row) => row.title === title) || null;
}
