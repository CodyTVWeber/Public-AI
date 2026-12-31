#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { adapterConfig, requireList, requireText } from './lib/config.mjs';
import { bearer, getJson } from './lib/http.mjs';
import { requireToken, writeLines } from './lib/io.mjs';

export async function changedTasks(job) {
  const rows = [];
  for (const project of job.projects) {
    const tasks = await projectTasks({ ...job, project });
    for (const task of tasks) rows.push(signalFromTask(task, job.workspace));
  }
  return dedupeBySourceId(rows);
}

export function signalFromTask(task, workspace) {
  const id = String(task.gid || '');
  const title = String(task.name || '').trim() || `task ${id}`;
  return {
    source: 'tracker',
    kind: 'feature',
    title,
    summary: String(task.notes || title).trim().slice(0, SUMMARY_MAX),
    refs: task.permalink_url ? [String(task.permalink_url)] : [],
    tier: 'pull',
    source_id: id,
    occurred_at: String(task.modified_at || ''),
    actual: task.completed ? 'completed' : 'open',
    context: `workspace ${workspace}`,
  };
}

async function projectTasks(job) {
  const url = new URL(`${job.apiBase}/projects/${job.project}/tasks`);
  url.searchParams.set('opt_fields', OPT_FIELDS);
  if (job.since) url.searchParams.set('modified_since', job.since);
  const body = await getJson({ url, headers: bearer(job.token), fetchImpl: job.fetchImpl });
  return Array.isArray(body.data) ? body.data : [];
}

function dedupeBySourceId(rows) {
  const seen = new Set();
  return rows.filter((row) => keepFirst(seen, row.source_id));
}

function keepFirst(seen, id) {
  if (seen.has(id)) return false;
  seen.add(id);
  return true;
}

function trackerJob(spec, env, fetchImpl) {
  if (spec.provider !== WORKSPACE) throw new Error('unsupported tracker provider');
  return {
    token: requireToken('TRACKER_TOKEN', env),
    since: String(env.FACTORY_SINCE || '').trim(),
    apiBase: trimSlash(requireText(spec, 'api_base')),
    workspace: requireText(spec, 'workspace'),
    projects: requireList(spec, 'projects'),
    fetchImpl,
  };
}

function trimSlash(value) {
  return value.replace(/\/+$/, '');
}

async function main() {
  const spec = adapterConfig({ name: 'tracker' });
  writeLines(await changedTasks(trackerJob(spec, process.env)));
}

const WORKSPACE = 'workspace';
const OPT_FIELDS = 'gid,name,modified_at,permalink_url,completed,notes';
const SUMMARY_MAX = 280;
const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
