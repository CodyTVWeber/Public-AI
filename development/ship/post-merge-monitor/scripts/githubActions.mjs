import { MONITOR_REVERT_LABEL, USER_AGENT, loadConfig } from "./config.mjs";
import { shouldOpenRevertPr } from "./revertDecision.mjs";
import { prCommentBody } from "./report.mjs";

const HTTP_NOT_FOUND = 404;
const SHORT_SHA_LEN = 7;

export async function commentOnMergedPr(input) {
  const pullNumber = await findMergedPullNumber(input);
  if (!pullNumber) return { commented: false, reason: "no PR for sha" };
  const response = await input.fetch(
    `https://api.github.com/repos/${input.repo}/issues/${pullNumber}/comments`,
    {
      method: "POST",
      headers: { ...githubHeaders(input.token), "Content-Type": "application/json" },
      body: JSON.stringify({ body: prCommentBody(input) }),
    },
  );
  if (!response.ok) throw new Error(`PR comment failed: ${response.status}`);
  return { commented: true, pullNumber };
}

export async function openMonitorRevertPr(input) {
  const decision = shouldOpenRevertPr({
    monitorFailed: input.monitorFailed,
    sha: input.sha,
    alreadyOpen: input.alreadyOpen,
  });
  if (!decision.open) return { opened: false, reason: decision.reason };
  const created = await input.createRevertPr(revertPrPayload(input));
  return { opened: true, url: created.url, number: created.number, label: MONITOR_REVERT_LABEL };
}

export async function findMergedPullNumber(input) {
  const response = await input.fetch(
    `https://api.github.com/repos/${input.repo}/commits/${input.sha}/pulls`,
    { headers: githubHeaders(input.token) },
  );
  if (response.status === HTTP_NOT_FOUND) return null;
  if (!response.ok) throw new Error(`commits/${input.sha}/pulls failed: ${response.status}`);
  const pulls = await response.json();
  const first = Array.isArray(pulls) ? pulls[0] : null;
  return first?.number ? Number(first.number) : null;
}

function revertPrPayload(input) {
  const cfg = input.config || loadConfig(input.env || process.env);
  const ping = cfg.pingLogin || input.pingLogin || "";
  const pingLine = ping
    ? `@${ping} please review. This PR is labeled \`${MONITOR_REVERT_LABEL}\` and must not auto-merge.`
    : `This PR is labeled \`${MONITOR_REVERT_LABEL}\` and must not auto-merge.`;
  return {
    sha: input.sha,
    label: MONITOR_REVERT_LABEL,
    title: `Revert merge ${String(input.sha).slice(0, SHORT_SHA_LEN)} (monitor failure)`,
    body: [
      "Automatic revert opened by post-merge monitor after a failed PROD check.",
      "",
      pingLine,
      "",
      `Failed SHA: \`${input.sha}\``,
      input.reason ? `Reason: ${input.reason}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": USER_AGENT,
  };
}
