import { spawnSync } from "node:child_process";
import { parseJson } from "../parse-json.mjs";

export const API_VERSION = "2022-11-28";
export const USER_AGENT = "public-ai-issue-sweep";
export const PAGE_SIZE = 100;
export const MAX_PAGES = 1000;

export async function fetchAllIssues(opts = {}) {
  const token = resolveToken(opts);
  if (!token) return { ok: false, reason: "no-token", issues: [] };
  const repo = opts.repo || detectGithubRepo(opts.root);
  if (!repo) return { ok: false, reason: "no-repo", issues: [] };
  return loadIssuesOrFail({ ...opts, token, repo });
}

function resolveToken(opts) {
  if (typeof opts.token === "string" && opts.token !== "") return opts.token;
  const envName = opts.tokenEnv || opts.token_env;
  if (typeof envName === "string" && envName !== "") return process.env[envName] || "";
  return process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
}

export function detectGithubRepo(root, run = defaultGit) {
  const url = remoteUrl(root, run);
  if (!url) return null;
  const match = String(url).match(/github\.com[:/]([^/]+)\/([^/.]+)(?:\.git)?/i);
  if (!match) return null;
  return { owner: match[1], name: match[2] };
}

export function excludePullRequests(rows) {
  return withoutPullRequests(rows);
}

async function loadIssuesOrFail(job) {
  try {
    const raw = await listIssuePages(job);
    return { ok: true, reason: "", issues: withoutPullRequests(raw, job.include_prs === true || job.includePrs === true), repo: job.repo };
  } catch (err) {
    return { ok: false, reason: String(err?.message || err), issues: [] };
  }
}

async function listIssuePages(job) {
  const rows = [];
  const fetchImpl = job.fetchImpl || globalThis.fetch;
  for (let page = 1; page < MAX_PAGES; page += 1) {
    const batch = await onePage({ ...job, fetchImpl }, page);
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return rows;
}

async function onePage(job, page) {
  const url = [
    `https://api.github.com/repos/${job.repo.owner}/${job.repo.name}/issues`,
    `?state=all&per_page=${PAGE_SIZE}&page=${page}`,
  ].join("");
  const res = await job.fetchImpl(url, { headers: githubHeaders(job.token) });
  if (!res.ok) throw new Error(`issues page ${page}: ${res.status}`);
  const body = await res.json();
  if (!Array.isArray(body)) throw new Error(`issues page ${page}: not an array`);
  return body;
}

function withoutPullRequests(rows, includePrs) {
  if (includePrs) return rows || [];
  return (rows || []).filter((row) => !row?.pull_request);
}

function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": API_VERSION,
    "User-Agent": USER_AGENT,
  };
}

function remoteUrl(root, run) {
  const ran = run(["remote", "get-url", "origin"], root);
  if (ran.status !== 0) return "";
  return String(ran.stdout || "").trim();
}

function defaultGit(args, cwd) {
  return spawnSync("git", args, { cwd, encoding: "utf8" });
}

export { parseJson };
