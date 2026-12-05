export function parseFileArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}
