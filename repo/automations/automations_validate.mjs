#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { applyDefaults, validateAgainst } from './automations_check-schema.mjs';
import { parseYaml, YamlError } from './automations_parse-yaml.mjs';

export function run(argv, io) {
  return emit(io, decideOutcome(parseArgs(argv)));
}

export function decideOutcome(opts) {
  if (opts.help) return { code: EXIT.OK, message: USAGE };
  if (opts.bad) return { code: EXIT.USAGE, message: USAGE, error: true };
  if (opts.job && !jobNames().includes(opts.job)) return unknownJob(opts.job);
  const file = readConfigFile(opts.file);
  const result = file.errors ? file : resolveConfig(file.text);
  if (result.errors) return { code: EXIT.INVALID, message: result.errors.join('\n'), error: true };
  return validOutcome(opts, result.config);
}

export function resolveConfig(text, schema = loadSchema()) {
  const parsed = parseSafely(text);
  if (parsed.errors) return parsed;
  const errors = validateAgainst(schema, parsed.value);
  if (errors.length > 0) return { errors };
  const config = applyDefaults(schema, parsed.value);
  const semantic = semanticErrors(config);
  return semantic.length > 0 ? { errors: semantic } : { config };
}

export function jobNames() {
  const { properties } = loadSchema();
  return Object.keys(properties.jobs.properties);
}

export function loadSchema() {
  return JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'));
}

function parseArgs(argv) {
  const opts = { file: DEFAULT_CONFIG, print: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--print') opts.print = true;
    else if (arg === '--config' && argv[i + 1]) opts.file = argv[++i];
    else if (arg === '--job' && argv[i + 1]) opts.job = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

function unknownJob(name) {
  return { code: EXIT.USAGE, message: `unknown job ${name}; known: ${jobNames().join(', ')}`, error: true };
}

function validOutcome(opts, config) {
  if (opts.job && config.jobs[opts.job]?.enabled !== true) {
    return { code: EXIT.JOB_OFF, message: `job ${opts.job} is absent or disabled`, error: true };
  }
  return { code: EXIT.OK, message: opts.print ? JSON.stringify(config) : 'valid' };
}

function emit(io, outcome) {
  (outcome.error ? io.stderr : io.stdout)(`${outcome.message}\n`);
  return outcome.code;
}

function readConfigFile(file) {
  try {
    const text = readFileSync(file, 'utf8');
    return text.length > MAX_BYTES ? { errors: [`${file}: larger than ${MAX_BYTES} bytes`] } : { text };
  } catch {
    return { errors: [`${file}: missing or unreadable`] };
  }
}

function parseSafely(text) {
  try {
    return { value: parseYaml(text) };
  } catch (err) {
    if (err instanceof YamlError) return { errors: [err.message] };
    throw err;
  }
}

function semanticErrors(config) {
  return [...timezoneErrors(config.timezone), ...checkReferenceErrors(config)];
}

function timezoneErrors(timezone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return [];
  } catch {
    return [`/timezone: unknown IANA zone ${timezone}`];
  }
}

function checkReferenceErrors(config) {
  return Object.entries(config.jobs).flatMap(([jobName, job]) => jobReferenceErrors(config.checks, { jobName, job }));
}

function jobReferenceErrors(checks, { jobName, job }) {
  const refs = Object.entries(job).filter(([key]) => CHECK_REF_KEY.test(key));
  return refs.flatMap(([key, value]) => undefinedChecks(checks, value).map((name) => `/jobs/${jobName}/${key}: no check named ${name}`));
}

function undefinedChecks(checks, value) {
  return [value].flat().filter((name) => !Object.hasOwn(checks, name));
}

export const SCHEMA_PATH = new URL('./automation.schema.json', import.meta.url);
export const DEFAULT_CONFIG = '.automation.yml';
export const EXIT = { OK: 0, INVALID: 1, USAGE: 2, JOB_OFF: 3 };

const MAX_BYTES = 262144;
const CHECK_REF_KEY = /_checks?$/;
const USAGE = `Usage: automations_validate.mjs [--config FILE] [--job NAME] [--print]
Validates .automation.yml (default: ./.automation.yml) against automation.schema.json.
  --job NAME   also require that job to be present and enabled
  --print      print the resolved config (defaults applied) as JSON on stdout
Exit: 0 valid (and job enabled), 1 missing or invalid, 2 usage, 3 valid but the job is absent or disabled`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const io = { stdout: (text) => process.stdout.write(text), stderr: (text) => process.stderr.write(text) };
  process.exitCode = run(process.argv.slice(2), io);
}
