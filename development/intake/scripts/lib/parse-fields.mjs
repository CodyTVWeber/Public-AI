import { sourceId } from '../../signal.mjs';
import { text } from './jsonl.mjs';

export function bugFields(row) {
  const title = text(row.title);
  const actual = text(row.actual);
  return {
    source: 'bug-form',
    source_id: sourceId([title, actual]),
    kind: 'bug',
    title,
    summary: actual,
    greenfield: row.greenfield === true,
    expected: text(row.expected),
    actual,
    desired: text(row.desired),
    context: text(row.steps),
    occurred_at: text(row.occurred_at),
    tier: 'parse',
  };
}

export function ciFields(row) {
  const title = text(row.name);
  const actual = text(row.log_tail);
  return {
    source: 'ci',
    source_id: sourceId([title, actual]),
    kind: 'bug',
    title,
    summary: actual,
    actual,
    occurred_at: text(row.occurred_at),
    tier: 'parse',
  };
}

export function logFields(row, job) {
  const message = row.message;
  const service = typeof row.service === 'string' ? row.service : '';
  return {
    source: 'logs',
    source_id: sourceId([row.level, message, service]),
    kind: 'bug',
    title: service ? `${service}: ${message}` : message,
    summary: message,
    actual: message,
    context: `level=${row.level}\nservice=${service}`,
    raw_ref: `message~${job.config.message}`,
    tier: 'parse',
  };
}

export function vulnFields(row) {
  const id = vulnId(row);
  const pkg = text(row.package);
  const advisory = text(row.advisory) || text(row.actual) || id;
  return {
    source: 'vuln',
    source_id: sourceId([id, pkg]),
    kind: 'bug',
    title: id,
    summary: advisory,
    actual: advisory,
    context: pkg,
    occurred_at: text(row.occurred_at),
    tier: 'parse',
  };
}

export function perfFields(row) {
  const name = text(row.name) || text(row.metric) || 'metric';
  const actual = String(row.value ?? row.actual);
  const baseline = String(row.line ?? row.baseline);
  return {
    source: 'perf',
    source_id: sourceId([name, baseline]),
    kind: 'bug',
    title: name,
    summary: actual,
    actual,
    context: baseline,
    occurred_at: text(row.occurred_at),
    tier: 'parse',
  };
}

export function depsFields(row) {
  const pkg = text(row.package) || text(row.name);
  const actual = text(row.wanted) || text(row.actual) || text(row.current) || 'outdated';
  return {
    source: 'deps',
    source_id: sourceId([pkg, actual]),
    kind: 'chore',
    title: pkg,
    summary: actual,
    actual,
    context: text(row.current),
    occurred_at: text(row.occurred_at),
    tier: 'parse',
  };
}

export function cleanFields(row) {
  const path = text(row.path) || text(row.file);
  const finding = text(row.finding) || text(row.rule) || text(row.actual);
  return {
    source: 'clean-code',
    source_id: sourceId([path, finding]),
    kind: 'debt',
    title: path,
    summary: finding,
    actual: finding,
    context: text(row.rule),
    occurred_at: text(row.occurred_at),
    tier: 'parse',
  };
}

export function vulnId(row) {
  return text(row.id) || text(row.identifier);
}
