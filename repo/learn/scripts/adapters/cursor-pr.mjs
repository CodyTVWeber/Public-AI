import { readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { pickRoot } from '../lib/adapter-root.mjs';
import { parseJson } from '../../../../shared/parse-json.mjs';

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
  const root = pickRoot(dir, fixturesDir);
  if (!root) return [];
  return readdirSync(root)
    .filter((entry) => entry.endsWith('.json'))
    .map((entry) => {
      const path = join(root, entry);
      return envelope({ path, entry, rows: parseJson(readFileSync(path, 'utf8')) });
    });
}

function envelope(job) {
  const list = Array.isArray(job.rows) ? job.rows : [];
  return {
    source: name,
    source_id: basename(job.entry, '.json'),
    occurred_at: list[0]?.created_at ?? '',
    raw_ref: job.path,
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