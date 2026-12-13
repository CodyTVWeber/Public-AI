
export const BULLET_RE = /^(\s*)[\u2022\u25cf\u25aa\u25a0*\-\u2013]\s+(\S.*)$/;
export const SUB_RE = /^(\s+)[o\u25e6\u25cb]\s+(\S.*)$/;
export const NUM_RE = /^(\s*)(\d{1,3}[.)]|\(?[a-zA-Z]\)|[a-z]\.)\s+(\S.*)$/;
export const SEC_RE = /^(\d{1,2})\.\s+(\S.*)$/;
export const SUBSEC_RE = /^(\d{1,2})\.(\d{1,2})\s+(\S.*)$/;
export const META_RE = /^([A-Za-z][A-Za-z \-/]{0,30}):\s+(\S.*)$/;
export const GAP_RE = /^\S+(?: \S+){0,2} {2,}\S/;

const PAGE_RE = /^\s*(page\s+)?\d{1,4}(\s*(\/|of)\s*\d{1,4})?\s*$/i;
const RIGHT_RE = /\b(?:reserves?\s+the\s+right|not\s+obligated)\b/i;
const PROHIBITION_RE = /\b(?:shall|must|may|will)\s+not\b|\bprohibited\b|\bnot\s+permitted\b/i;
const LEADING_NO_RE = /^No\s+.{1,80}?\bmay\b/;
const OBLIGATION_RE = /\b(?:shall|must|required?|requires?|(?:this|these)\s+requirements?|mandatory|responsible\s+for)\b/i;
const CONSTRAINT_RE = /\b(?:only|permitted)\b/i;
const ABBREVIATIONS = ["U.S.", "e.g.", "i.e.", "etc.", "vs.", "Inc.", "Ltd.", "No.", "Dr.", "Mr.", "Ms."];
const STOP_WORDS = new Set(["with", "from", "that", "this", "than", "into", "over", "under", "upon", "their", "such"]);
const MAX_HEADING_CHARS = 70;
const MAX_HEADING_WORDS = 9;
const MIN_CAPITALIZED_SHARE = 0.6;
const REPEAT_THRESHOLD = 3;
const MAX_REPEATED_LINE = 100;

const MAY_RE = /\bmay\b/i;

export const isSoftMay = (sentence) => MAY_RE.test(sentence) && modality(sentence) === null;

export function modality(sentence) {
  if (RIGHT_RE.test(sentence)) return "right";
  if (PROHIBITION_RE.test(sentence) || LEADING_NO_RE.test(sentence)) return "prohibition";
  if (OBLIGATION_RE.test(sentence)) return "obligation";
  if (CONSTRAINT_RE.test(sentence)) return "constraint";
  return null;
}

export const isLetter = (ch) => ch !== undefined && /\p{L}/u.test(ch);
export const isLowerLetter = (ch) => ch !== undefined && /\p{Ll}/u.test(ch);

export function isUpperTitle(title) {
  const letters = [...title].filter(isLetter);
  return letters.length >= 3 && letters.every((ch) => /\p{Lu}/u.test(ch));
}

export function isMinorHeading(text) {
  const last = text.at(-1);
  if (text.length > MAX_HEADING_CHARS || text.includes(",") || text.includes("  ")) return false;
  if (".:;!?".includes(last) || META_RE.test(text)) return false;
  const words = (text.match(/[A-Za-z][A-Za-z-]*/g) ?? []).filter((w) => w.length >= 4 && !STOP_WORDS.has(w.toLowerCase()));
  if (words.length === 0 || text.split(/\s+/).length > MAX_HEADING_WORDS) return false;
  return words.filter((w) => /[A-Z]/.test(w[0])).length / words.length >= MIN_CAPITALIZED_SHARE;
}

export function joinWrapped(prev, next) {
  const tail = next.trim();
  const hyphenBreak = prev.length > 1 && prev.endsWith("-") && isLetter(prev.at(-2)) && isLowerLetter(tail[0]);
  return hyphenBreak ? prev + tail : `${prev} ${tail}`;
}

export function splitSentences(text) {
  let guarded = text;
  for (const abbreviation of ABBREVIATIONS) guarded = guarded.replaceAll(abbreviation, abbreviation.replaceAll(".", "\x00"));
  return guarded
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"(])/)
    .map((part) => part.replaceAll("\x00", ".").trim())
    .filter(Boolean);
}

export function cleanLines(text) {
  const lines = text.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n").map((raw, i) => ({
    line: i + 1,
    text: raw.replaceAll("\f", "").replaceAll("\t", "    ").trimEnd(),
  }));
  const repeated = repeatedLines(lines);
  return lines.map(({ line, text }) => ({ line, text: repeated.has(text.trim()) || PAGE_RE.test(text) ? "" : text }));
}

function repeatedLines(lines) {
  const counts = new Map();
  for (const { text } of lines) if (text.trim()) counts.set(text.trim(), (counts.get(text.trim()) ?? 0) + 1);
  const isRunningHeader = (s, n) => n >= REPEAT_THRESHOLD && s.length <= MAX_REPEATED_LINE && !BULLET_RE.test(s) && !NUM_RE.test(s);
  return new Set([...counts].filter(([s, n]) => isRunningHeader(s, n)).map(([s]) => s));
}

