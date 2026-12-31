export const NETWORK_CODES = [
  "ENOTFOUND",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "ENETUNREACH",
  "ECONNRESET",
  "UND_ERR_CONNECT_TIMEOUT",
  "AbortError",
];

const DEFAULT_PROBE_MS = 5000;
const ENCODED_AT = "%40";
const AT_SIGN = "@";

export async function probeRegistry(opts) {
  return probeWithTimeout(opts);
}

export function errorLooksOffline(error) {
  if (!error) return false;
  if (typeof error === "string") return textLooksOffline(error);
  const parts = [error.code, error.name, error.message, error.cause?.code];
  return textLooksOffline(parts.filter(Boolean).join(" "));
}

export function textLooksOffline(text) {
  const hay = String(text || "");
  return NETWORK_CODES.some((code) => hay.includes(code));
}

export function packumentUrl(registry, name) {
  const base = String(registry).replace(/\/+$/, "");
  return `${base}/${encodePackageName(name)}`;
}

async function probeWithTimeout(opts) {
  const fetchImpl = opts.fetchImpl || fetch;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_PROBE_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const result = await attemptHead({
    fetchImpl,
    registry: opts.registry,
    signal: controller.signal,
  });
  clearTimeout(timer);
  return result;
}

async function attemptHead(opts) {
  try {
    return await headRegistry(opts);
  } catch (error) {
    return offlineFromError(error);
  }
}

async function headRegistry(opts) {
  await opts.fetchImpl(opts.registry, { method: "HEAD", signal: opts.signal });
  return { online: true };
}

function offlineFromError(error) {
  return { online: false, error };
}

function encodePackageName(name) {
  return encodeURIComponent(name).replace(ENCODED_AT, AT_SIGN);
}

export { DEFAULT_PROBE_MS };
