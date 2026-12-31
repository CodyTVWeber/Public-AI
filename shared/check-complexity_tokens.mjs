const CODE_a = 97;
const CODE_z = 122;
const CODE_0 = 48;
const CODE_9 = 57;
const CODE_UNDERSCORE = 95;
const CODE_DOLLAR = 36;

const SLASH = { line: "//", block: true, quotes: "'\"", escape: true, template: false };
const HASH = { line: "#", block: false, quotes: "'\"", escape: true, template: false };
const LANG = {
  js: { line: "//", block: true, quotes: "'\"`", escape: true, template: true },
  jvm: SLASH,
  go: SLASH,
  rs: SLASH,
  other: SLASH,
  sh: { line: "#", block: false, quotes: "'\"", escape: false, template: false },
  py: HASH,
  rb: HASH,
};

export function langSpec(language) {
  return LANG[language] || LANG.other;
}

export function lineCommentAt(source, index, language) {
  const line = langSpec(language).line;
  return Boolean(line) && source.startsWith(line, index);
}

export function blockCommentAt(source, index, language) {
  return langSpec(language).block && source.startsWith("/*", index);
}

export function isQuote(ch, language) {
  return langSpec(language).quotes.includes(ch);
}

export function skipNonCode(source, index, language) {
  if (lineCommentAt(source, index, language)) return endOfLine(source, index);
  if (blockCommentAt(source, index, language)) return endOfBlock(source, index);
  if (isQuote(source[index], language)) return endOfString(source, index, language);
  return -1;
}

export function endOfLine(source, index) {
  const at = source.indexOf("\n", index);
  return at < 0 ? source.length : at + 1;
}

export function endOfBlock(source, index) {
  const at = source.indexOf("*/", index + 2);
  return at < 0 ? source.length : at + 2;
}

export function endOfString(source, start, language) {
  const spec = langSpec(language);
  const quote = source[start];
  let index = start + 1;
  while (index < source.length) {
    index = stringAdvance({ source, index, quote, spec });
    if (index < 0) return -index;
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

export function endOfBrace(source, start, language = "js") {
  let depth = 0;
  let index = start;
  while (index < source.length) {
    const skipped = skipNonCode(source, index, language);
    if (skipped >= 0) {
      index = skipped;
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

function stringAdvance(ctx) {
  if (ctx.spec.template && ctx.quote === "`" && ctx.source.startsWith("${", ctx.index)) {
    return endOfTemplateExpr(ctx.source, ctx.index + 2);
  }
  if (ctx.spec.escape && ctx.source[ctx.index] === "\\") return ctx.index + 2;
  if (ctx.source[ctx.index] === ctx.quote) return -(ctx.index + 1);
  return ctx.index + 1;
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
  return letterCode(code) || (code >= CODE_0 && code <= CODE_9)
    || code === CODE_UNDERSCORE || code === CODE_DOLLAR;
}

function letterCode(code) {
  const folded = code | 32;
  return folded >= CODE_a && folded <= CODE_z;
}
