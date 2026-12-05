#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const HELP = `Usage: harvest.mjs [FILE]   (JSONL transcript; stdin when FILE is omitted)
Prints one JSON line per candidate signal: {turn, role, kind, excerpt}.
Kinds: denied, error, hook, correction, preference, frustration.
Exit: 0 ok (zero or more hits), 2 usage`;

const EXCERPT_MAX = 240;
const STRING = 'string';
const TOOL_RESULT = 'tool_result';

const TOOL_KINDS = [
  ['denied', /doesn't want to proceed|permission (was )?denied|rejected|not allowed|blocked by/i],
  ['hook', /hook\b.*(fail|block|error|denied)|(pre-commit|pre-push|commit-msg)\b/i],
];

const USER_KINDS = [
  ['correction', /^(no\b|nope|wrong|that's not|not what|actually\b|instead\b|stop\b|undo|revert)/i],
  ['frustration', /\b(again|still|every time|keep (doing|missing)|why did you|work harder|come on)\b/i],
  ['preference', /\b(always|never|from now on|prefer|don't ever|going forward)\b/i],
];

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const lines = readInput(opts).split('\n');
  lines.forEach((line, index) => emitHits(parseJson(line), index + 1));
}

function parseArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}

function readInput(opts) {
  if (opts.file) return readFileSync(opts.file, 'utf8');
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function emitHits(entry, turn) {
  const message = messageOf(entry);
  const role = message.role || entry?.type || 'unknown';
  for (const part of parts(message.content)) {
    for (const kind of kindsFor(role, part)) {
      process.stdout.write(`${JSON.stringify({ turn, role, kind, excerpt: clip(part.text) })}\n`);
    }
  }
}

function messageOf(entry) {
  if (!entry || typeof entry !== 'object') return {};
  return entry.message || entry;
}

function parts(content) {
  if (typeof content === STRING) return [{ type: 'text', text: content }];
  if (!Array.isArray(content)) return [];
  return content.map(toPart).filter((part) => part.text);
}

function toPart(block) {
  if (block?.type === TOOL_RESULT) {
    return { type: TOOL_RESULT, text: flatten(block.content), isError: block.is_error === true };
  }
  return { type: block?.type || 'text', text: typeof block?.text === STRING ? block.text : '' };
}

function flatten(content) {
  if (typeof content === STRING) return content;
  if (!Array.isArray(content)) return '';
  return content.map((item) => (typeof item?.text === STRING ? item.text : '')).join(' ');
}

function kindsFor(role, part) {
  if (part.type === TOOL_RESULT) return toolKinds(part);
  if (role !== 'user' || part.type !== 'text') return [];
  return matching(USER_KINDS, part.text.trim());
}

function toolKinds(part) {
  const kinds = matching(TOOL_KINDS, part.text);
  if (part.isError && !kinds.includes('denied')) kinds.push('error');
  return kinds;
}

function matching(table, text) {
  return table.filter(([, pattern]) => pattern.test(text)).map(([kind]) => kind);
}

function clip(text) {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > EXCERPT_MAX ? `${flat.slice(0, EXCERPT_MAX)}...` : flat;
}

main();
