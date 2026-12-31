import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJson } from './factory_files.mjs';
import { parseTag } from './factory_schedule.mjs';

export function loadSettings(vars) {
  return {
    mode: vars.FACTORY_MODE === LIVE ? LIVE : REPORT,
    killRequested: vars.FACTORY_KILL === '1',
    configPath: vars.FACTORY_CONFIG || '/config/repos.json',
    stateDir: vars.FACTORY_STATE_DIR || '/state',
  };
}

export function isKilled(settings) {
  return settings.killRequested || existsSync(join(settings.stateDir, 'kill'));
}

export function hostRepos(configPath) {
  const rows = readJson(configPath, null)?.repos;
  if (!Array.isArray(rows) || !rows.every(isHostRepo)) throw new Error('invalid-host-config');
  return rows;
}

export function repoVars(path) {
  if (!path) return {};
  const lines = readFileSync(path, 'utf8').split('\n');
  const pairs = lines.map((line) => line.match(ASSIGNMENT)).filter(Boolean);
  return Object.fromEntries(pairs.map((found) => [found[1], unquote(found[2].trim())]));
}

export function loadConsumer(root) {
  const dir = join(root, '.ai', 'factory');
  const checklist = readJson(join(dir, 'checklist.json'), null);
  if (!checklist) return null;
  const overrides = readJson(join(dir, 'overrides.json'), {});
  if (!Array.isArray(checklist.items) || !checklist.items.every(isItem)) throw new Error('invalid-checklist');
  return { items: checklist.items, overrides };
}

export function levelSettings(overrides) {
  const level = LEVELS.includes(overrides.level) ? overrides.level : LEVELS[0];
  const stale = typeof overrides.stale_hours === 'object' ? overrides.stale_hours?.[level] : overrides.stale_hours;
  return { level, staleHours: Number(stale) > 0 ? Number(stale) : STALE_HOURS };
}

function isHostRepo(row) {
  return REPO_ID.test(row?.id || '') && typeof row.root === 'string';
}

function isItem(item) {
  return Boolean(item?.id) && CHECKS.includes(item.check) && Boolean(parseTag(item.tag));
}

function unquote(value) {
  const quoted = value.match(QUOTED);
  return quoted ? quoted[2] : value;
}

const LIVE = 'live';
const REPORT = 'report';
const LEVELS = ['active', 'maintenance', 'quiet'];
const CHECKS = ['tracker', 'vuln', 'logs', 'feeds'];
const STALE_HOURS = 4;
const REPO_ID = /^[a-z0-9][a-z0-9._-]*$/i;
const ASSIGNMENT = /^\s*(?:export\s+)?([A-Za-z_]\w*)=(.*)$/;
const QUOTED = /^(["'])(.*)\1$/;
