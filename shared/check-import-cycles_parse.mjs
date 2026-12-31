const CODE_A = 65;
const CODE_Z = 90;
const CODE_a = 97;
const CODE_z = 122;
const CODE_0 = 48;
const CODE_9 = 57;
const CODE_UNDERSCORE = 95;
const CODE_DOLLAR = 36;

export function importSpecifiers(source) {
  const specs = [];
  let index = 0;
  while (index < source.length) {
    index = advance(source, index, specs);
  }
  return specs;
}

function advance(source, index, specs) {
  if (lineCommentAt(source, index)) return endOfLine(source, index);
  if (blockCommentAt(source, index)) return endOfBlock(source, index);
  if (isQuote(source[index])) return endOfString(source, index);
  if (!identStart(source, index)) return index + 1;
  const word = readIdent(source, index);
  const taken = takeKeyword(source, index, word);
  if (taken.spec) specs.push(taken.spec);
  return taken.index;
}

function takeKeyword(source, index, word) {
  if (word === "import") return takeImport(source, index, word.length);
  if (word === "export") return takeExport(source, index, word.length);
  if (word === "require") return takeCall(source, index, word.length);
  return { index: index + word.length, spec: "" };
}

function takeImport(source, start, wordLen) {
  let index = skipSpace(source, start + wordLen);
  if (source[index] === "(") return takeCall(source, start, wordLen);
  const side = readStringAt(source, index);
  if (side.spec) return side;
  const from = findFromString(source, index);
  return from.spec ? from : { index: start + wordLen, spec: "" };
}

function takeExport(source, start, wordLen) {
  const from = findFromString(source, skipSpace(source, start + wordLen));
  return from.spec ? from : { index: start + wordLen, spec: "" };
}

function takeCall(source, start, wordLen) {
  let index = skipSpace(source, start + wordLen);
  if (source[index] !== "(") return { index: start + wordLen, spec: "" };
  index = skipSpace(source, index + 1);
  return readStringAt(source, index);
}

function findFromString(source, start) {
  let index = start;
  while (index < source.length) {
    const step = fromStep(source, index);
    if (step.done) return { index: step.index, spec: step.spec || "" };
    index = step.index;
  }
  return { index, spec: "" };
}

function fromStep(source, index) {
  if (lineCommentAt(source, index)) return { index: endOfLine(source, index) };
  if (blockCommentAt(source, index)) return { index: endOfBlock(source, index) };
  if (isQuote(source[index])) return { index: endOfString(source, index) };
  if (source[index] === ";" || source[index] === "\n") return { done: true, index };
  if (!identStart(source, index)) return { index: index + 1 };
  const word = readIdent(source, index);
  const after = index + word.length;
  if (word !== "from") return { index: after };
  const taken = readStringAt(source, skipSpace(source, after));
  return { done: true, index: taken.index, spec: taken.spec };
}

function readStringAt(source, start) {
  if (!isQuote(source[start])) return { index: start, spec: "" };
  const quote = source[start];
  if (quote === "`") return { index: endOfString(source, start), spec: "" };
  let index = start + 1;
  let spec = "";
  while (index < source.length && source[index] !== quote) {
    if (source[index] === "\\") {
      spec += source[index + 1] || "";
      index += 2;
      continue;
    }
    spec += source[index];
    index += 1;
  }
  if (source[index] === quote) index += 1;
  return { index, spec };
}

function lineCommentAt(source, index) {
  return source[index] === "/" && source[index + 1] === "/";
}

function blockCommentAt(source, index) {
  return source[index] === "/" && source[index + 1] === "*";
}

function endOfLine(source, index) {
  const at = source.indexOf("\n", index);
  return at < 0 ? source.length : at + 1;
}

function endOfBlock(source, index) {
  const at = source.indexOf("*/", index + 2);
  return at < 0 ? source.length : at + 2;
}

function isQuote(ch) {
  return ch === "'" || ch === '"' || ch === "`";
}

function endOfString(source, start) {
  const quote = source[start];
  let index = start + 1;
  while (index < source.length) {
    if (quote === "`" && source[index] === "$" && source[index + 1] === "{") {
      index = endOfTemplateExpr(source, index + 2);
      continue;
    }
    if (source[index] === "\\") {
      index += 2;
      continue;
    }
    if (source[index] === quote) return index + 1;
    index += 1;
  }
  return source.length;
}

function endOfTemplateExpr(source, start) {
  let depth = 1;
  let index = start;
  while (index < source.length && depth > 0) {
    if (isQuote(source[index])) {
      index = endOfString(source, index);
      continue;
    }
    if (source[index] === "{") depth += 1;
    else if (source[index] === "}") depth -= 1;
    index += 1;
  }
  return index;
}

function identStart(source, index) {
  const code = source.charCodeAt(index);
  return letterCode(code) || code === CODE_UNDERSCORE || code === CODE_DOLLAR;
}

function readIdent(source, index) {
  let end = index + 1;
  while (end < source.length && identContinue(source.charCodeAt(end))) end += 1;
  return source.slice(index, end);
}

function identContinue(code) {
  return letterCode(code) || (code >= CODE_0 && code <= CODE_9) || code === CODE_UNDERSCORE || code === CODE_DOLLAR;
}

function letterCode(code) {
  return (code >= CODE_A && code <= CODE_Z) || (code >= CODE_a && code <= CODE_z);
}

function skipSpace(source, index) {
  let at = index;
  while (at < source.length && /\s/.test(source[at])) at += 1;
  return at;
}
