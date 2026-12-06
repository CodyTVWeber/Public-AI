import { basename } from 'node:path';
import { pickRoot } from '../lib/adapter-root.mjs';
import { jsonDumps } from '../lib/json-dir.mjs';

export const name = 'cursor-pr';

const META = {
  confirmed: true,
  how: 'gh api pull request review comments dumped as JSON arrays under --dir',
  live: false,
};

export function access() {
  return { ...META };
}

export function load({ dir, fixturesDir }) {
  const rows = [];
  for (const file of jsonDumps(pickRoot(dir, fixturesDir))) {
    rows.push(envelope(file));
  }
  return rows;
}

function envelope(file) {
  const list = Array.isArray(file.dump) ? file.dump : [];
  return {
    source: name,
    source_id: basename(file.entry, '.json'),
    occurred_at: list[0]?.created_at ?? '',
    raw_ref: file.path,
    access: { ...META },
    messages: list.map(commentLine).join('\n'),
  };
}

function commentLine(row) {
  const text = typeof row.body === 'string' ? row.body : '';
  return JSON.stringify({
    type: 'user',
    message: { role: 'user', content: [{ type: 'text', text }] },
  });
}
