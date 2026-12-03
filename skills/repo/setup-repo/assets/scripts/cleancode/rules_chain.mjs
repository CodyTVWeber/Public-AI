import { makeFinding } from "./catalog.mjs";
import { WARN } from "./model.mjs";

const MIN_LINKS = 3;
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
    if (links >= MIN_LINKS && ctx.change.touches(number, end)) {
      findings.push(makeFinding([src.path, number], VERDICT, links + 1 + " calls chained in one expression"));
    }
    number = end + 1;
  }
  return findings;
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
