import { splitLines } from "./split-lines.mjs";
import {
  blockCommentAt,
  endOfBlock,
  endOfBrace,
  endOfLine,
  endOfString,
  identStart,
  isQuote,
  lineCommentAt,
  peekIdent,
  readIdent,
  skipSpace,
} from "./check-complexity_tokens.mjs";

const JS_EXT = new Set([".mjs", ".js", ".cjs", ".ts", ".tsx"]);
const SHELL_EXT = new Set([".sh"]);
const PY_EXT = new Set([".py"]);
const JVM_EXT = new Set([".kt", ".java"]);
const GO_EXT = new Set([".go"]);
const RS_EXT = new Set([".rs"]);
const RB_EXT = new Set([".rb"]);
const SHELL_ASSERT = new Set([
  "assert_eq",
  "assert_rc",
  "assert_contains",
  "assert_not_contains",
  "assert_match",
]);

export function fileLanguage(path) {
  const ext = extensionOf(path);
  if (JS_EXT.has(ext)) return "js";
  if (SHELL_EXT.has(ext)) return "sh";
  if (PY_EXT.has(ext)) return "py";
  if (JVM_EXT.has(ext)) return "jvm";
  if (GO_EXT.has(ext)) return "go";
  if (RS_EXT.has(ext)) return "rs";
  if (RB_EXT.has(ext)) return "rb";
  return "other";
}

export function isTestPath(path) {
  const parts = path.split("/");
  if (parts.includes("tests") || parts.includes("__tests__")) return true;
  const base = parts.at(-1) || "";
  return /\.(test|spec)\./.test(base) || /_test\./.test(base);
}

export function countLines(source, language) {
  let lines = 0;
  for (const line of splitLines(source)) {
    if (countsAsCodeLine(line, language)) lines += 1;
  }
  return lines;
}

export function scanSource(source, language) {
  return {
    branches: countBranches(source, language),
    functions: functionStats(source, language),
    testCases: countTestCases(source, language),
  };
}

export function countBranches(source, language) {
  let total = 0;
  let index = 0;
  while (index < source.length) {
    const step = branchStep(source, index, language);
    total += step.add;
    index = step.next;
  }
  if (language === "sh") total += countShellCaseArms(source);
  return total;
}

export function countTestCases(source, language) {
  if (language === "sh") return countShellAsserts(source);
  let total = 0;
  let index = 0;
  while (index < source.length) {
    const step = testCaseStep(source, index, language);
    total += step.add;
    index = step.next;
  }
  return total;
}

export function functionStats(source, language) {
  if (language !== "js" && language !== "sh") return { count: null, maxBranches: null };
  const ranges = language === "js" ? jsFunctions(source) : shellFunctions(source);
  let maxBranches = 0;
  for (const range of ranges) {
    const branches = countBranches(source.slice(range.start, range.end), language);
    if (branches > maxBranches) maxBranches = branches;
  }
  return { count: ranges.length, maxBranches };
}

function countsAsCodeLine(line, language) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if ((language === "sh" || language === "py" || language === "rb") && trimmed.startsWith("#")) return false;
  if ((language === "js" || language === "jvm" || language === "go" || language === "rs") && trimmed.startsWith("//")) {
    return false;
  }
  return true;
}

function branchStep(source, index, language) {
  if (lineCommentAt(source, index, language)) return { add: 0, next: endOfLine(source, index) };
  if (blockCommentAt(source, index, language)) return { add: 0, next: endOfBlock(source, index) };
  if (isQuote(source[index], language)) return { add: 0, next: endOfString(source, index, language) };
  if (logicOpAt(source, index)) return { add: 1, next: index + 2 };
  if (ternaryAt(source, index, language)) return { add: 1, next: index + 1 };
  if (!identStart(source, index)) return { add: 0, next: index + 1 };
  const word = readIdent(source, index);
  return branchWordStep(source, index, word, language);
}

function branchWordStep(source, index, word, language) {
  if (word === "else") return elseIfStep(source, index, word);
  if (word === "if" || word === "for" || word === "while") return { add: 1, next: index + word.length };
  if (word === "elif" || word === "elsif" || word === "until") return { add: 1, next: index + word.length };
  if (word === "catch" || word === "rescue" || word === "except") return { add: 1, next: index + word.length };
  if (word === "case" || word === "when") {
    return { add: language === "sh" ? 0 : 1, next: index + word.length };
  }
  return { add: 0, next: index + word.length };
}

function elseIfStep(source, index, word) {
  const afterElse = skipSpace(source, index + word.length);
  if (peekIdent(source, afterElse) !== "if") return { add: 0, next: index + word.length };
  return { add: 1, next: afterElse + 2 };
}

