import { basename } from 'node:path';
import { pickRoot } from '../lib/adapter-root.mjs';
import { isObject, jsonDumps } from '../lib/json-dir.mjs';

export const name = 'grok-bot';

const META = {
  confirmed: false,
  how: 'Grok Bot session export format is unconfirmed; bundled fixtures only',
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
    messages: typeof dump.messages === 'string' ? dump.messages : '',
  };
}
