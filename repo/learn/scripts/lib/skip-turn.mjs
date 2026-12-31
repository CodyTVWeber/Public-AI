const STRUCTURAL = /<(?:system_notification|timestamp|task)\b/i;
const ORIGIN_NOISE = new Set(['automation', 'scheduled', 'system', 'notification']);
const SKIP_PHRASES = [
  /^You tidy one area on /i,
  /^You run a full sweep of /i,
  /\bclear one red check\b/i,
  /^Repo:\s+\S+\/\S+\s+\(PUBLIC\)/i,
  /\bOpen a READY-FOR-REVIEW PR\b/i,
  /^Open a ready-for-review PR against /i,
];

export function skipTurn(entry, text) {
  if (nonHumanOrigin(entry)) return true;
  if (STRUCTURAL.test(text)) return true;
  return SKIP_PHRASES.some((pattern) => pattern.test(text));
}

function nonHumanOrigin(entry) {
  const origin = entry?.origin ?? entry?.metadata?.origin ?? entry?.prompt_source ?? entry?.source_type;
  return typeof origin === 'string' && ORIGIN_NOISE.has(origin.toLowerCase());
}
