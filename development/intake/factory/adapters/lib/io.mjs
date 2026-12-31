import { readFileSync } from 'node:fs';

export function readStdinJson(fallback = {}) {
  const text = readStdinText().trim();
  if (!text) return fallback;
  return JSON.parse(text);
}

export function writeJson(value) {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

export function writeLines(rows) {
  for (const row of rows) process.stdout.write(`${JSON.stringify(row)}\n`);
}

export function requireToken(name, env = process.env) {
  const value = String(env[name] || '').trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

export function optionalToken(name, env = process.env) {
  return String(env[name] || '').trim();
}

function readStdinText() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}
