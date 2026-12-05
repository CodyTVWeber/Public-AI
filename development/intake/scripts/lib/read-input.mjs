import { readFileSync } from 'node:fs';

export function readInput(opts) {
  if (opts.input) return readFileSync(opts.input, 'utf8');
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}
