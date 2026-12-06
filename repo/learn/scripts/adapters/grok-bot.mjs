import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { parseJson } from '../../../../shared/parse-json.mjs';

export const name = 'grok-bot';

const META = {
  confirmed: false,
  how: 'Grok Bot session export format is unconfirmed; use bundled fixtures until access is confirmed',
  live: false,
};

export function access() {
  return { ...META };
}

export function load({ dir, fixturesDir }) {
  const root = dir && existsSync(dir) ? dir : fixturesDir;
  if (!root || !existsSync(root)) return [];
  return readdirSync(root)
    .filter((entry) => entry.endsWith('.json'))
    .map((entry) => {
      const path = join(root, entry);
      return envelope({ path, entry, dump: parseJson(readFileSync(path, 'utf8')) });
    });
}

function envelope(job) {
  return {
    source: name,
    source_id: String(job.dump.id ?? basename(job.entry, '.json')),
    occurred_at: job.dump.createdAt ?? '',
    raw_ref: job.path,
    access: { ...META },
    messages: typeof job.dump.messages === 'string' ? job.dump.messages : '',
  };
}