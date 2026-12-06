import { readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { pickRoot } from '../lib/adapter-root.mjs';

export const name = 'chat-transcript';

const META = {
  confirmed: true,
  how: 'Directory of *.jsonl files; one exported session per file',
  live: false,
};

export function access() {
  return { ...META };
}

export function load({ dir, fixturesDir }) {
  const root = pickRoot(dir, fixturesDir);
  if (!root) return [];
  return readdirSync(root)
    .filter((entry) => entry.endsWith('.jsonl'))
    .map((entry) => envelope(join(root, entry), entry));
}

function envelope(path, entry) {
  return {
    source: name,
    source_id: basename(entry, '.jsonl'),
    occurred_at: '',
    raw_ref: path,
    access: { ...META },
    messages: readFileSync(path, 'utf8'),
  };
}