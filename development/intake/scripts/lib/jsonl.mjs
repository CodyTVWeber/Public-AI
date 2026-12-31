import { readInput } from './read-input.mjs';
import { writeUnparsed } from './unparsed.mjs';

export function runJsonl(argv, job) {
  const opts = parseInputArgs(argv);
  if (opts.help) {
    console.log(job.help);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  for (const line of readInput(opts).split('\n')) emit(admitOrSkip({ line, opts, job }));
}

export function parseInputArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if (arg === '--cursor' && argv[i + 1]) opts.cursor = argv[++i];
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

export function emit(row) {
  if (row) process.stdout.write(`${JSON.stringify(row)}\n`);
}

export function parseRow(trimmed) {
  if (!trimmed) return null;
  return parseJsonObject(trimmed);
}

export function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function admitOrSkip(ctx) {
  const trimmed = ctx.line.trim();
  if (!trimmed) return null;
  if (!parseJsonObject(trimmed)) {
    if (ctx.job.source) writeUnparsed({ root: ctx.opts.root, source: ctx.job.source, item: trimmed });
    return null;
  }
  return ctx.job.admit(ctx.line, ctx.opts);
}

function parseJsonObject(trimmed) {
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}
