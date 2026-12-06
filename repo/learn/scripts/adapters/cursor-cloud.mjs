import { readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { pickRoot } from '../lib/adapter-root.mjs';
import { parseJson } from '../../../../shared/parse-json.mjs';

export const name = 'cursor-cloud';

const META = {
  confirmed: true,
  how: 'Session dumps from MCP list-cloud-agents and batch-fetch-details under --dir; bare cron MCP is unconfirmed',
  live: false,
};

export function access() {
  return { ...META };
}

export function load({ dir, fixturesDir }) {
  const root = pickRoot(dir, fixturesDir);
  if (!root) return [];
  return readdirSync(root)
    .filter((entry) => entry.endsWith('.json'))
    .map((entry) => envelope(join(root, entry), parseJson(readFileSync(join(root, entry), 'utf8'))));
}

function envelope(path, dump) {
  return {
    source: name,
    source_id: String(dump.id ?? basename(path, '.json')),
    occurred_at: dump.createdAt ?? '',
    raw_ref: path,
    access: { ...META },
    messages: messagesOf(dump.transcript),
  };
}

function messagesOf(transcript) {
  if (typeof transcript === 'string') return transcript;
  if (!Array.isArray(transcript)) return '';
  return transcript.map((line) => JSON.stringify(line)).join('\n');
}