#!/usr/bin/env node
import { parseJson } from '../../../shared/parse-json.mjs';
import { readFileOrStdin } from '../../../shared/read-file-or-stdin.mjs';
import { emitChangeRequest } from '../change-request.mjs';
import { queuePath } from '../signal.mjs';

const HELP =
  'Usage: emit-change-request.mjs [FILE] [--root DIR] [--queue FILE] [--ai] [--why-no-script TEXT] [--text TEXT]\n' +
  'Admit only a codebase or AI-setup change request. Exit 0 always for a clean drop; exit 2 on bad args; exit 1 on validate fail.';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  decide(opts);
}

function decide(opts) {
  const raw = parseJson(readFileOrStdin(opts));
  const result = emitChangeRequest({
    path: opts.queue || queuePath(opts.root),
    fields: raw,
    options: {
      ai: opts.ai === true,
      why_no_script: opts.why,
      text: opts.text,
    },
  });
  if (result.ok === false) {
    process.stderr.write(`emit-change-request: ${(result.problems || []).join(',')}\n`);
    process.exit(1);
  }
  process.stdout.write(`${JSON.stringify(resultLine(result))}\n`);
}

function resultLine(result) {
  const out = {
    emitted: result.emitted === true,
    verdict: result.decision?.verdict,
    reason: result.decision?.reason,
  };
  if (result.needs_ai) out.needs_ai = true;
  if (result.fingerprint) out.fingerprint = result.fingerprint;
  return out;
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--ai') opts.ai = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--queue' && argv[i + 1]) opts.queue = argv[++i];
    else if (arg === '--why-no-script' && argv[i + 1]) opts.why = argv[++i];
    else if (arg === '--text' && argv[i + 1]) opts.text = argv[++i];
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}

main();
