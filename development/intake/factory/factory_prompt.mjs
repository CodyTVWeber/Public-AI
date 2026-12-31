import { readFileSync } from 'node:fs';

export function renderPrompt(job) {
  const values = {
    repo: job.repoId,
    fingerprint: job.row.fingerprint,
    attempt: job.row.attempts + 1,
    since: job.since || 'the last 30 days',
    finding: fenced({ source: job.row.source, title: job.row.title, summary: job.row.summary }),
    prior: fenced({ branch: job.row.branch, pr: job.row.pr, agent_id: job.row.agent_id, earlier: job.row.prior || [] }),
    related: fenced(job.related.map(relatedView)),
  };
  const template = readFileSync(new URL('./factory_step-zero.md', import.meta.url), 'utf8');
  return template.replace(PLACEHOLDER, (_, name) => String(values[name]));
}

function relatedView(row) {
  const { rule, fingerprint, title, status, outcome, branch, pr, prs, attempts, last_seen: lastSeen } = row;
  return { rule, fingerprint, title, status: status || outcome, branch, pr, prs, attempts, last_seen: lastSeen };
}

function fenced(value) {
  return ['```json', JSON.stringify(value, null, 2).replaceAll('```', "'''"), '```'].join('\n');
}

const PLACEHOLDER = /\{\{(\w+)\}\}/g;
