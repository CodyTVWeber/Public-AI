#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { adapterConfig, requireText } from './lib/config.mjs';
import { basic, postJson } from './lib/http.mjs';
import { readStdinJson, requireToken, writeJson } from './lib/io.mjs';

export async function sendFollowup(row, job) {
  const agentId = String(row.agent_id || '').trim();
  if (!agentId) return {};
  await postJson({
    url: `${job.apiBase}/v0/agents/${agentId}/followup`,
    body: { prompt: { text: followupText(row) } },
    headers: basic(job.token),
    fetchImpl: job.fetchImpl,
  });
  return {};
}

export function followupText(row) {
  const fingerprint = String(row.fingerprint || '').trim();
  if (!fingerprint) return DEFAULT_FOLLOWUP;
  return `${DEFAULT_FOLLOWUP} Fingerprint ${fingerprint}.`;
}

function followupJob(spec, env) {
  if (spec.provider !== CLOUD) throw new Error('unsupported followup provider');
  return { token: requireToken('AGENT_TOKEN', env), apiBase: trimSlash(requireText(spec, 'api_base')) };
}

function trimSlash(value) {
  return value.replace(/\/+$/, '');
}

async function main() {
  const spec = adapterConfig({ name: 'followup' });
  writeJson(await sendFollowup(readStdinJson({}), followupJob(spec, process.env)));
}

const CLOUD = 'cloud';
const DEFAULT_FOLLOWUP = 'The finding recurred. Continue align-to-monitor for this fingerprint only. Do not merge.';
const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
