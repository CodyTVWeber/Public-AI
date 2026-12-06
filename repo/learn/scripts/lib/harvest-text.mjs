import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const harvest = join(dirname(fileURLToPath(import.meta.url)), '..', 'harvest.mjs');

export function harvestText(messages) {
  const result = spawnSync('node', [harvest], { input: messages, encoding: 'utf8' });
  if (result.status !== 0) return [];
  return result.stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line));
}