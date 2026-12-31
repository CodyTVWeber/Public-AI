#!/usr/bin/env node
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hostRepos, isKilled, loadSettings } from './factory_config.mjs';
import { appendLines, readJson, writeJson } from './factory_files.mjs';
import { appendEvent, openLedger, writeLedger } from './factory_ledger.mjs';
import { tickRepo } from './factory_repo.mjs';

function main(argv) {
  const settings = loadSettings(process.env);
  const [flag, ...rest] = argv;
  if (flag === '-h' || flag === '--help') return console.log(HELP);
  if (flag === '--health') return checkHealth(settings);
  if (flag === '--clear' && rest.length === 2) return withLock(settings, () => clearRow(settings, rest));
  if (flag) {
    console.error(HELP);
    process.exitCode = EXIT_USAGE;
    return undefined;
  }
  return withLock(settings, () => tick(settings));
}

function tick(settings) {
  const run = openRun(settings);
  if (isKilled(settings)) run.emit({ note: 'killed' });
  else for (const entry of hostRepos(settings.configPath)) tickSafely(run, entry);
  closeRun(run);
}

function openRun(settings) {
  const lines = [];
  const now = new Date().toISOString();
  const emit = (line) => {
    const row = { at: now, mode: settings.mode, ...line };
    lines.push(row);
    console.log(JSON.stringify(row));
  };
  return { settings, now, lines, emit, caps: readJson(join(settings.stateDir, 'caps.json'), null) };
}

function tickSafely(run, entry) {
  try {
    tickRepo(run, entry);
  } catch (failure) {
    run.emit({ repo: entry.id, note: 'repo-skipped', error: failure.code || failure.message.split('\n')[0] });
    process.exitCode = EXIT_FAILED;
  }
}

function closeRun(run) {
  const dir = run.settings.stateDir;
  appendLines(join(dir, 'logs', 'tick.jsonl'), run.lines);
  writeJson(join(dir, 'reports', 'latest.json'), { at: run.now, mode: run.settings.mode, lines: run.lines });
  writeJson(join(dir, 'health.json'), { at: run.now, mode: run.settings.mode });
}

function withLock(settings, work) {
  const path = join(settings.stateDir, 'tick.lock');
  mkdirSync(settings.stateDir, { recursive: true });
  if (!takeLock(path)) return console.log(JSON.stringify({ note: 'locked' }));
  try {
    return work();
  } finally {
    rmSync(path, { force: true });
  }
}

function takeLock(path) {
  if (ageOf(path) > STALE_LOCK_MS) rmSync(path, { force: true });
  try {
    writeFileSync(path, `${process.pid}\n`, { flag: 'wx' });
    return true;
  } catch (failure) {
    if (failure.code === 'EEXIST') return false;
    throw failure;
  }
}

function ageOf(path) {
  const stats = statSync(path, { throwIfNoEntry: false });
  return stats ? Date.now() - stats.mtimeMs : 0;
}

function checkHealth(settings) {
  const stamp = readJson(join(settings.stateDir, 'health.json'), {}).at;
  const healthy = Date.now() - Date.parse(stamp) < HEALTHY_AGE_MS;
  console.log(JSON.stringify({ healthy, last_tick: stamp || null }));
  if (!healthy) process.exitCode = EXIT_FAILED;
}

function clearRow(settings, [repoId, fingerprint]) {
  const ledger = openLedger(settings.stateDir, repoId);
  const found = ledger.index[fingerprint];
  if (found?.status !== 'escalated') {
    console.error('no escalated row for that repo and fingerprint');
    process.exitCode = EXIT_FAILED;
    return;
  }
  const at = new Date().toISOString();
  const fresh = { status: 'queued', agent_id: null, branch: null, pr: null, deployed_at: null, recurred_at: null };
  const row = { ...found, ...fresh, cleared_at: at };
  appendEvent(ledger, { row, event: 'clear', at });
  writeLedger(ledger);
  console.log(JSON.stringify({ cleared: fingerprint }));
}

const HELP = `Usage: factory_tick.mjs [--health | --clear REPO_ID FINGERPRINT | -h]
One tick over the repos in FACTORY_CONFIG (default /config/repos.json).
FACTORY_MODE=live spawns agents; any other value only records verdicts.
FACTORY_STATE_DIR (default /state) holds ledger, caps, reports; a file named kill there, or FACTORY_KILL=1, stops the tick.
Exit: 0 ok, 1 a repo or health check failed, 2 usage`;
const EXIT_FAILED = 1;
const EXIT_USAGE = 2;
const STALE_LOCK_MS = 2 * 3600000;
const HEALTHY_AGE_MS = 2 * 3600000;

main(process.argv.slice(2));
