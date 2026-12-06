const TOKEN_LIMIT = 8;

const STOP = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'so', 'to', 'of', 'in', 'on', 'at', 'for',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'it', 'its', 'this', 'that', 'with', 'you',
  'i', 'we', 'they', 'he', 'she', 'my', 'your', 'our', 'do', 'did', 'not', 'no', 'yes',
]);

export function fingerprint(text, kind) {
  const tokens = normalize(text);
  if (!tokens.length) return kind;
  return tokens.slice(0, TOKEN_LIMIT).join(' ');
}

function normalize(text) {
  const cleaned = String(text).toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, ' ');
  return cleaned.split(/\s+/).filter(keepToken);
}

function keepToken(word) {
  return Boolean(word) && !STOP.has(word);
}