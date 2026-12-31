import { normalizeText, SPACE } from '../../../shared/fingerprint.mjs';
import { appendEvent } from './factory_ledger.mjs';
import { latest } from './factory_liveness.mjs';
import { updateRelatedLinks } from './factory_related.mjs';

export function admit(job) {
  const { ledger, finding, check, now, stackPaths } = job;
  const { fingerprint, title, updated } = finding;
  const known = ledger.index[fingerprint] || freshRow({ finding, check, now, past: ledger.summary[fingerprint] });
  const note = { at: now, check, title };
  const row = {
    ...known,
    last_seen_at: latest([known.last_seen_at, updated]),
    evidence: [...(known.evidence || []), note].slice(-EVIDENCE_KEPT),
  };
  appendEvent(ledger, { row, event: 'admit', at: now });
  updateRelatedLinks({ index: ledger.index, fingerprint, stackPaths });
  return fingerprint;
}

function freshRow({ finding, check, now, past }) {
  return {
    ...identityOf(finding, check),
    status: 'queued',
    agent_id: null,
    branch: null,
    pr: null,
    attempts: past?.attempts || 0,
    related: past?.related || [],
    last_progress_at: null,
    queued_at: now,
  };
}

function identityOf(finding, check) {
  const { fingerprint, source, title, summary, refs, payload } = finding;
  return {
    fingerprint,
    source,
    title,
    summary: String(summary || '').slice(0, SUMMARY_CHARS),
    signature: normalizeText(`${source} ${title}`, SPACE),
    paths: filePaths(refs),
    tracker_id: check === 'tracker' ? payload?.source_id : null,
  };
}

function filePaths(refs) {
  return (refs || []).filter((ref) => ref.includes('/') && !ref.includes('://'));
}

const EVIDENCE_KEPT = 20;
const SUMMARY_CHARS = 2000;
