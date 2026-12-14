export class SyncError extends Error {
  constructor(message, code = 1) {
    super(message);
    this.name = "SyncError";
    this.code = code;
  }
}

export function printFail(err, prefix = "public-ai-sync") {
  const raw = err && err.message ? err.message : "failed";
  const line = knownPrefix(raw) ? raw : `${prefix}: ${raw}`;
  process.stderr.write(`${line}\n`);
  return err instanceof SyncError ? err.code : 1;
}

function knownPrefix(raw) {
  return raw.startsWith("public-ai-sync:") || raw.startsWith("public-ai-user:");
}
