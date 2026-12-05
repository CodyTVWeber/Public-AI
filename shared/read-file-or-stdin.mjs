import { readFileSync } from 'node:fs';

export function readFileOrStdin(opts) {
  if (opts.file) return readFileSync(opts.file, 'utf8');
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}
