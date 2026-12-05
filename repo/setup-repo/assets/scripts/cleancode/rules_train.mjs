import { makeFinding } from "./catalog.mjs";
import { WARN } from "./model.mjs";

const HOPS = 3;
const VERDICT = ["train-wreck", WARN];
const SKIPPED = new Set(["shell"]);
const NON_CODE = /^\s*(?:import|package|using|from|#)\b/;
const CONTINUATION = /^\s*\??\./;
const HOP = /\??\.\s*([A-Za-z_]\w*)\s*(?:<[^<>()]*>\s*)?/g;
const PACKAGE_SEG = /^[a-z][a-z0-9]*$/;
const PASCAL = /^[A-Z]/;
const CALL = /^\s*\(/;
const EMPTY_CALL = /^\(\s*\)/;

export function trainFindings(ctx) {
  const { src } = ctx;
  if (src.isTest || SKIPPED.has(src.lang)) return [];
  const findings = [];
  let number = 1;
  while (number < src.masked.length) {
    const end = chainEnd(src.masked, number);
    const site = { number, end, hops: chainHops(src.masked, { head: number, end }) };
    if (site.hops >= HOPS && ctx.change.touches(number, end)) findings.push(finding(src, site));
    number = end + 1;
  }
  return findings;
}

function finding(src, site) {
  return makeFinding([src.path, site.number], VERDICT, site.hops + " member hops; ask the nearest object");
}

function chainEnd(masked, head) {
  let end = head;
  if (NON_CODE.test(masked[head])) return end;
  while (end + 1 < masked.length && CONTINUATION.test(masked[end + 1])) end += 1;
  return end;
}

function chainHops(masked, span) {
  if (NON_CODE.test(masked[span.head])) return 0;
  let best = 0;
  const text = masked.slice(span.head, span.end + 1).join("\n");
  for (const part of text.split(";")) best = Math.max(best, walk(part));
  return best;
}

function walk(text) {
  let state = fresh(0, 0);
  for (const found of text.matchAll(HOP)) {
    state = nextState(state, { text, index: found.index, end: found.index + found[0].length, name: found[1] });
  }
  return Math.max(state.best, score(state));
}

function nextState(state, step) {
  const gap = step.text.slice(state.cursor, step.index);
  const best = breaks(gap) ? Math.max(state.best, score(state)) : state.best;
  const kept = breaks(gap) ? fresh(best, step.end) : { ...state, best };
  const after = step.text.slice(step.end);
  if (!isWalk(after)) return fresh(Math.max(kept.best, score(kept)), step.end);
  const call = CALL.test(after);
  return {
    best: kept.best,
    hops: kept.hops + 1,
    call: kept.call || call,
    packageOnly: kept.packageOnly && PACKAGE_SEG.test(step.name),
    pascalTail: PASCAL.test(step.name) && kept.packageOnly && !call,
    cursor: step.end,
  };
}

function fresh(best, cursor) {
  return { best, hops: 0, call: false, packageOnly: true, pascalTail: false, cursor };
}

function score(state) {
  if (state.hops === 0 || (state.pascalTail && !state.call)) return 0;
  return state.hops;
}

function isWalk(after) {
  const trimmed = after.trimStart();
  return !trimmed.startsWith("(") || EMPTY_CALL.test(trimmed);
}

function breaks(gap) {
  return gap.replace(/\(\s*\)/g, "").replace(/\[[^\[\]]*\]/g, "").trim() !== "";
}
