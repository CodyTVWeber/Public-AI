import { USER_AGENT } from "./config.mjs";
import { prCommentBody } from "./report.mjs";

const HTTP_NOT_FOUND = 404;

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

function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": USER_AGENT,
  };
}
