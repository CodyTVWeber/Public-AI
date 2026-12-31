import {
  endOfBrace,
  identStart,
  readIdent,
  skipNonCode,
  skipSpace,
} from "./check-complexity_tokens.mjs";

const FUNCTION_KW = "function";

export function jsFunctions(source) {
  const ranges = [];
  let index = 0;
  while (index < source.length) {
    const hit = nextJsFunction(source, index);
    if (!hit) break;
    ranges.push(hit);
    index = hit.end;
  }
  return ranges;
}

export function shellFunctions(source) {
  const ranges = [];
  let index = 0;
  while (index < source.length) {
    const skipped = skipNonCode(source, index, "sh");
    if (skipped >= 0) {
      index = skipped;
      continue;
    }
    const hit = shellFunctionAt(source, index);
    if (hit) {
      ranges.push(hit);
      index = hit.end;
      continue;
    }
    index += 1;
  }
  return ranges;
}

function nextJsFunction(source, start) {
  let index = start;
  while (index < source.length) {
    const skipped = skipNonCode(source, index, "js");
    if (skipped >= 0) {
      index = skipped;
      continue;
    }
    const arrow = jsArrowFunction(source, index);
    if (arrow) return arrow;
    const named = jsNamedFunction(source, index);
    if (named) return named;
    index += 1;
  }
  return null;
}

function jsNamedFunction(source, index) {
  if (!identStart(source, index)) return null;
  const word = readIdent(source, index);
  let at = index;
  if (word === "async") {
    at = skipSpace(source, index + word.length);
    if (readIdent(source, at) !== FUNCTION_KW) return null;
  } else if (word !== FUNCTION_KW) return null;
  const afterFn = skipSpace(source, at + FUNCTION_KW.length);
  const name = identStart(source, afterFn) ? readIdent(source, afterFn) : "";
  const afterName = skipSpace(source, afterFn + name.length);
  if (source[afterName] !== "(") return null;
  const body = skipToBrace(source, afterName);
  if (body < 0) return null;
  return { start: body, end: endOfBrace(source, body) };
}

function jsArrowFunction(source, index) {
  if (source.slice(index, index + 2) !== "=>") return null;
  const after = skipSpace(source, index + 2);
  if (source[after] !== "{") return null;
  return { start: after, end: endOfBrace(source, after) };
}

function shellFunctionAt(source, index) {
  if (!identStart(source, index)) return null;
  const word = readIdent(source, index);
  let after = skipSpace(source, index + word.length);
  if (word === FUNCTION_KW) {
    if (!identStart(source, after)) return null;
    after = skipSpace(source, after + readIdent(source, after).length);
  } else {
    after = skipShellParams(source, after);
    if (after < 0) return null;
  }
  if (source[after] !== "{") return null;
  return { start: after, end: endOfBrace(source, after) };
}

function skipShellParams(source, after) {
  if (source[after] !== "(") return -1;
  after = skipSpace(source, after + 1);
  if (source[after] !== ")") return -1;
  return skipSpace(source, after + 1);
}

function skipToBrace(source, index) {
  let at = index;
  let depth = 0;
  while (at < source.length) {
    const skipped = skipNonCode(source, at, "js");
    if (skipped >= 0) {
      at = skipped;
      continue;
    }
    if (source[at] === "(") depth += 1;
    else if (source[at] === ")") depth -= 1;
    else if (source[at] === "{" && depth === 0) return at;
    at += 1;
  }
  return -1;
}
