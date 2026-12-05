import { makeFinding } from "./catalog.mjs";
import { WARN, escapeRegExp } from "./model.mjs";

const VERDICT = ["mutable-global", WARN];
const MODULE_LET = /^(?:export\s+)?(?:let|var)\s+([A-Za-z_$][\w$]*)\b/;
const FILE_VAR = /^(?:(?:public|private|internal|protected|open|override|final|lateinit)\s+)*var\s+([A-Za-z_]\w*)\b/;
const GLOBAL_STMT = /^\s*(global|nonlocal)\s+([A-Za-z_]\w*)/;
const JAVA_FIELD = /^\s*(?:(?:public|protected|private)\s+)?static\s+(?!final\b)(?:[\w.<>,\[\]?]+\s+)+\w+\s*$/;
const FILE_VAR_LANGS = new Set(["kotlin", "scala"]);
const FOR_LOOP = /\bfor\s*\(/;

export function globalFindings(ctx) {
  if (ctx.src.isTest) return [];
  return [...pythonGlobal(ctx), ...jsMutable(ctx), ...fileVar(ctx), ...javaStatic(ctx)];
}

function pythonGlobal(ctx) {
  const { src } = ctx;
  if (src.lang !== "python") return [];
  const findings = [];
  for (let number = 1; number < src.masked.length; number++) {
    const found = GLOBAL_STMT.exec(src.masked[number]);
    if (found && ctx.change.has(number)) findings.push(hit(ctx, { line: number, message: found[1] + " " + found[2] + " writes a shared cell" }));
  }
  return findings;
}

function jsMutable(ctx) {
  const { src } = ctx;
  if (src.lang !== "js") return [];
  const depth = braceDepths(src.masked);
  const findings = [];
  for (let number = 1; number < src.masked.length; number++) {
    const declared = moduleLet(src.masked, { line: number, depth: depth[number] });
    const write = declared ? laterWrite(src.masked, declared) : 0;
    if (write && (ctx.change.has(number) || ctx.change.has(write))) {
      findings.push(hit(ctx, { line: write, message: declared.name + " is a module binding other code assigns" }));
    }
  }
  return findings;
}

function fileVar(ctx) {
  const { src } = ctx;
  if (!FILE_VAR_LANGS.has(src.lang)) return [];
  const depth = braceDepths(src.masked);
  const findings = [];
  for (let number = 1; number < src.masked.length; number++) {
    if (depth[number] !== 0 || !ctx.change.has(number)) continue;
    const found = FILE_VAR.exec(src.masked[number].trim());
    if (found) findings.push(hit(ctx, { line: number, message: found[1] + " is a file-level var" }));
  }
  return findings;
}

function javaStatic(ctx) {
  const { src } = ctx;
  if (src.lang !== "java") return [];
  const findings = [];
  for (let number = 1; number < src.masked.length; number++) {
    if (ctx.change.has(number) && javaMutable(src.masked[number])) findings.push(hit(ctx, { line: number, message: "static field other code can assign" }));
  }
  return findings;
}

function hit(ctx, site) {
  return makeFinding([ctx.src.path, site.line], VERDICT, site.message);
}

function moduleLet(masked, place) {
  const text = masked[place.line];
  if (place.depth !== 0 || FOR_LOOP.test(text) || text.includes("{") || text.includes("[")) return null;
  const found = MODULE_LET.exec(text.trim());
  return found ? { name: found[1], line: place.line } : null;
}

function laterWrite(masked, declared) {
  const pattern = new RegExp("(?<![\\w.$])" + escapeRegExp(declared.name) + "\\s*(?:\\+\\+|--|[+\\-*/%|&^]?=(?!=))");
  for (let number = declared.line + 1; number < masked.length; number++) {
    if (pattern.test(masked[number])) return number;
  }
  return 0;
}

function javaMutable(text) {
  const head = text.split("=")[0];
  return !head.includes("(") && !/\bfinal\b/.test(head) && JAVA_FIELD.test(head);
}

function braceDepths(masked) {
  const depth = [0];
  let current = 0;
  for (let number = 1; number < masked.length; number++) {
    depth[number] = current;
    current = depthAfter(current, masked[number]);
  }
  return depth;
}

function depthAfter(depth, text) {
  let next = depth;
  for (const char of text) {
    if (char === "{") next += 1;
    else if (char === "}") next = Math.max(0, next - 1);
  }
  return next;
}
