import { createHash } from "node:crypto";

export const SPACE = "space";
export const ALNUM = "alnum";
export const WORDS = "words";

export function signalFingerprint(fields) {
  const sourceId = sourceIdOf(fields);
  const title = normalizeText(fields.title || "", SPACE);
  return hashParts([fields.source, sourceId, title]);
}

export function contentFingerprint(text, kind) {
  const tokens = tokenList(text);
  if (!tokens.length) return kind;
  return contentKey(tokens.join(" "));
}

export function hashParts(parts) {
  return hashText(parts.join("\n"));
}

export function hashText(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

export function normalizeText(text, mode = SPACE) {
  if (mode === ALNUM) return normAlnum(text);
  if (mode === WORDS) return normWords(text);
  return normSpace(text);
}

function sourceIdOf(fields) {
  const nested = fields.payload && fields.payload.source_id;
  return trimText(nested) || trimText(fields.source_id);
}

function contentKey(joined) {
  if (joined.length <= READABLE_MAX) return joined;
  return hashText(joined).slice(0, HASH_LEN);
}

function tokenList(text) {
  return normWords(text).split(" ").filter(keepToken);
}

function keepToken(word) {
  return Boolean(word) && !STOP.has(word);
}

function normSpace(text) {
  return collapse(String(text).trim().toLowerCase());
}

function normAlnum(text) {
  return collapse(stripAscii(String(text ?? "").toLowerCase()).trim());
}

function normWords(text) {
  return collapse(stripKeepWords(String(text).toLowerCase())).trim();
}

function stripAscii(text) {
  return text.replace(/[^a-z\d]+/g, " ");
}

function stripKeepWords(text) {
  return text.replace(/[^\p{L}\p{N}_\s]/gu, " ");
}

function collapse(text) {
  return text.replace(/\s+/g, " ");
}

function trimText(value) {
  return typeof value === "string" ? value.trim() : "";
}

const READABLE_MAX = 96;
const HASH_LEN = 24;
const STOP = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "so", "to", "of", "in", "on", "at", "for",
  "is", "are", "was", "were", "be", "been", "being", "it", "its", "this", "that", "with", "you",
  "i", "we", "they", "he", "she", "my", "your", "our", "do", "did", "not", "no", "yes",
]);
