#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { buildDigest, digestContext, digestSourceId, digestTitle } from "../../../../shared/repo-issues/digest.mjs";
import { normalizeMany } from "../../../../shared/repo-issues/normalize.mjs";
import { signal } from "../../scripts/lib/signal.mjs";
import { writeUnparsed } from "../../scripts/lib/unparsed.mjs";
import { parseArgs } from "./intake-repo-issues_args.mjs";
import { loadJobs } from "./intake-repo-issues_load.mjs";

const HELP = "Usage: intake-repo-issues.mjs [--config FILE] [--input FILE] [--root DIR] [--cursor POS] [--now ISO] [--hotspots FILE]";
const SOURCE = "repo-issues";

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  await runOrFail(opts);
}

async function runOrFail(opts) {
  try {
    await runRepoIssues(opts);
  } catch (err) {
    failRun(err);
  }
}

function failRun(err) {
  process.stderr.write(`intake-repo-issues: ${err.message}\n`);
  process.exit(1);
}

async function runRepoIssues(opts) {
  const jobs = await loadJobs(opts);
  for (const job of jobs) emitJob(job, opts);
}

function emitJob(job, opts) {
  const normalized = normalizeMany(job.issues, job);
  for (const item of normalized.malformed) {
    writeUnparsed({ root: opts.root, source: SOURCE, item });
  }
  process.stdout.write(`${JSON.stringify(signalFrom({ job, issues: normalized.issues, now: opts.now }))}\n`);
}

function signalFrom(parts) {
  const digest = buildDigest({
    host: parts.job.host,
    owner: parts.job.owner,
    repo: parts.job.repo,
    schedule: parts.job.schedule,
    now: parts.now,
    stale_days: parts.job.stale_days,
    hotspots: parts.job.hotspots,
    issues: parts.issues,
  });
  return digestSignal(digest, parts.now);
}

function digestSignal(digest, now) {
  return signal({
    source: SOURCE,
    source_id: digestSourceId(digest),
    kind: "bug",
    title: digestTitle(digest),
    occurred_at: typeof now === "string" && now !== "" ? now : new Date().toISOString(),
    actual: `opened ${digest.opened} (Δ${digest.opened_delta}); closed ${digest.closed} (Δ${digest.closed_delta})`,
    context: digestContext(digest),
    raw_ref: `${digest.host}/${digest.owner}/${digest.repo}`,
  });
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
