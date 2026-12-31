import { join } from 'node:path';
import { loadStackPaths } from '../../../shared/stack-paths.mjs';
import { runAdapter } from './factory_adapters.mjs';
import { admit } from './factory_admit.mjs';
import { runCheck } from './factory_checks.mjs';
import { levelSettings, loadConsumer, repoVars } from './factory_config.mjs';
import { dispatchRows } from './factory_dispatch.mjs';
import { readJson, writeJson } from './factory_files.mjs';
import { openLedger, writeLedger } from './factory_ledger.mjs';
import { mergeAndPrune } from './factory_retention.mjs';
import { isDue } from './factory_schedule.mjs';

export function tickRepo(run, entry) {
  const repo = { id: entry.id, root: entry.root, vars: repoVars(entry.env_file) };
  if (entry.sync && !runAdapter({ name: 'sync', command: entry.sync, repo }).ok) run.emit({ repo: repo.id, note: 'sync-failed' });
  const consumer = loadConsumer(repo.root);
  if (!consumer) return run.emit({ repo: repo.id, note: 'no-checklist' });
  const scope = openScope({ run, repo, consumer });
  const due = dueItems(scope, consumer.items);
  if (due.length) applyDueChecks(scope, due);
  mergeAndPrune(scope.ledger, { now: run.now, retainDays: consumer.overrides.ledger_retain_days });
  writeLedger(scope.ledger);
}

function openScope({ run, repo, consumer }) {
  const { overrides } = consumer;
  const { stateDir } = run.settings;
  const lastRunPath = join(stateDir, 'last-run', `${repo.id}.json`);
  const { items: lastRuns } = readJson(lastRunPath, { items: {} });
  return {
    run,
    repo,
    ...levelSettings(overrides),
    overrides,
    stackPaths: loadStackPaths(repo.root),
    ledger: openLedger(stateDir, repo.id),
    lastRunPath,
    lastRuns,
    seen: new Set(),
  };
}

function dueItems(scope, items) {
  const { lastRuns, run, level } = scope;
  return items.filter((item) => isDue({ tag: item.tag, lastRun: lastRuns[item.id]?.last_run, now: run.now, level }));
}

function applyDueChecks(scope, due) {
  const { run, lastRuns, ledger, lastRunPath } = scope;
  const succeeded = due.filter((item) => checkItem(scope, item));
  scope.lastRun = oldestRun(due, lastRuns);
  dispatchRows(scope);
  for (const item of succeeded) lastRuns[item.id] = { last_run: run.now };
  writeLedger(ledger);
  writeJson(lastRunPath, { items: lastRuns });
}

function oldestRun(due, lastRuns) {
  const stamps = due.map((item) => lastRuns[item.id]?.last_run);
  return stamps.filter(Boolean).sort().at(0);
}

function checkItem(scope, item) {
  const { lastRuns, overrides, repo, run } = scope;
  const since = lastRuns[item.id]?.last_run;
  const got = runCheck({ item, since, adapters: overrides.adapters || {}, repo });
  if (!got.ok) run.emit({ repo: repo.id, item: item.id, note: got.note || 'check-failed' });
  for (const finding of got.rows) admitSeen(scope, { finding, check: item.check });
  return got.ok;
}

function admitSeen(scope, found) {
  const { ledger, run, stackPaths, seen } = scope;
  seen.add(admit({ ...found, ledger, now: run.now, stackPaths }));
}
