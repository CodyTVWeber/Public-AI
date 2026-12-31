import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function adapterConfig(job) {
  const spec = specOf(job);
  if (spec.pack !== job.name) throw new Error(`adapter pack must be ${job.name}`);
  if (!text(spec.provider)) throw new Error('provider is required');
  return spec;
}

export function requireText(spec, key) {
  const value = spec?.[key];
  if (!text(value)) throw new Error(`${key} is required`);
  return String(value).trim();
}

export function requireList(spec, key) {
  const value = spec?.[key];
  if (!Array.isArray(value) || !value.length || !value.every(text)) throw new Error(`${key} is required`);
  return value.map((item) => String(item).trim());
}

function specOf({ name, env = process.env, root = process.cwd() }) {
  const raw = String(env.FACTORY_ADAPTER || '').trim();
  if (raw) return JSON.parse(raw);
  return readOverrides(root).adapters?.[name] || {};
}

function readOverrides(root) {
  try {
    return JSON.parse(readFileSync(join(root, '.ai', 'factory', 'overrides.json'), 'utf8'));
  } catch {
    return {};
  }
}

function text(value) {
  return typeof value === 'string' && value.trim() !== '';
}
