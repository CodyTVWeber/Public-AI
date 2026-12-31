import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function writeJson(path, value) {
  writeText(path, `${JSON.stringify(value)}\n`);
}

export function writeText(path, body) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.tmp`, body);
  renameSync(`${path}.tmp`, path);
}

export function appendLines(path, rows) {
  if (!rows.length) return;
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
}

export function readLines(path) {
  if (!existsSync(path)) return [];
  return jsonLines(readFileSync(path, 'utf8')).rows;
}

export function jsonLines(body) {
  const got = { rows: [], broken: [] };
  for (const line of String(body || '').split('\n')) {
    if (line.trim()) sortLine(line.trim(), got);
  }
  return got;
}

function sortLine(line, got) {
  try {
    const row = JSON.parse(line);
    if (row && typeof row === 'object') got.rows.push(row);
    else got.broken.push(line);
  } catch {
    got.broken.push(line);
  }
}
