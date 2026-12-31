import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { append, queuePath, signal } from '../../signal.mjs';
import { parseRow } from './jsonl.mjs';
import { ADMIT, defaultLogConfig, FLAG_CONFIG, FLAG_OUT, RULES, SKIP, UNPARSED } from './parse-rules.mjs';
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
  if (verdict !== ADMIT) return null;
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

const EXIT_OK = 0;
const EXIT_USAGE = 2;
