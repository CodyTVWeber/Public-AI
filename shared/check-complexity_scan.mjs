import { splitLines } from "./split-lines.mjs";
import { jsFunctions, shellFunctions } from "./check-complexity_funcs.mjs";
import {
  identStart,
  peekIdent,
  readIdent,
  skipNonCode,
  skipSpace,
} from "./check-complexity_tokens.mjs";

const EXT_TO_LANG = new Map([
  [".mjs", "js"], [".js", "js"], [".cjs", "js"], [".ts", "js"], [".tsx", "js"],
  [".sh", "sh"], [".py", "py"], [".kt", "jvm"], [".java", "jvm"],
  [".go", "go"], [".rs", "rs"], [".rb", "rb"],
]);

const HASH_LINE = new Set(["sh", "py", "rb"]);
const SLASH_LINE = new Set(["js", "jvm", "go", "rs"]);
const FUN_LANGS = new Set(["js", "sh"]);
const NO_TERNARY = new Set(["sh", "py"]);
const LOGIC_OPS = new Set(["&&", "||", "??"]);
const BRANCH_ONE = new Set([
  "if", "for", "while", "elif", "elsif", "until", "catch", "rescue", "except",
]);
const BRANCH_CASE = new Set(["case", "when"]);
const TEST_CALLS = new Set(["test", "it", "describe", "run_test"]);
const SHELL_ASSERT = new Set([
  "assert_eq", "assert_rc", "assert_contains", "assert_not_contains", "assert_match", "run_test",
]);

export function fileLanguage(path) {
  return EXT_TO_LANG.get(extensionOf(path)) || "other";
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

export function functionStats(source, language) {
  if (!FUN_LANGS.has(language)) return { count: null, maxBranches: null };
  const ranges = language === "js" ? jsFunctions(source) : shellFunctions(source);
  let maxBranches = 0;
  for (const range of ranges) {
    const branches = countBranches(source.slice(range.start, range.end), language);
    if (branches > maxBranches) maxBranches = branches;
  }
  return { count: ranges.length, maxBranches };
}

export function countTestCases(source, language) {
  if (language === "sh") return countShellAsserts(source);
  let total = 0;
  walkCode(source, language, (index) => {
    if (!identStart(source, index)) return index + 1;
    const word = readIdent(source, index);
    const after = skipSpace(source, index + word.length);
    if (source[after] === "(" && TEST_CALLS.has(word)) total += 1;
    return index + word.length;
  });
  return total;
}

export function countBranches(source, language) {
  let total = 0;
  walkCode(source, language, (index) => {
    const step = branchStep(source, index, language);
    total += step.add;
    return step.next;
  });
  if (language === "sh") total += countMarker(source, "sh", ";;");
  return total;
}

function countsAsCodeLine(line, language) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (HASH_LINE.has(language) && trimmed.startsWith("#")) return false;
  if (SLASH_LINE.has(language) && trimmed.startsWith("//")) return false;
  return true;
}

function branchStep(source, index, language) {
  if (LOGIC_OPS.has(source.slice(index, index + 2))) return { add: 1, next: index + 2 };
  if (ternaryAt(source, index, language)) return { add: 1, next: index + 1 };
  if (!identStart(source, index)) return { add: 0, next: index + 1 };
  const word = readIdent(source, index);
  if (word === "else") return elseIfStep(source, index, word);
  if (BRANCH_ONE.has(word)) return { add: 1, next: index + word.length };
  if (BRANCH_CASE.has(word)) {
    return { add: language === "sh" ? 0 : 1, next: index + word.length };
  }
  return { add: 0, next: index + word.length };
}

function elseIfStep(source, index, word) {
  const afterElse = skipSpace(source, index + word.length);
  if (peekIdent(source, afterElse) !== "if") return { add: 0, next: index + word.length };
  return { add: 1, next: afterElse + 2 };
}

function ternaryAt(source, index, language) {
  if (NO_TERNARY.has(language) || source[index] !== "?") return false;
  return source[index + 1] !== "?" && source[index + 1] !== ".";
}

function countMarker(source, language, marker) {
  let total = 0;
  walkCode(source, language, (index) => {
    if (!source.startsWith(marker, index)) return index + 1;
    total += 1;
    return index + marker.length;
  });
  return total;
}

function countShellAsserts(source) {
  let total = 0;
  walkCode(source, "sh", (index) => {
    if (!identStart(source, index)) return index + 1;
    const word = readIdent(source, index);
    if (SHELL_ASSERT.has(word)) total += 1;
    return index + word.length;
  });
  return total;
}

function walkCode(source, language, visit) {
  let index = 0;
  while (index < source.length) {
    const skipped = skipNonCode(source, index, language);
    if (skipped >= 0) {
      index = skipped;
      continue;
    }
    index = visit(index);
  }
}

function extensionOf(path) {
  const base = path.split("/").at(-1) || "";
  const dot = base.lastIndexOf(".");
  if (dot < 0) return "";
  return base.slice(dot).toLowerCase();
}
