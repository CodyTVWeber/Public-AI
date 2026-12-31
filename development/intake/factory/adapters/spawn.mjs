#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { adapterConfig, requireText } from './lib/config.mjs';
import { basic, postJson } from './lib/http.mjs';
import { readStdinJson, requireToken, writeJson } from './lib/io.mjs';

export async function launchAgent(input, job) {
  const created = await postJson({
    url: `${job.apiBase}/v1/agents`,
    body: spawnBody(input, job),
    headers: basic(job.token),
    fetchImpl: job.fetchImpl,
  });
  return { agent_id: agentIdOf(created), branch: branchOf(created, input.branch) };
}

export function spawnBody(input, job) {
  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new Error('prompt is required');
  const target = { autoCreatePr: true };
  if (input.branch) target.branchName = String(input.branch);
  return { prompt: { text: prompt }, model: modelOf(job), source: sourceOf(input, job), target };
}

function modelOf(job) {
  const model = { id: job.model };
  if (job.fast === false) model.params = [{ id: 'fast', value: 'false' }];
  return model;
}

function sourceOf(input, job) {
  const source = { repository: job.repository, ref: job.ref };
  if (input.pr) source.prUrl = `${job.repository}/pull/${input.pr}`;
  return source;
}

function agentIdOf(created) {
  return String(created?.agent?.id || created?.id || '');
}

function branchOf(created, fallback) {
  const target = created?.agent?.target || created?.target;
  return String(target?.branchName || fallback || '');
}

function spawnJob(spec, env) {
  if (spec.provider !== CLOUD) throw new Error('unsupported spawn provider');
  return {
    token: requireToken('AGENT_TOKEN', env),
    apiBase: trimSlash(requireText(spec, 'api_base')),
    repository: requireText(spec, 'repository'),
    ref: String(spec.ref || DEFAULT_REF),
    model: requireText(spec, 'model'),
    fast: spec.fast,
  };
}

function trimSlash(value) {
  return value.replace(/\/+$/, '');
}

async function main() {
  const spec = adapterConfig({ name: 'spawn' });
  const started = await launchAgent(readStdinJson({}), spawnJob(spec, process.env));
  if (!started.agent_id) throw new Error('spawn returned no agent_id');
  writeJson(started);
}

const CLOUD = 'cloud';
const DEFAULT_REF = 'main';
const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
