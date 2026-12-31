import { createHash } from 'node:crypto';

const READABLE_MAX = 96;
const HASH_LEN = 24;

const STOP = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'so', 'to', 'of', 'in', 'on', 'at', 'for',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'it', 'its', 'this', 'that', 'with', 'you',
  'i', 'we', 'they', 'he', 'she', 'my', 'your', 'our', 'do', 'did', 'not', 'no', 'yes',
]);

export function fingerprint(text, kind) {
  const tokens = normalize(text);
  if (!tokens.length) return kind;
  return contentKey(tokens.join(' '));
}

function contentKey(joined) {
  if (joined.length <= READABLE_MAX) return joined;
  return hashKey(joined);
}

function hashKey(joined) {
  const hash = createHash('sha256');
  hash.update(joined);
  return hash.digest('hex').slice(0, HASH_LEN);
}

function normalize(text) {
  const cleaned = String(text).toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, ' ');
  return cleaned.split(/\s+/).filter(keepToken);
}

function keepToken(word) {
  return Boolean(word) && !STOP.has(word);
}
