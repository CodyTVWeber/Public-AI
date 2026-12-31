import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseJson } from "../../../../shared/parse-json.mjs";
import { fetchGithubIssues } from "../../../../shared/repo-issues/fetch-github.mjs";
import { fetchGitlabIssues } from "../../../../shared/repo-issues/fetch-gitlab.mjs";
import { previousWindow, windowFor } from "../../../../shared/repo-issues/window.mjs";
import { writeUnparsed } from "../../scripts/lib/unparsed.mjs";

const SOURCE = "repo-issues";
const DEFAULT_STALE_DAYS = 21;

export async function loadJobs(opts) {
  if (opts.input) return jobsFromInput(opts);
  return jobsFromConfig(opts);
}

function jobsFromInput(opts) {
  const raw = parseJson(readFileSync(opts.input, "utf8"));
  if (!raw) {
    writeUnparsed({ root: opts.root, source: SOURCE, item: readFileSync(opts.input, "utf8") });
    return [];
  }
  const hotspots = opts.hotspots || [];
  if (Array.isArray(raw.repos)) return raw.repos.map((repo) => jobFromRow(repo, hotspots));
  if (Array.isArray(raw.issues) || raw.owner) return [jobFromRow(raw, hotspots)];
  writeUnparsed({ root: opts.root, source: SOURCE, item: raw });
  return [];
}

async function jobsFromConfig(opts) {
  const config = loadConfig(opts);
  const hotspots = opts.hotspots || config.hotspots || [];
  const rows = [];
  for (const repo of config.repos || []) {
    rows.push(await jobFromRemote({ repo, config, hotspots, opts }));
  }
  return rows;
}

async function jobFromRemote(parts) {
  const includePrs = parts.config.include_prs === true || parts.repo.include_prs === true;
  const labels = parts.config.labels || parts.repo.labels || [];
  const window = windowFor(parts.opts.now, parts.config.schedule || parts.repo.schedule);
  const issues = await fetchHostIssues({
    ...parts.repo,
    since: previousWindow(window).start,
    include_prs: includePrs,
    fetch: parts.opts.fetch,
  });
  return jobFromRow({
    ...parts.repo,
    schedule: parts.config.schedule || parts.repo.schedule,
    stale_days: parts.config.stale_days ?? parts.repo.stale_days,
    labels,
    include_prs: includePrs,
    hotspots: parts.hotspots,
    issues: filterLabels(issues, labels),
  }, parts.hotspots);
}

async function fetchHostIssues(repo) {
  const job = {
    ...repo,
    tokenEnv: repo.tokenEnv || repo.token_env,
  };
  if (repo.host === "gitlab") return fetchGitlabIssues(job);
  return fetchGithubIssues(job);
}

function jobFromRow(row, hotspots) {
  return {
    host: row.host || "github",
    owner: row.owner,
    repo: row.repo,
    schedule: row.schedule || "weekly",
    stale_days: row.stale_days ?? DEFAULT_STALE_DAYS,
    include_prs: row.include_prs === true,
    labels: row.labels || [],
    hotspots: row.hotspots || hotspots || [],
    issues: row.issues || [],
  };
}

function filterLabels(issues, labels) {
  if (!labels || labels.length === 0) return issues;
  const want = new Set(labels);
  return issues.filter((issue) => labelHit(issue, want));
}

function labelHit(issue, want) {
  const names = (issue.labels || []).map(labelName);
  return names.some((name) => want.has(name));
}

function labelName(item) {
  return typeof item === "string" ? item : item && item.name;
}

function loadConfig(opts) {
  const path = opts.config || join(opts.root || ".", ".ai", "intake", "repo-issues.json");
  const row = parseJson(readFileSync(path, "utf8"));
  if (!row || !Array.isArray(row.repos)) throw new Error("repo-issues config");
  return row;
}