function logicOpAt(source, index) {
  const two = source.slice(index, index + 2);
  return two === "&&" || two === "||" || two === "??";
}

function ternaryAt(source, index, language) {
  if (language === "sh" || language === "py") return false;
  if (source[index] !== "?") return false;
  if (source[index + 1] === "?" || source[index + 1] === ".") return false;
  return true;
}

function countShellCaseArms(source) {
  let total = 0;
  let index = 0;
  while (index < source.length) {
    if (source[index] === "#" || lineCommentAt(source, index, "sh")) {
      index = endOfLine(source, index);
      continue;
    }
    if (isQuote(source[index], "sh")) {
      index = endOfString(source, index, "sh");
      continue;
    }
    if (source.slice(index, index + 2) === ";;") {
      total += 1;
      index += 2;
      continue;
    }
    index += 1;
  }
  return total;
}

function testCaseStep(source, index, language) {
  if (lineCommentAt(source, index, language)) return { add: 0, next: endOfLine(source, index) };
  if (blockCommentAt(source, index, language)) return { add: 0, next: endOfBlock(source, index) };
  if (isQuote(source[index], language)) return { add: 0, next: endOfString(source, index, language) };
  if (!identStart(source, index)) return { add: 0, next: index + 1 };
  const word = readIdent(source, index);
  const after = skipSpace(source, index + word.length);
  if (source[after] !== "(") return { add: 0, next: index + word.length };
  if (word === "test" || word === "it" || word === "describe" || word === "run_test") {
    return { add: 1, next: index + word.length };
  }
  return { add: 0, next: index + word.length };
}

function countShellAsserts(source) {
  let total = 0;
  let index = 0;
  while (index < source.length) {
    if (source[index] === "#" || lineCommentAt(source, index, "sh")) {
      index = endOfLine(source, index);
      continue;
    }
    if (isQuote(source[index], "sh")) {
      index = endOfString(source, index, "sh");
      continue;
    }
    if (!identStart(source, index)) {
      index += 1;
      continue;
    }
    const word = readIdent(source, index);
    if (SHELL_ASSERT.has(word) || word === "run_test") total += 1;
    index += word.length;
  }
  return total;
}

function jsFunctions(source) {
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

function nextJsFunction(source, start) {
  let index = start;
  while (index < source.length) {
    if (lineCommentAt(source, index, "js")) {
      index = endOfLine(source, index);
      continue;
    }
    if (blockCommentAt(source, index, "js")) {
      index = endOfBlock(source, index);
      continue;
    }
    if (isQuote(source[index], "js")) {
      index = endOfString(source, index, "js");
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
    if (readIdent(source, at) !== "function") return null;
  } else if (word !== "function") return null;
  const afterFn = skipSpace(source, at + "function".length);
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

function shellFunctions(source) {
  const ranges = [];
  let index = 0;
  while (index < source.length) {
    if (source[index] === "#") {
      index = endOfLine(source, index);
      continue;
    }
    if (isQuote(source[index], "sh")) {
      index = endOfString(source, index, "sh");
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

function shellFunctionAt(source, index) {
  if (!identStart(source, index)) return null;
  const word = readIdent(source, index);
  let after = skipSpace(source, index + word.length);
  if (word === "function") {
    if (!identStart(source, after)) return null;
    const name = readIdent(source, after);
    after = skipSpace(source, after + name.length);
  } else if (source[after] !== "(") return null;
  else {
    after = skipSpace(source, after + 1);
    if (source[after] !== ")") return null;
    after = skipSpace(source, after + 1);
  }
  if (source[after] !== "{") return null;
  return { start: after, end: endOfBrace(source, after) };
}

function skipToBrace(source, index) {
  let at = index;
  let depth = 0;
  while (at < source.length) {
    if (lineCommentAt(source, at, "js")) {
      at = endOfLine(source, at);
      continue;
    }
    if (blockCommentAt(source, at, "js")) {
      at = endOfBlock(source, at);
      continue;
    }
    if (isQuote(source[at], "js")) {
      at = endOfString(source, at, "js");
      continue;
    }
    if (source[at] === "(") depth += 1;
    else if (source[at] === ")") depth -= 1;
    else if (source[at] === "{" && depth === 0) return at;
    at += 1;
  }
  return -1;
}

function extensionOf(path) {
  const base = path.split("/").at(-1) || "";
  const dot = base.lastIndexOf(".");
  if (dot < 0) return "";
  return base.slice(dot).toLowerCase();
}
