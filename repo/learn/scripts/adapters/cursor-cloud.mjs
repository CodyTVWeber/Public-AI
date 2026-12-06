import { basename } from 'node:path';
import { pickRoot } from '../lib/adapter-root.mjs';
import { isObject, jsonDumps } from '../lib/json-dir.mjs';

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
  const rows = [];
  for (const file of jsonDumps(pickRoot(dir, fixturesDir))) {
    const item = envelope(file.path, file.dump);
    if (item) rows.push(item);
  }
  return rows;
}

function envelope(path, dump) {
  return isObject(dump) ? record(path, dump) : null;
}

function record(path, dump) {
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
