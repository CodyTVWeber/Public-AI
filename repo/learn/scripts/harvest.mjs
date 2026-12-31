#!/usr/bin/env node
import { parseFileArgs } from '../../../shared/parse-file-args.mjs';
import { parseJson } from '../../../shared/parse-json.mjs';
import { readFileOrStdin } from '../../../shared/read-file-or-stdin.mjs';
import { skipTurn } from './lib/skip-turn.mjs';

const HELP = `Usage: harvest.mjs [FILE]   (JSONL transcript; stdin when FILE is omitted)
Prints one JSON line per candidate signal: {turn, role, kind, excerpt}.
Kinds: denied, error, hook, correction, disagreement, rework, preference, frustration.
Skips non-human turns (system tags, automation origin, known scheduled prompts).
Exit: 0 ok (zero or more hits), 2 usage`;

const EXCERPT_MAX = 240;
const STRING = 'string';
const TOOL_RESULT = 'tool_result';

const TOOL_KINDS = [
  ['denied', /doesn't want to proceed|permission (was )?denied|rejected|not allowed|blocked by/i],
  ['hook', /hook\b.*(fail|block|error|denied)|(pre-commit|pre-push|commit-msg)\b/i],
];

const USER_KINDS = [
  ['correction', /^(no\b|nope|wrong|that's not|not what|actually\b|instead\b|undo\b|revert\b)/i],
  ['disagreement', /\b(i disagree|you misunderstood|not what i meant)\b/i],
  ['rework', /\b(do it again|try again)\b/i],
  ['frustration', /\b(you did this again|still (wrong|broken|failing)|every time|keep (doing|missing)|why did you|work harder|come on)\b/i],
  ['preference', /\b(from now on|prefer\b|don't ever|going forward|always (do|use|fetch|run|prefer)|never (do|use|put|run))\b/i],
];

function main() {
  const opts = parseFileArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const lines = readFileOrStdin(opts).split('\n');
  lines.forEach((line, index) => emitHits(parseJson(line), index + 1));
}

function emitHits(entry, turn) {
  const message = messageOf(entry);
  const role = message.role || entry?.type || 'unknown';
  for (const part of parts(message.content)) {
    for (const kind of kindsFor({ entry, role, part })) {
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

function kindsFor({ entry, role, part }) {
  if (part.type === TOOL_RESULT) return toolKinds(part);
  if (role !== 'user' || part.type !== 'text') return [];
  if (skipTurn(entry, part.text)) return [];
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
