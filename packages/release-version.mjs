const PART_COUNT = 3;
const PLACEHOLDERS = new Set(["0", "0.0.0", "0-local"]);
const SYNC_TAG = "public-ai-sync-v";

export function nextSharedVersion(versions) {
  return nextPatch(highestReleaseVersion(versions));
}

export function highestReleaseVersion(versions) {
  const real = realReleaseVersions(versions);
  if (real.length === 0) throw new Error("no committed release version");
  return maxVersion(real);
}

export function versionsFromTagNames(names) {
  const out = [];
  for (const name of names) {
    const version = versionFromTagName(name);
    if (version) out.push(version);
  }
  return out;
}

export function parseReleaseVersion(raw) {
  const value = String(raw || "").trim();
  if (!value) throw new Error("missing version");
  const version = value.startsWith("v") ? value.slice(1) : value;
  if (!isSemver(version)) {
    throw new Error(`not major.minor.patch: ${value}`);
  }
  return version;
}

export function nextPatch(version) {
  if (!isSemver(version)) {
    throw new Error("release-version: not major.minor.patch");
  }
  const parts = String(version).split(".");
  return `${parts[0]}.${parts[1]}.${Number(parts[2]) + 1}`;
}

export function maxVersion(versions) {
  return versions.reduce((best, next) => (compareSemver(best, next) >= 0 ? best : next));
}

export function realReleaseVersions(versions) {
  return versions.filter((version) => !isPlaceholder(version) && isSemver(version));
}

export function isPlaceholder(version) {
  return PLACEHOLDERS.has(String(version));
}

function versionFromTagName(name) {
  const raw = String(name || "");
  if (raw.startsWith(SYNC_TAG)) return takeSemver(raw.slice(SYNC_TAG.length));
  if (raw.startsWith("v")) return takeSemver(raw.slice(1));
  return "";
}

function takeSemver(version) {
  return isSemver(version) ? version : "";
}

function compareSemver(left, right) {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let i = 0; i < PART_COUNT; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function isSemver(version) {
  const parts = String(version).split(".");
  return parts.length === PART_COUNT && parts.every((part) => /^\d+$/.test(part));
}
