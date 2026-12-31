export function stripCStyle(source) {
  let out = "";
  let index = 0;
  while (index < source.length) {
    const next = skipNoise(source, index);
    if (next > index) {
      out += " ";
      index = next;
      continue;
    }
    out += source[index];
    index += 1;
  }
  return out;
}

export function identifiers(source) {
  const names = [];
  const seen = new Set();
  const re = /[A-Za-z_][A-Za-z0-9_]*/g;
  for (const match of source.matchAll(re)) {
    if (seen.has(match[0])) continue;
    seen.add(match[0]);
    names.push(match[0]);
  }
  return names;
}

export function trimSemi(text) {
  return text.replace(/;+\s*$/, "").trim();
}

function skipNoise(source, index) {
  if (source[index] === "/" && source[index + 1] === "/") return endOfLine(source, index);
  if (source[index] === "/" && source[index + 1] === "*") return endOfBlock(source, index);
  if (source[index] === '"' || source[index] === "'") return endOfQuote(source, index);
  return index;
}

function endOfLine(source, index) {
  const at = source.indexOf("\n", index);
  return at < 0 ? source.length : at;
}

function endOfBlock(source, index) {
  const at = source.indexOf("*/", index + 2);
  return at < 0 ? source.length : at + 2;
}

function endOfQuote(source, start) {
  const quote = source[start];
  let index = start + 1;
  while (index < source.length) {
    if (source[index] === "\\") {
      index += 2;
      continue;
    }
    if (source[index] === quote) return index + 1;
    index += 1;
  }
  return source.length;
}
