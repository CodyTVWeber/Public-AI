import { makeFinding } from "./catalog.mjs";
import { WARN } from "./model.mjs";

const MIN_LINKS = 3;
const MIN_TRANSFORMS = 3;
const TRANSFORM = /\.\s*(?:map|mapNotNull|mapValues|mapKeys|flatMap|filter|filterNot|filterNotNull|filterIsInstance|associate|associateBy|associateWith|groupBy|distinct|distinctBy|sorted|sortedBy|sortedWith|sortedByDescending|reduce|fold|flatten|zip|partition|any|all|none|collect|stream|toList|toSet|toMap)\s*(?:<[^<>()]*>)?\s*[({]/g;
const BLOCK_OPEN = /\{\s*$/;
const BLOCK_CLOSE = /^\s*\}/;
const VERDICT = ["long-chain", WARN];
const SKIPPED_LANGUAGES = new Set(["shell"]);
const LINK = /[)\]}]\s*\??\.\s*[A-Za-z_]\w*\s*(?:<[^<>()]*>)?\s*[({]/g;
const CONTINUATION = /^\s*\??\.\s*[A-Za-z_]\w*\s*(?:<[^<>()]*>)?\s*[({]/;
const NON_CODE = /^\s*(?:import|package|using|from|#)\b/;

export function chainFindings(ctx) {
  const { src } = ctx;
  if (src.isTest || SKIPPED_LANGUAGES.has(src.lang)) return [];
  const findings = [];
  let number = 1;
  while (number < src.masked.length) {
    const text = src.masked[number];
    const { links, end } = NON_CODE.test(text) ? { links: 0, end: number } : runLinks(src.masked, number);
    const message = links >= MIN_LINKS ? links + 1 + " calls chained in one expression" : transformMessage(src.masked, number, end);
    if (message && ctx.change.touches(number, end)) findings.push(makeFinding([src.path, number], VERDICT, message));
    number = end + 1;
  }
  return findings;
}

function transformMessage(masked, head, end) {
  const transforms = masked.slice(head, end + 1).reduce((sum, text) => sum + countOf(text, TRANSFORM), 0);
  if (transforms < MIN_TRANSFORMS || isSoleStatement(masked, head, end)) return "";
  return transforms + " transform calls chained inside a larger function";
}

function isSoleStatement(masked, head, end) {
  if (/\b(?:fun|function|def)\b/.test(masked[head])) return true;
  const before = neighbour(masked, head, -1);
  const after = neighbour(masked, end, 1);
  return BLOCK_OPEN.test(before) && BLOCK_CLOSE.test(after);
}

function neighbour(masked, from, step) {
  let at = from + step;
  while (at > 0 && at < masked.length && masked[at].trim() === "") at += step;
  return masked[at] ?? "";
}

function countOf(text, pattern) {
  return (text.match(pattern) || []).length;
}

function runLinks(masked, head) {
  let links = linksIn(masked[head]);
  let end = head;
  while (end + 1 < masked.length && CONTINUATION.test(masked[end + 1])) {
    end += 1;
    links += 1 + linksIn(masked[end]);
  }
  return { links, end };
}

function linksIn(text) {
  return (text.match(LINK) || []).length;
}
