import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export function writeUnparsed(job) {
  const dir = join(intakeRoot(job.root), 'unparsed');
  mkdirSync(dir, { recursive: true });
  const line = typeof job.item === 'string' ? job.item : JSON.stringify(job.item);
  appendFileSync(join(dir, `${job.source}.jsonl`), line.endsWith('\n') ? line : `${line}\n`);
}

export function intakeRoot(root) {
  return join(root || '.', '.ai', 'intake');
}
