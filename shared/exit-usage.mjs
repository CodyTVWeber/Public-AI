export function exitUsage(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}
