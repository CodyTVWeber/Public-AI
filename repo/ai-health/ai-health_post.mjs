import { ISSUE_LABEL, POST_ENV } from "./ai-health_const.mjs";
import { runCmd, whichBin } from "./ai-health_spawn.mjs";
import { clearBuffer } from "./ai-health_store.mjs";

export function postingEnabled(job) {
  return Boolean(job.post) && process.env[POST_ENV] === "1";
}

export function postBatch(job) {
  if (!postingEnabled(job)) return { posted: false, reason: "posting-off" };
  if (!job.gate.ok) return { posted: false, reason: "gate" };
  const bin = whichBin("gh");
  if (!bin) return { posted: false, reason: "gh-absent" };
  const posted = upsertIssue({ bin, week: job.week, body: job.body, cwd: job.root });
  if (posted) clearBuffer(job.home);
  return { posted, reason: posted ? "" : "gh-failed" };
}

function upsertIssue(job) {
  const title = `ai-health ${job.week}`;
  const listed = runCmd({
    bin: job.bin,
    args: ["issue", "list", "--label", ISSUE_LABEL, "--state", "open", "--json", "number,title"],
    cwd: job.cwd,
  });
  const found = findIssue(listed.stdout, title);
  if (found) return editIssue(job, found);
  return createIssue(job, title);
}

function findIssue(stdout, title) {
  try {
    return JSON.parse(stdout || "[]").find((row) => row.title === title);
  } catch {
    return null;
  }
}

function editIssue(job, found) {
  const ran = runCmd({
    bin: job.bin,
    args: ["issue", "edit", String(found.number), "--body", job.body],
    cwd: job.cwd,
  });
  return ran.status === 0;
}

function createIssue(job, title) {
  const ran = runCmd({
    bin: job.bin,
    args: ["issue", "create", "--title", title, "--label", ISSUE_LABEL, "--body", job.body],
    cwd: job.cwd,
  });
  return ran.status === 0;
}
