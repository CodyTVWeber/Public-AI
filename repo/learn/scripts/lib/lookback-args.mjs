import { adapterNames } from '../adapters/load.mjs';
import { CADENCES, windowForCadence, windowMs } from './window.mjs';

const FORMATS = ['json', 'md'];
const DEFAULT_CADENCE = 'daily';
const DEFAULT_MIN = 3;
const VALUE_FLAGS = {
  '--dir': 'dir',
  '--window': 'window',
  '--cadence': 'cadence',
  '--format': 'format',
  '--as-of': 'asOf',
};

export function parseLookbackArgs(argv) {
  let opts = emptyOpts();
  for (let i = 0; i < argv.length; i++) {
    const step = nextFlag(opts, argv[i], argv[i + 1]);
    opts = step.opts;
    i += step.skip;
  }
  return validate(opts);
}

export function lookbackHelp() {
  return `Usage: lookback.mjs [--source NAME]... [--dir DIR] [--fixtures] [--min N]
       [--cadence daily|weekly] [--window Nd|Nw|Nh] [--as-of ISO] [--format json|md] [--report]
Sources: ${adapterNames().join(', ')}. Default: all sources.
Cadence default daily (window 1d); weekly uses window 7d. PUBLIC_AI_LEARN_CADENCE overrides cadence.
Scheduler prompts: references/cursor-automation.md, references/grok-bot-routine.md
Exit: 0 ok, 2 usage or unknown source`;
}

function emptyOpts() {
  return {
    sources: [],
    min: DEFAULT_MIN,
    fixtures: false,
    cadence: process.env.PUBLIC_AI_LEARN_CADENCE || DEFAULT_CADENCE,
    format: 'json',
  };
}

function nextFlag(opts, arg, value) {
  if (arg === '-h' || arg === '--help') return { opts: { ...opts, help: true }, skip: 0 };
  if (arg === '--fixtures') return { opts: { ...opts, fixtures: true }, skip: 0 };
  if (arg === '--report') return { opts: { ...opts, format: 'md' }, skip: 0 };
  if (arg === '--source' && value) return { opts: { ...opts, sources: [...opts.sources, value] }, skip: 1 };
  if (arg === '--min' && value) return { opts: { ...opts, min: Number(value) }, skip: 1 };
  const key = VALUE_FLAGS[arg];
  if (key && value) return { opts: { ...opts, [key]: value }, skip: 1 };
  return { opts: { ...opts, bad: true }, skip: 0 };
}

function validate(opts) {
  const window = windowForCadence(opts.cadence, opts.window);
  const bad = opts.bad
    || !CADENCES.includes(opts.cadence)
    || !FORMATS.includes(opts.format)
    || Number.isNaN(opts.min)
    || windowMs(window) == null;
  return { ...opts, window, bad };
}
