export const ACTORS = Object.freeze(["human", "ai", "infra"]);
export const SOURCES = Object.freeze([
  "hook", "git", "forge", "voice", "chat", "email", "cloud-agent", "infra",
]);

export const EXIT_OK = 0;
export const EXIT_REJECT = 1;
export const EXIT_USAGE = 2;

export const MS_PER_MIN = 60_000;
export const SEC_PER_MIN = 60;

const BRIDGE_GAP_MIN = 15;
const PAD_BEFORE_MIN = 5;
const PAD_AFTER_MIN = 5;
const MIN_BURST_MIN = 5;

export const DEFAULTS = Object.freeze({
  bridgeGapMin: BRIDGE_GAP_MIN,
  padBeforeMin: PAD_BEFORE_MIN,
  padAfterMin: PAD_AFTER_MIN,
  minBurstMin: MIN_BURST_MIN,
});

export function validateEvent(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    fail("event must be a JSON object", EXIT_REJECT);
  }
  if (!isNonEmptyString(raw.kind)) fail("kind must be a non-empty string", EXIT_REJECT);
  return withOptionals({
    ts: raw.ts === undefined || raw.ts === null ? new Date().toISOString() : isoOrFail(raw.ts),
    kind: raw.kind.trim(),
    actor: requireEnum(raw.actor, ACTORS, "actor"),
    source: requireEnum(raw.source, SOURCES, "source"),
    project: optionalString(raw.project, "project"),
    work_id: optionalString(raw.work_id, "work_id"),
  }, raw);
}

export function parseJsonl(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.map((line, index) => parseLine(line, index + 1));
}

export function readStdin() {
  return new Promise((resolve, reject) => {
    const chunks = [];
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => chunks.push(chunk));
    process.stdin.on("end", () => resolve(chunks.join("")));
    process.stdin.on("error", reject);
  });
}

export function isMapped(event) {
  return isNonEmptyString(event.project) && isNonEmptyString(event.work_id);
}

export function parseIsoMs(value, label) {
  if (!isNonEmptyString(value)) fail(label + " must be an ISO timestamp", EXIT_REJECT);
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) fail(label + " must be an ISO timestamp", EXIT_REJECT);
  return ms;
}

export function flagValue(argv, index) {
  const value = argv[index + 1];
  if (!value || value.startsWith("--")) fail("Missing value for " + argv[index], EXIT_USAGE);
  return value;
}

export function fail(message, code) {
  process.stderr.write(message + "\n");
  process.exit(code);
}

function withOptionals(base, raw) {
  const duration = optionalNumber(raw.duration_s, "duration_s");
  const cost = optionalNumber(raw.cost_usd, "cost_usd");
  const meta = optionalObject(raw.meta, "meta");
  return {
    ...base,
    ...(duration === undefined ? {} : { duration_s: duration }),
    ...(cost === undefined ? {} : { cost_usd: cost }),
    ...(meta === undefined ? {} : { meta }),
  };
}

function isoOrFail(value) {
  parseIsoMs(value, "ts");
  return value;
}

function parseLine(line, lineNo) {
  try {
    return JSON.parse(line);
  } catch (err) {
    fail("Invalid JSON on line " + lineNo + ": " + err.message, EXIT_REJECT);
  }
}

function requireEnum(value, allowed, label) {
  if (!allowed.includes(value)) {
    fail(label + " must be one of: " + allowed.join(", "), EXIT_REJECT);
  }
  return value;
}

function optionalNumber(value, label) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    fail(label + " must be a non-negative number", EXIT_REJECT);
  }
  return value;
}

function optionalObject(value, label) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "object" || Array.isArray(value)) {
    fail(label + " must be an object", EXIT_REJECT);
  }
  return value;
}

function optionalString(value, label) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") fail(label + " must be a string", EXIT_REJECT);
  return value;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}
