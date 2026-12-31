#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { buildDigest, digestContext, digestSourceId, digestTitle } from "../../../../shared/repo-issues/digest.mjs";
import { append, queuePath, signal } from "../../signal.mjs";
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
  const digest = buildDigest({ ...job, now: opts.now });
  for (const item of digest.malformed) {
    writeUnparsed({ root: opts.root, source: SOURCE, item });
  }
  const built = digestSignal(digest, opts.now);
  append(queuePath(opts.root), built);
  process.stdout.write(`${JSON.stringify(built)}\n`);
}

function digestSignal(digest, now) {
  const actual = `opened ${digest.opened} (Δ${digest.opened_delta}); closed ${digest.closed} (Δ${digest.closed_delta})`;
  return signal({
    source: SOURCE,
    source_id: digestSourceId(digest),
    kind: "bug",
    title: digestTitle(digest),
    summary: actual,
    occurred_at: stamp(now),
    actual,
    context: digestContext(digest),
    raw_ref: `${digest.host}/${digest.owner}/${digest.repo}`,
    tier: "pull",
  });
}

function stamp(now) {
  if (typeof now === "string" && now !== "") return now;
  return new Date().toISOString();
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
