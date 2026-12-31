#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { adapterConfig, requireText } from './lib/config.mjs';
import { forgeGet, forgeTarget, forgeUrl } from './lib/forge.mjs';
import { basic, getJson } from './lib/http.mjs';
import { optionalToken, readStdinJson, requireToken, writeJson } from './lib/io.mjs';

export async function statusReport(row, job) {
  const run = await readAgentRun({ agentId: row.agent_id, ...job });
  const pr = await readPullRequest({ row, ...job });
  const branch = String(row.branch || pr.branch || '');
  return {
    run,
    pr: { number: pr.number, state: pr.state, updated_at: pr.updated_at },
    branch: branch || undefined,
    commit_at: (await readBranchCommit({ branch, ...job })) || undefined,
    ci_at: (await readChecks({ branch, ...job })) || undefined,
    merged_at: pr.merged_at || undefined,
    deployed_at: row.deployed_at || undefined,
  };
}

export function mapAgentStatus(raw) {
  const status = String(raw || '').trim().toUpperCase();
  if (!status) return MISSING;
  if (RUNNING.includes(status)) return 'running';
  if (FINISHED.includes(status)) return 'finished';
  if (ERRORED.includes(status)) return 'errored';
  return MISSING;
}

export function mapPrState(pr) {
  if (!pr) return { ...EMPTY_PR };
  if (pr.merged_at || pr.merged) return mergedPr(pr);
  return {
    number: pr.number,
    state: pr.state === 'open' ? 'open' : 'closed',
    updated_at: pr.updated_at || '',
    merged_at: '',
    branch: headRef(pr),
  };
}

function mergedPr(pr) {
  return {
    number: pr.number,
    state: 'merged',
    updated_at: pr.updated_at || '',
    merged_at: pr.merged_at || pr.updated_at || '',
    branch: headRef(pr),
  };
}

async function readAgentRun(job) {
  if (!job.agentId || !job.agentToken) return { status: MISSING, last_activity_at: '' };
  try {
    return await loadAgent(job);
  } catch (error) {
    if (error?.status === HTTP_NOT_FOUND) return { status: MISSING, last_activity_at: '' };
    throw error;
  }
}

async function loadAgent(job) {
  const body = await getJson({
    url: `${job.agentBase}/v0/agents/${job.agentId}`,
    headers: basic(job.agentToken),
    fetchImpl: job.fetchImpl,
  });
  return { status: mapAgentStatus(body.status), last_activity_at: String(body.updatedAt || body.createdAt || '') };
}

async function readPullRequest(job) {
  if (!job.forgeToken) return mapPrState(null);
  const number = Number(job.row.pr || 0);
  if (number) return mapPrState(await forgeGet({ url: forgeUrl(job.target, `/pulls/${number}`), token: job.forgeToken, fetchImpl: job.fetchImpl }));
  if (!job.row.branch) return mapPrState(null);
  const head = `${job.target.owner}:${encodeURIComponent(job.row.branch)}`;
  const list = await forgeGet({ url: forgeUrl(job.target, `/pulls?head=${head}&state=all`), token: job.forgeToken, fetchImpl: job.fetchImpl });
  return mapPrState(Array.isArray(list) ? list[0] : null);
}

async function readBranchCommit(job) {
  if (!job.branch || !job.forgeToken) return '';
  return softStamp(() => loadCommitDate(job));
}

async function loadCommitDate(job) {
  const commit = await forgeGet({
    url: forgeUrl(job.target, `/commits/${encodeURIComponent(job.branch)}`),
    token: job.forgeToken,
    fetchImpl: job.fetchImpl,
  });
  return String(commit?.commit?.committer?.date || commit?.commit?.author?.date || '');
}

async function readChecks(job) {
  if (!job.branch || !job.forgeToken) return '';
  return softStamp(() => loadChecksUpdated(job));
}

async function loadChecksUpdated(job) {
  const runs = await forgeGet({
    url: forgeUrl(job.target, `/actions/runs?branch=${encodeURIComponent(job.branch)}&per_page=1`),
    token: job.forgeToken,
    fetchImpl: job.fetchImpl,
  });
  const run = Array.isArray(runs?.workflow_runs) ? runs.workflow_runs[0] : null;
  return String(run?.updated_at || run?.created_at || '');
}

async function softStamp(load) {
  try {
    return await load();
  } catch {
    return '';
  }
}

function headRef(pr) {
  return pr.head?.ref || '';
}

function statusJob(spec, env) {
  if (spec.provider !== CLOUD) throw new Error('unsupported status provider');
  return {
    agentToken: requireToken('AGENT_TOKEN', env),
    forgeToken: optionalToken('FORGE_TOKEN', env),
    agentBase: trimSlash(requireText(spec, 'api_base')),
    target: forgeTarget(spec),
  };
}

function trimSlash(value) {
  return value.replace(/\/+$/, '');
}

async function main() {
  const spec = adapterConfig({ name: 'status' });
  writeJson(await statusReport(readStdinJson({}), statusJob(spec, process.env)));
}

const CLOUD = 'cloud';
const MISSING = 'missing';
const HTTP_NOT_FOUND = 404;
const EMPTY_PR = { number: null, state: 'closed', updated_at: '', merged_at: '', branch: '' };
const RUNNING = ['RUNNING', 'CREATING', 'ACTIVE', 'QUEUED'];
const FINISHED = ['FINISHED', 'COMPLETED', 'IDLE'];
const ERRORED = ['ERROR', 'ERRORED', 'FAILED', 'EXPIRED', 'CANCELLED', 'CANCELED'];
const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
