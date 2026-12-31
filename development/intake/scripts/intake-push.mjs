#!/usr/bin/env node
import { createHmac, timingSafeEqual } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { intakeRoot } from './lib/unparsed.mjs';

const HELP = 'Usage: intake-push.mjs --source NAME --secret-env VAR --signature HEX [--root DIR]';
const STATUS_OK = 200;
const STATUS_UNAUTHORIZED = 401;

export function handlePush(job) {
  const secret = process.env[job.secretEnv];
  if (!secret || !job.signature || !signatureMatches(job, secret)) {
    return { ok: false, status: STATUS_UNAUTHORIZED };
  }
  appendSpool(job);
  return { ok: true, status: STATUS_OK };
}

export function signatureMatches(job, secret) {
  const expected = createHmac('sha256', secret).update(job.body).digest('hex');
  const got = String(job.signature).replace(/^sha256=/i, '');
  if (got.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(got, 'utf8'), Buffer.from(expected, 'utf8'));
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad || !opts.source || !opts.secretEnv || !opts.signature) process.exit(2);
  finishPush(opts);
}

function finishPush(opts) {
  const result = handlePush({
    source: opts.source,
    secretEnv: opts.secretEnv,
    signature: opts.signature,
    root: opts.root,
    body: readBody(),
  });
  if (!result.ok) {
    process.stderr.write('intake-push: signature\n');
    process.exit(1);
  }
  process.stdout.write('{"ok":true}\n');
}

function appendSpool(job) {
  const dir = join(intakeRoot(job.root), 'spool');
  mkdirSync(dir, { recursive: true });
  const line = job.body.endsWith('\n') ? job.body : `${job.body}\n`;
  appendFileSync(join(dir, `${job.source}.jsonl`), line);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--source' && argv[i + 1]) opts.source = argv[++i];
    else if (arg === '--secret-env' && argv[i + 1]) opts.secretEnv = argv[++i];
    else if (arg === '--signature' && argv[i + 1]) opts.signature = argv[++i];
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

function readBody() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
