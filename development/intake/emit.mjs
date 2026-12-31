import { parseJson } from '../../shared/parse-json.mjs';
import { append, queuePath, signal } from './signal.mjs';

export function parseEmitArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

export function parseJsonObject(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  const row = parseJson(trimmed);
  return row && typeof row === 'object' && !Array.isArray(row) ? row : null;
}

export function writeSignal(root, fields) {
  return append(queuePath(root), signal(fields));
}

export function printSignal(stored) {
  if (stored.ok) process.stdout.write(`${JSON.stringify(stored.row)}\n`);
  return stored;
}
