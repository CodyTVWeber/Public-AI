const KIND_COLOR = "raw color";
const KIND_STYLE = "inline style";
const TOKEN_MAX = 40;
const HEX = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
const RGB = /\brgba?\s*\(/gi;
const HSL = /\bhsla?\s*\(/gi;
const INLINE = /\bstyle\s*=/g;
const COMMENT_BLOCK = /\/\*[\s\S]*?\*\//g;
const COMMENT_LINE = /(^|[^:])\/\/[^\n]*/g;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;

export function scanFile(rel, text) {
  const cleaned = stripNoise(text);
  return [
    ...matchesOf({ text: cleaned, pattern: HEX, kind: KIND_COLOR, rel }),
    ...matchesOf({ text: cleaned, pattern: RGB, kind: KIND_COLOR, rel }),
    ...matchesOf({ text: cleaned, pattern: HSL, kind: KIND_COLOR, rel }),
    ...matchesOf({ text: cleaned, pattern: INLINE, kind: KIND_STYLE, rel }),
  ];
}

function stripNoise(text) {
  return dropHtmlComments(dropLineComments(dropBlockComments(text)));
}

function dropBlockComments(text) {
  return text.replace(COMMENT_BLOCK, " ");
}

function dropLineComments(text) {
  return text.replace(COMMENT_LINE, "$1");
}

function dropHtmlComments(text) {
  return text.replace(HTML_COMMENT, " ");
}

function matchesOf(job) {
  const found = [];
  const regex = new RegExp(job.pattern.source, job.pattern.flags);
  let match = regex.exec(job.text);
  while (match) {
    found.push(formatFinding({
      rel: job.rel,
      text: job.text,
      index: match.index,
      kind: job.kind,
      snippet: match[0],
    }));
    match = regex.exec(job.text);
  }
  return found;
}

function formatFinding(row) {
  const line = lineAt(row.text, row.index);
  const token = shortToken(row.snippet);
  return `${row.rel}:${line}: ${row.kind} ${token}`;
}

function lineAt(text, index) {
  return text.slice(0, index).split("\n").length;
}

function shortToken(snippet) {
  return snippet.replace(/\s+/g, " ").trim().slice(0, TOKEN_MAX);
}
