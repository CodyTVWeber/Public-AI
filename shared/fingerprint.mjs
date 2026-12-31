import { createHash } from "node:crypto";

export const SPACE = "space";
export const ALNUM = "alnum";
export const WORDS = "words";

export function signalFingerprint(fields) {
  const sid = pickId(fields);
  return hashParts([fields.source, sid, normalizeText(fields.title || "", SPACE)]);
}

export function contentFingerprint(text, kind) {
  const tokens = normalizeText(text, WORDS).split(" ").filter(keep);
  if (!tokens.length) return kind;
  const joined = tokens.join(" ");
  if (joined.length <= READABLE_MAX) return joined;
  return hashText(joined).slice(0, HASH_LEN);
}

export function hashParts(parts) {
  return hashText(parts.join("\n"));
}

export function normalizeText(text, mode = SPACE) {
  if (mode === ALNUM) return collapse(String(text ?? "").toLowerCase().replace(/[^a-z\d]+/g, " ").trim());
  if (mode === WORDS) return collapse(String(text).toLowerCase().replace(/[^\p{L}\p{N}_\s]/gu, " ")).trim();
  return collapse(String(text).trim().toLowerCase());
}

function hashText(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

function pickId(fields) {
  const nested = fields.payload && fields.payload.source_id;
  return asText(nested) || asText(fields.source_id);
}

function keep(word) {
  return Boolean(word) && !STOP.has(word);
}

function collapse(text) {
  return text.replace(/\s+/g, " ");
}

function asText(value) {
  return typeof value === "string" ? value.trim() : "";
}

const READABLE_MAX = 96;
const HASH_LEN = 24;
const STOP = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "so", "to", "of", "in", "on", "at", "for",
  "is", "are", "was", "were", "be", "been", "being", "it", "its", "this", "that", "with", "you",
  "i", "we", "they", "he", "she", "my", "your", "our", "do", "did", "not", "no", "yes",
]);
