import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseJson } from '../../../../shared/parse-json.mjs';

export function jsonDumps(root) {
  if (!root) return [];
  const rows = [];
  for (const entry of readdirSync(root)) {
    if (!entry.endsWith('.json')) continue;
    const path = join(root, entry);
    rows.push({ path, entry, dump: parseJson(readFileSync(path, 'utf8')) });
  }
  return rows;
}

export function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
