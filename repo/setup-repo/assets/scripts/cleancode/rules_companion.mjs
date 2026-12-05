import { makeFinding } from "./catalog.mjs";
import { WARN } from "./model.mjs";
import { indentWidth, sameBlock } from "./rules_order_span.mjs";

const ORDER = ["function-order", WARN];
const COMPANION = /^\s*(?:(?:private|internal|public)\s+)?companion\s+object\b/;

export function companionFindings(ctx) {
  const { src } = ctx;
  if (src.lang !== "kotlin") return [];
  const findings = [];
  for (let number = 1; number < src.masked.length; number++) {
    if (!COMPANION.test(src.masked[number])) continue;
    const end = blockEnd(src.masked, number);
    const user = laterMember(src, { start: number, end });
    if (user && ctx.change.touches(number, end)) findings.push(finding(src, { number, user }));
  }
  return findings;
}

function finding(src, site) {
  const message = `companion object sits above ${site.user.name}(); definitions go below their usages`;
  return makeFinding([src.path, site.number], ORDER, message);
}

function laterMember(src, block) {
  const pair = (func) => ({ left: { start: block.start }, right: func });
  return src.structure.functions.find((func) => func.start > block.end
    && indentWidth(src.masked[func.start]) === indentWidth(src.masked[block.start])
    && sameBlock(src, pair(func)));
}

function blockEnd(masked, start) {
  let depth = 0;
  let opened = false;
  for (let number = start; number < masked.length; number++) {
    depth += braceDelta(masked[number]);
    opened = opened || masked[number].includes("{");
    if (opened && depth <= 0) return number;
  }
  return start;
}

function braceDelta(text) {
  return text.split("{").length - text.split("}").length;
}
