import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function bindAdapter(spec, repo) {
  if (isArgv(spec)) return { command: spec, repo };
  if (!isPackSpec(spec)) return null;
  return {
    command: [process.execPath, packScript(spec.pack)],
    repo: withAdapter(repo, spec),
  };
}

function isArgv(spec) {
  return Array.isArray(spec) && spec.length > 0 && spec.every((part) => typeof part === 'string');
}

function isPackSpec(spec) {
  return Boolean(spec) && typeof spec === 'object' && PACKS.includes(spec.pack) && text(spec.provider);
}

function packScript(name) {
  return join(ADAPTERS, `${name}.mjs`);
}

function withAdapter(repo, spec) {
  return { ...repo, vars: { ...repo.vars, FACTORY_ADAPTER: JSON.stringify(spec) } };
}

function text(value) {
  return typeof value === 'string' && value.trim() !== '';
}

const ADAPTERS = join(dirname(fileURLToPath(import.meta.url)), 'adapters');
const PACKS = ['tracker', 'vuln', 'logs', 'status', 'spawn', 'followup', 'escalate'];
