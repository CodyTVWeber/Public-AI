const EMAIL = /\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g;
const TOKEN = /\b(?:sk-|ghp_|github_pat_|Bearer )\S+/g;
const HOME = /\/(?:home|Users)\/[^\s/]+/g;
const REDACTED = '[redacted]';
const EXCERPT_CAP = 3;

export function sampleExcerpts(items) {
  const seen = new Set();
  const out = [];
  for (const row of items) {
    const excerpt = sanitizeExcerpt(row.excerpt);
    if (!excerpt || seen.has(excerpt)) continue;
    seen.add(excerpt);
    out.push(excerpt);
    if (out.length >= EXCERPT_CAP) break;
  }
  return out;
}

export function sanitizeExcerpt(text) {
  return redact(String(text || ''));
}

function redact(text) {
  const withoutMail = text.replace(EMAIL, REDACTED);
  const withoutToken = withoutMail.replace(TOKEN, REDACTED);
  return withoutToken.replace(HOME, REDACTED);
}
