import { join } from 'node:path';
import { appendLines, readJson, writeJson } from './factory_files.mjs';

export function openLedger(stateDir, repoId) {
  const paths = pathsOf(stateDir, repoId);
  const { rows: index } = readJson(paths.index, { rows: {} });
  const { rows: summary } = readJson(paths.summary, { rows: {} });
  return { paths, index, summary, pending: [] };
}

export function appendEvent(ledger, job) {
  ledger.index[job.row.fingerprint] = job.row;
  ledger.pending.push({ ...job.row, ...job.extra, at: job.at, event: job.event });
}

export function writeLedger(ledger) {
  appendLines(ledger.paths.log, ledger.pending);
  ledger.pending = [];
  writeJson(ledger.paths.index, { rows: ledger.index });
  writeJson(ledger.paths.summary, { rows: ledger.summary });
}

function pathsOf(stateDir, repoId) {
  const base = join(stateDir, 'ledger', repoId);
  return { log: `${base}.jsonl`, index: `${base}.index.json`, summary: `${base}.summary.json` };
}
