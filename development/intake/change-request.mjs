#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { parseJson } from '../../shared/parse-json.mjs';
import { readFileOrStdin } from '../../shared/read-file-or-stdin.mjs';
import { append, queuePath } from './signal.mjs';

export const YES = 'yes';
export const NO = 'no';
export const UNKNOWN = 'unknown';

const HELP =
  'Usage: change-request.mjs [FILE] [--root DIR] [--queue FILE] [--ai] [--why-no-script TEXT] [--text TEXT]\n' +
  'Admit only a codebase or AI-setup change request via signal append. Exit 0 on a clean drop; exit 2 on bad args; exit 1 on validate fail.';

export function emitChangeRequest(args) {
  const fields = args.fields || {};
  const options = args.options || {};
  const decision = isChangeRequest(textOf(fields, options));
  if (decision.verdict === NO) return skipped(decision);
  if (decision.verdict === UNKNOWN && options.ai !== true) {
    return { ...skipped(decision), needs_ai: true };
  }
  return store({ path: args.path, fields, decision, options });
}

export function isChangeRequest(text) {
  const body = normalize(text);
  if (!body) return decide(NO, 'empty');
  if (personalOnly(body)) return decide(NO, 'personal');
  if (codeAsk(body)) return decide(YES, 'code-or-ai-setup');
  return decide(UNKNOWN, 'no deterministic rule');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  runCli(opts);
}

function runCli(opts) {
  const result = emitChangeRequest({
    path: opts.queue || queuePath(opts.root),
    fields: parseJson(readFileOrStdin(opts)),
    options: { ai: opts.ai === true, why_no_script: opts.why, text: opts.text },
  });
  if (result.ok === false) {
    process.stderr.write(`change-request: ${(result.problems || []).join(',')}\n`);
    process.exit(1);
  }
  process.stdout.write(`${JSON.stringify(resultLine(result))}\n`);
}

function resultLine(result) {
  const out = {
    emitted: result.emitted === true,
    verdict: result.decision?.verdict,
    reason: result.decision?.reason,
  };
  if (result.needs_ai) out.needs_ai = true;
  if (result.fingerprint) out.fingerprint = result.fingerprint;
  return out;
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--ai') opts.ai = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--queue' && argv[i + 1]) opts.queue = argv[++i];
    else if (arg === '--why-no-script' && argv[i + 1]) opts.why = argv[++i];
    else if (arg === '--text' && argv[i + 1]) opts.text = argv[++i];
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}

function store(args) {
  const tier = tierFor(args.decision, args.fields);
  const why = args.options.why_no_script || args.decision.reason;
  const stored = append(args.path, withAiWhy({ fields: args.fields, tier, why }));
  return { ...stored, emitted: stored.ok, decision: args.decision };
}

function tierFor(decision, fields) {
  if (decision.verdict === YES) return fields.tier || 'parse';
  return 'ai';
}

function withAiWhy(args) {
  const fields = { ...args.fields, tier: args.tier };
  if (args.tier !== 'ai') return fields;
  const payload = { ...(fields.payload || {}) };
  if (!payload.why_no_script) payload.why_no_script = args.why;
  return { ...fields, payload };
}

function skipped(decision) {
  return { ok: true, emitted: false, decision };
}

function textOf(fields, options) {
  if (isText(options.text)) return options.text;
  return [fields.title, fields.summary, fields.desired, fields.actual]
    .filter(isText)
    .join('\n');
}

function personalOnly(body) {
  return PERSONAL.test(body) && !SETUP.test(body);
}

function codeAsk(body) {
  return SETUP.test(body) && CHANGE.test(body);
}

function normalize(text) {
  if (!isText(text)) return '';
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function decide(verdict, reason) {
  return { verdict, reason };
}

function isText(value) {
  return typeof value === 'string';
}

const SETUP =
  /\b(skill|skills|script|scripts|hook|hooks|agents\.md|skill\.md|pipeline|intake|repo|adapter|adapters|test|tests|schema|rule|rules)\b|\.mjs\b|\.ai\/|\b(shared|development|life|repo|writing|engineering)\/[\w./-]+/i;

const CHANGE =
  /\b(should|must|needs? to|please|add|fix|update|change|implement|improve|refactor|rename|delete|remove|support|handle|require|block)\b/i;

const PERSONAL =
  /\b(reply to|unflag|dentist|grocery|invoice|lunch invite|rsvp|appointment|calendar invite|pay the)\b/i;

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
