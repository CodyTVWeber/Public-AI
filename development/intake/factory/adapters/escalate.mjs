#!/usr/bin/env node
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { adapterConfig } from './lib/config.mjs';
import { readStdinJson, writeJson } from './lib/io.mjs';

export function appendEscalation(row, path = defaultPath()) {
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${JSON.stringify(row)}\n`);
  return {};
}

function defaultPath(spec = {}) {
  return resolve(String(spec.path || ESCALATIONS));
}

function main() {
  const spec = adapterConfig({ name: 'escalate' });
  if (spec.provider !== FILE) throw new Error('unsupported escalate provider');
  writeJson(appendEscalation(readStdinJson({}), defaultPath(spec)));
}

const FILE = 'file';
const ESCALATIONS = '.ai/factory/escalations.jsonl';
const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
