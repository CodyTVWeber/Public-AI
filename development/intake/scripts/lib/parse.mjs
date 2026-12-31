import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { append, queuePath, signal, sourceId } from '../../signal.mjs';
import { parseRow, text } from './jsonl.mjs';
import { readInput } from './read-input.mjs';
import { writeUnparsed } from './unparsed.mjs';

export function runParser(source, argv) {
  const rule = ruleOf(source);
  if (!rule) process.exit(EXIT_USAGE);
  const opts = parseArgs(argv, rule);
  if (opts.help) {
    console.log(rule.help);
    process.exit(EXIT_OK);
  }
  if (opts.bad) process.exit(EXIT_USAGE);
  runJob(jobOf({ source, rule, opts }), opts);
}

export function ruleOf(source) {
  return RULES[source] || null;
}

export function admitLine(line, job) {
  return admitRaw(line, job);
}

function runJob(job, opts) {
  for (const line of readInput(opts).split('\n')) publish(admitRaw(line, job), job);
}

function jobOf(parts) {
  const job = { rule: parts.rule, source: parts.source, root: parts.opts.root, outDir: parts.opts.out };
  if (parts.rule.needsConfig) job.config = loadConfig(parts.opts.config ?? defaultLogConfig());
  return job;
}

function admitRaw(line, job) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const row = parseRow(trimmed);
  if (!row) {
    writeUnparsed({ root: job.root, source: job.source, item: trimmed });
    return null;
  }
  return admitRow(row, job);
}

function admitRow(row, job) {
  const verdict = job.rule.verdict(row, job);
  if (verdict === SKIP) return null;
  if (verdict === UNPARSED) {
    writeUnparsed({ root: job.root, source: job.source, item: row });
    return null;
  }
  return job.rule.fields(row, job);
}

function publish(fields, job) {
  if (!fields) return;
  const body = signal(fields);
  append(queuePath(job.root), body);
  process.stdout.write(`${JSON.stringify(body)}\n`);
  writeOutFile(body, job);
}

function writeOutFile(body, job) {
  if (!job.outDir) return;
  mkdirSync(job.outDir, { recursive: true });
  writeFileSync(join(job.outDir, `signal-${body.payload.source_id}.json`), JSON.stringify(body));
}

function parseArgs(argv, rule) {
  const opts = {};
  const extra = rule.flags || [];
  for (let i = 0; i < argv.length; i++) i = fillArg({ opts, argv, i, extra });
  return opts;
}

function fillArg(ctx) {
  const arg = ctx.argv[ctx.i];
  if (arg === '-h' || arg === '--help') {
    ctx.opts.help = true;
    return ctx.i;
  }
  const taken = fillFlag(ctx, arg);
  if (taken >= 0) return taken;
  ctx.opts.bad = true;
  return ctx.i;
}

function fillFlag(ctx, arg) {
  if (arg === '--input') return assignOpt(ctx, 'input');
  if (arg === '--root') return assignOpt(ctx, 'root');
  if (arg === '--cursor') return assignOpt(ctx, 'cursor');
  if (ctx.extra.includes(FLAG_CONFIG) && arg === `--${FLAG_CONFIG}`) return assignOpt(ctx, FLAG_CONFIG);
  if (ctx.extra.includes(FLAG_OUT) && arg === `--${FLAG_OUT}`) return assignOpt(ctx, FLAG_OUT);
  return -1;
}

function assignOpt(ctx, key) {
  if (!ctx.argv[ctx.i + 1]) return -1;
  ctx.opts[key] = ctx.argv[ctx.i + 1];
  return ctx.i + 1;
}

function loadConfig(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function defaultLogConfig() {
  return join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'intake-logs', 'pattern.json');
}

function bugFields(row) {
  const title = text(row.title);
  const actual = text(row.actual);
  return {
    source: 'bug-form',
    source_id: sourceId([title, actual]),
    kind: 'bug',
    title,
    summary: actual,
    greenfield: row.greenfield === true,
    expected: text(row.expected),
    actual,
    desired: text(row.desired),
    context: text(row.steps),
    occurred_at: text(row.occurred_at),
    tier: 'parse',
  };
}

function ciFields(row) {
  const title = text(row.name);
  const actual = text(row.log_tail);
  return {
    source: 'ci',
    source_id: sourceId([title, actual]),
    kind: 'bug',
    title,
    summary: actual,
    actual,
    occurred_at: text(row.occurred_at),
    tier: 'parse',
  };
}

function logFields(row, job) {
  const message = row.message;
  const service = typeof row.service === 'string' ? row.service : '';
  return {
    source: 'logs',
    source_id: sourceId([row.level, message, service]),
    kind: 'bug',
    title: service ? `${service}: ${message}` : message,
    summary: message,
    actual: message,
    context: `level=${row.level}\nservice=${service}`,
    raw_ref: `message~${job.config.message}`,
    tier: 'parse',
  };
}

function bugVerdict(row) {
  return text(row.title) && text(row.actual) ? ADMIT : UNPARSED;
}

function ciVerdict(row) {
  if (row.conclusion !== FAILURE) return SKIP;
  return text(row.name) ? ADMIT : UNPARSED;
}

function logVerdict(row, job) {
  if (row.level !== job.config.level) return SKIP;
  if (typeof row.message !== 'string') return SKIP;
  if (!row.message.includes(job.config.message)) return SKIP;
  return ADMIT;
}

const EXIT_OK = 0;
const EXIT_USAGE = 2;
const SKIP = 'skip';
const UNPARSED = 'unparsed';
const ADMIT = 'admit';
const FAILURE = 'failure';
const FLAG_CONFIG = 'config';
const FLAG_OUT = 'out';

const RULES = {
  'bug-form': {
    help: 'Usage: intake-bug.mjs [--input FILE] [--root DIR] [--cursor POS]',
    verdict: bugVerdict,
    fields: bugFields,
  },
  ci: {
    help: 'Usage: intake-ci.mjs [--input FILE] [--root DIR] [--cursor POS]',
    verdict: ciVerdict,
    fields: ciFields,
  },
  logs: {
    help: 'Usage: intake-log.mjs [--config FILE] [--input FILE] [--out DIR] [--root DIR] [--cursor POS]',
    flags: [FLAG_CONFIG, FLAG_OUT],
    needsConfig: true,
    verdict: logVerdict,
    fields: logFields,
  },
};
