const SCRIPTISH = /\b(skill|script|hook|schema|harvest|adapter|regex|test|lookback)\b/i;
const USER_KINDS = new Set(['correction', 'disagreement', 'frustration', 'preference', 'rework']);
const HOOK_KINDS = new Set(['denied', 'error', 'hook']);
const RULE_FILE = /^(AGENTS\.md|shared\/[\w./-]+\.md)$/;
const COMPLEX = 'complex';
const SAFE = 'safe';

export function classifySafety(cluster) {
  if (!cluster?.proposal) return result(COMPLEX, 'no-proposal');
  if (cluster.kinds.some((kind) => HOOK_KINDS.has(kind))) return result(COMPLEX, 'hook-or-error');
  if (!cluster.kinds.every((kind) => USER_KINDS.has(kind))) return result(COMPLEX, 'unknown-kind');
  if (SCRIPTISH.test(cluster.proposal.hint || '')) return result(COMPLEX, 'skill-or-script');
  const files = cluster.proposal.files || [];
  if (files.length > 1) return result(COMPLEX, 'multi-file');
  if (files.length === 1 && RULE_FILE.test(files[0]) && wordingKinds(cluster.kinds)) {
    return result(SAFE, 'wording-one-rule');
  }
  return result(COMPLEX, 'default-complex');
}

export function shipMode(findings) {
  if (findings.length && findings.every((row) => row.safety === SAFE)) return 'safe-pr';
  return 'issue-or-draft';
}

function wordingKinds(kinds) {
  return kinds.every((kind) => kind === 'preference' || kind === 'correction');
}

function result(safety, reason) {
  return { safety, reason };
}
