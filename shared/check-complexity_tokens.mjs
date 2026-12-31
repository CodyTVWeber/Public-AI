const CODE_A = 65;
const CODE_Z = 90;
const CODE_a = 97;
const CODE_z = 122;
const CODE_0 = 48;
const CODE_9 = 57;
const CODE_UNDERSCORE = 95;
const CODE_DOLLAR = 36;

export function lineCommentAt(source, index, language) {
  if (language === "sh" || language === "py" || language === "rb") return source[index] === "#";
  return source[index] === "/" && source[index + 1] === "/";
}

export function blockCommentAt(source, index, language) {
  if (language === "sh" || language === "py" || language === "rb") return false;
  return source[index] === "/" && source[index + 1] === "*";
}

export function endOfLine(source, index) {
  const at = source.indexOf("\n", index);
  return at < 0 ? source.length : at + 1;
}

export function endOfBlock(source, index) {
  const at = source.indexOf("*/", index + 2);
  return at < 0 ? source.length : at + 2;
}

export function isQuote(ch, language) {
  if (ch === "'" || ch === '"') return true;
  if (language === "js" && ch === "`") return true;
  return false;
}

export function endOfString(source, start, language) {
  const quote = source[start];
  let index = start + 1;
  while (index < source.length) {
    if (quote === "`" && source[index] === "$" && source[index + 1] === "{") {
      index = endOfTemplateExpr(source, index + 2);
      continue;
    }
    if (source[index] === "\\" && language !== "sh") {
      index += 2;
      continue;
    }
    if (source[index] === quote) return index + 1;
    index += 1;
  }
  return source.length;
}

export function identStart(source, index) {
  const code = source.charCodeAt(index);
  return letterCode(code) || code === CODE_UNDERSCORE || code === CODE_DOLLAR;
}

export function readIdent(source, index) {
  let end = index + 1;
  while (end < source.length && identContinue(source.charCodeAt(end))) end += 1;
  return source.slice(index, end);
}

export function peekIdent(source, index) {
  const at = skipSpace(source, index);
  if (!identStart(source, at)) return "";
  return readIdent(source, at);
}

export function skipSpace(source, index) {
  let at = index;
  while (at < source.length && /\s/.test(source[at])) at += 1;
  return at;
}

export function endOfBrace(source, start) {
  let depth = 0;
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
    if (isQuote(source[index], "js") || isQuote(source[index], "sh")) {
      index = endOfString(source, index, "js");
      continue;
    }
    if (source[index] === "{") depth += 1;
    else if (source[index] === "}") {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
    index += 1;
  }
  return source.length;
}

function endOfTemplateExpr(source, start) {
  let depth = 1;
  let index = start;
  while (index < source.length && depth > 0) {
    if (isQuote(source[index], "js")) {
      index = endOfString(source, index, "js");
      continue;
    }
    if (source[index] === "{") depth += 1;
    else if (source[index] === "}") depth -= 1;
    index += 1;
  }
  return index;
}

function identContinue(code) {
  return letterCode(code) || (code >= CODE_0 && code <= CODE_9) || code === CODE_UNDERSCORE || code === CODE_DOLLAR;
}

function letterCode(code) {
  return (code >= CODE_A && code <= CODE_Z) || (code >= CODE_a && code <= CODE_z);
}
