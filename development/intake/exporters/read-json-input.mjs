import { readFileSync } from 'node:fs';

export function readJsonInput(argv, fallback) {
  return JSON.parse(rawInput(argv) || fallback);
}

function rawInput(argv) {
  const path = argv.find((arg, i) => argv[i - 1] === '--input');
  if (path) return readFileSync(path, 'utf8');
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}
