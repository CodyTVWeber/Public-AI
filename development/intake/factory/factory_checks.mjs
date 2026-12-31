import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { append, queuePath, readQueue } from '../signal.mjs';
import { writeUnparsed } from '../scripts/lib/unparsed.mjs';
import { runAdapter } from './factory_adapters.mjs';
import { jsonLines } from './factory_files.mjs';
import { bindAdapter } from './factory_resolve.mjs';

export function runCheck(job) {
  const repo = withSince(job.repo, job.since);
  if (job.item.check === 'feeds') return runFeeds(repo);
  const bound = bindAdapter(job.adapters[job.item.check], repo);
  if (!bound) return { ok: false, rows: [], note: 'no-adapter' };
  const pulled = runAdapter({ name: job.item.check, command: bound.command, repo: bound.repo });
  if (!pulled.ok) return { ok: false, rows: [], note: 'adapter-failed' };
  if (job.item.check === 'tracker') return admitRows(repo.root, pulled.stdout);
  return detect({ ...job, repo, feed: pulled.stdout });
}

function withSince(repo, since) {
  return { ...repo, vars: { ...repo.vars, FACTORY_SINCE: since || '' } };
}

function detect(job) {
  const since = job.item.check === 'logs' && job.since ? ['--since', job.since] : [];
  const command = [process.execPath, DETECTORS[job.item.check], '--root', job.repo.root, ...since];
  const got = runAdapter({ name: job.item.check, command, repo: job.repo, input: job.feed });
  return { ok: got.ok, rows: jsonLines(got.stdout).rows };
}

function admitRows(root, body) {
  const { rows, broken } = jsonLines(body);
  const admitted = [];
  for (const raw of rows) {
    const got = append(queuePath(root), raw);
    if (got.ok) admitted.push(got.row);
    else broken.push(JSON.stringify(raw));
  }
  for (const item of broken) writeUnparsed({ root, source: 'tracker', item });
  return { ok: true, rows: admitted };
}

function runFeeds(repo) {
  const config = join(repo.root, '.ai', 'intake', 'config.json');
  const command = [process.execPath, INTAKE_RUN, '--config', config, '--root', repo.root];
  const before = new Set(queueRows(repo.root).map((row) => JSON.stringify(row)));
  const got = runAdapter({ name: 'feeds', command, repo });
  const changed = queueRows(repo.root).filter((row) => !before.has(JSON.stringify(row)));
  return { ok: got.ok, rows: changed };
}

function queueRows(root) {
  return readQueue(queuePath(root));
}

function scriptPath(relative) {
  return fileURLToPath(new URL(relative, import.meta.url));
}

const INTAKE_RUN = scriptPath('../scripts/intake-run.mjs');
const DETECTORS = {
  vuln: scriptPath('../intake-vuln/scripts/detect-advisories.mjs'),
  logs: scriptPath('../intake-logs/scripts/detect-window.mjs'),
};
