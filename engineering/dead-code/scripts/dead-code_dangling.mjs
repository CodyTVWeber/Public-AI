import path from "node:path";
import { emit, existsTarget, extOf, isJs, readText, resolveImport, walkFiles } from "./dead-code_lib.mjs";

const GROUP = "dangling-ref";
const MD_LINK = /\]\(([^) ]+)\)/g;
const JS_REL = /(?:from\s+|require\s*\(|import\s*\()\s*['"](\.\.?\/[^'"]+)['"]/g;
const SH_SOURCE = /^\s*(?:source|\.)\s+['"](\.\.?\/[^'"]+)['"]/;

export function scanDangling(root) {
  let bad = 0;
  for (const rel of walkFiles(root)) {
    if (extOf(rel) === "md") bad |= flagMarkdown(root, rel);
    else if (isJs(rel)) bad |= flagJsImports(root, rel);
    else if (extOf(rel) === "sh") bad |= flagShellSource(root, rel);
  }
  return bad;
}

function flagMarkdown(root, rel) {
  const lines = readText(root, rel).split(/\r?\n/);
  let fenced = false;
  let bad = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    bad |= flagMdLine({ root, rel, line: i + 1, text: lines[i].replace(/`[^`]*`/g, "") });
  }
  return bad;
}

function flagMdLine(hit) {
  let bad = 0;
  MD_LINK.lastIndex = 0;
  let match = MD_LINK.exec(hit.text);
  while (match) {
    const target = match[1];
    if (!existsTarget(path.join(hit.root, hit.rel), target)) {
      emit({ group: GROUP, file: hit.rel, line: hit.line, message: `-> ${target}` });
      bad = 1;
    }
    match = MD_LINK.exec(hit.text);
  }
  return bad;
}

function flagJsImports(root, rel) {
  const text = readText(root, rel);
  const fromFile = path.join(root, rel);
  let bad = 0;
  JS_REL.lastIndex = 0;
  let match = JS_REL.exec(text);
  while (match) {
    if (!resolveImport(fromFile, match[1])) {
      emit({ group: GROUP, file: rel, line: lineOf(text, match.index), message: `unresolved import ${match[1]}` });
      bad = 1;
    }
    match = JS_REL.exec(text);
  }
  return bad;
}

function flagShellSource(root, rel) {
  const lines = readText(root, rel).split(/\r?\n/);
  const fromFile = path.join(root, rel);
  let bad = 0;
  for (let i = 0; i < lines.length; i++) {
    const match = SH_SOURCE.exec(lines[i]);
    if (!match || existsTarget(fromFile, match[1])) continue;
    emit({ group: GROUP, file: rel, line: i + 1, message: `-> ${match[1]}` });
    bad = 1;
  }
  return bad;
}

function lineOf(text, index) {
  return text.slice(0, index).split(/\r?\n/).length;
}
