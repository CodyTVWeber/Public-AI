const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
const FENCE = /^[ \t]*(```|~~~)[^\n]*\n[\s\S]*?(?:^[ \t]*\1[^\n]*$|(?![\s\S]))/gm;
const COMMENT = /<!--[\s\S]*?-->/g;
const DRY_OK = /<!--\s*dry-ok\b([\s\S]*?)-->/g;

export function analyzeText(raw, kind) {
  const text = raw.replace(/\r\n?/g, "\n");
  const dry = findDryOk(text);
  return {
    tokens: tokenize(stripMarkup(text, kind)),
    headings: findHeadings(text, kind),
    dryScopes: dry.scopes,
    dryMissing: dry.missing,
  };
}

export function normalizeWords(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function stripMarkup(text, kind) {
  let out = maskFences(stripFrontMatter(text)).replace(COMMENT, blank);
  if (kind === "html") out = out.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, blank);
  out = out.replace(/<\/?[a-zA-Z][^>]*>/g, blank);
  out = out.replace(/^[ \t]*\[[^\]\n]+\]:[ \t]*\S+.*$/gm, blank);
  out = out.replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/g, "$1");
  out = out.replace(/\bhttps?:\/\/[^\s)>\]]+/g, " ");
  return out.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m]);
}

function tokenize(text) {
  const tokens = [];
  text.split("\n").forEach((line, index) => {
    const words = normalizeWords(line.replace(/^[ \t]*\d+[.)][ \t]+/, "")).split(" ");
    for (const w of words) if (w) tokens.push({ w, line: index + 1 });
  });
  return tokens;
}

function findHeadings(text, kind) {
  const clean = stripFrontMatter(text).replace(COMMENT, blank);
  return kind === "html" ? htmlHeadings(clean) : markdownHeadings(maskFences(clean));
}

function htmlHeadings(text) {
  return [...text.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]\s*>/gi)].map((m) => ({
    line: text.slice(0, m.index).split("\n").length,
    title: m[1].replace(/<[^>]*>/g, ""),
  }));
}

function markdownHeadings(text) {
  const found = [];
  text.split("\n").forEach((line, index) => {
    const m = /^ {0,3}#{1,6}[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/.exec(line);
    if (m) found.push({ line: index + 1, title: m[1].replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1") });
  });
  return found;
}

function findDryOk(text) {
  const lines = text.split("\n");
  const scopes = [];
  const missing = [];
  maskCode(text).split("\n").forEach((line, index) => {
    for (const m of line.matchAll(DRY_OK)) {
      if (m[1].replace(/^\s*:/, "").trim()) scopes.push(...scopesAt(lines, index));
      else missing.push(index + 1);
    }
  });
  return { scopes, missing };
}

function scopesAt(lines, index) {
  const [start, end] = paragraphAt(lines, index);
  const alone = lines.slice(start - 1, end).every((l) => !l.replace(COMMENT, "").trim());
  const following = alone ? nextParagraph(lines, end) : null;
  return following ? [[start, end], following] : [[start, end]];
}

function nextParagraph(lines, endLine) {
  let i = endLine;
  while (i < lines.length && !lines[i].trim()) i++;
  return i < lines.length ? paragraphAt(lines, i) : null;
}

function paragraphAt(lines, index) {
  let start = index;
  while (start > 0 && lines[start - 1].trim()) start--;
  let end = index;
  while (end < lines.length - 1 && lines[end + 1].trim()) end++;
  return [start + 1, end + 1];
}

function maskCode(text) {
  return maskFences(text).replace(/`[^`\n]*`/g, blank);
}

function maskFences(text) {
  return text.replace(FENCE, blank);
}

function stripFrontMatter(text) {
  return text.replace(/^---\n[\s\S]*?\n---[ \t]*(?:\n|$)/, blank);
}

function blank(text) {
  return text.replace(/[^\n]/g, " ");
}
