import { append, queuePath, signal, sourceId } from '../../../intake/signal.mjs';

export function emitMonitorFailure(job) {
  const sha = String(job.sha || '');
  const reason = String(job.reason || 'monitor failed');
  const body = signal({
    source: 'monitor',
    source_id: sourceId([sha || 'post-merge']),
    kind: 'bug',
    title: 'post-merge monitor failed',
    summary: reason,
    actual: `${sha} ${reason}`.trim(),
    context: `sha=${sha}`,
    tier: 'parse',
  });
  return append(queuePath(job.root), body);
}
