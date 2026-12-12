import { emit, isCode, isJs, readText, walkFiles, wordHit } from "./dead-code_lib.mjs";

const STOP_RETURN = /^\s*return(?:\s+[^(\s].*)?\s*$/;
const STOP_THROW = /^\s*throw\s+[^(\s].*$/;
const STOP_EXIT = /^\s*exit(?:\s+\S+)?\s*$/;
const CLOSER = /^\s*[}\])]/;
const COMMENT = /^\s*(#|\/\/|$)/;
const IMPORT_DEFAULT = /^import\s+(\w+)\s+from\s+/;
const IMPORT_STAR = /^import\s+\*\s+as\s+(\w+)\s+from\s+/;
const IMPORT_NAMED = /^import\s+\{([^}]+)\}\s+from\s+/;

export function scanUnreachable(root) {
  let bad = 0;
  for (const rel of walkFiles(root).filter(isCode)) {
    bad |= flagUnreachableFile(root, rel);
  }
  return bad;
}

export function scanUnusedSymbols(root) {
  let bad = 0;
  for (const rel of walkFiles(root).filter(isJs)) {
    bad |= flagUnusedImports(root, rel);
  }
  return bad;
}

function flagUnreachableFile(root, rel) {
  const lines = readText(root, rel).split(/\r?\n/);
  let bad = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!isStopLine(stripComment(lines[i]))) continue;
    const next = nextCode(lines, i + 1);
    if (!next || next.indent < leading(lines[i]) || CLOSER.test(next.text)) continue;
    emit({ group: "unreachable", file: rel, line: next.line, message: "code after return/throw/exit" });
    bad = 1;
  }
  return bad;
}

function flagUnusedImports(root, rel) {
  const lines = readText(root, rel).split(/\r?\n/);
  const body = lines.join("\n");
  let bad = 0;
  for (let i = 0; i < lines.length; i++) {
    bad |= flagLineImports({ rel, line: i + 1, names: importNames(lines[i]), rest: body.replace(lines[i], "") });
  }
  return bad;
}

function flagLineImports(hit) {
  let bad = 0;
  for (const name of hit.names) {
    if (wordHit(hit.rest, name)) continue;
    emit({ group: "unused-symbol", file: hit.rel, line: hit.line, message: `unused import ${name}` });
    bad = 1;
  }
  return bad;
}

function isStopLine(text) {
  const trimmed = text.trimEnd();
  if (/[,\\]$/.test(trimmed)) return false;
  return STOP_RETURN.test(trimmed) || STOP_THROW.test(trimmed) || STOP_EXIT.test(trimmed);
}

function stripComment(line) {
  return line.replace(/\/\/.*$/, "").replace(/#.*$/, "");
}

function nextCode(lines, start) {
  for (let i = start; i < lines.length; i++) {
    if (COMMENT.test(lines[i])) continue;
    return { text: lines[i], indent: leading(lines[i]), line: i + 1 };
  }
  return null;
}

function leading(line) {
  return (/^(\s*)/.exec(line) || ["", ""])[1].length;
}

function importNames(line) {
  const def = IMPORT_DEFAULT.exec(line);
  if (def) return [def[1]];
  const star = IMPORT_STAR.exec(line);
  if (star) return [star[1]];
  const named = IMPORT_NAMED.exec(line);
  return named ? namedLocals(named[1]) : [];
}

function namedLocals(spec) {
  return spec.split(",").map(localName).filter(Boolean);
}

function localName(part) {
  const m = part.trim().match(/(\w+)(?:\s+as\s+(\w+))?/);
  return m ? (m[2] || m[1]) : "";
}
