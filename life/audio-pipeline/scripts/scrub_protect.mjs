const TIMESTAMP_RE = /^(\[\d{1,2}:\d{2}(?::\d{2})?\])/gm;
const REDACTED_RE = /(\[REDACTED-[A-Z0-9-]+\])/g;
const PLACEHOLDER_PREFIX = "\uE000SCRUB";

export function maskProtected(text) {
  const kept = [];
  const masked = text
    .replace(TIMESTAMP_RE, (_, span) => store(kept, span))
    .replace(REDACTED_RE, (_, span) => store(kept, span));
  return {
    text: masked,
    restore(value) {
      return kept.reduce((out, span, index) => out.split(token(index)).join(span), value);
    },
  };
}

function store(kept, span) {
  const index = kept.length;
  kept.push(span);
  return token(index);
}

function token(index) {
  return `${PLACEHOLDER_PREFIX}${index}\uE001`;
}
