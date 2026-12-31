import { parseJson } from "./parse-json.mjs";

const LOCAL_PREFIXES = ["link:", "file:", "workspace:"];
const OBJECT = "object";
const NODE_MODULES = "node_modules/";

export function packagesFromLockfile(text) {
  const parsed = parseJson(text);
  if (!parsed || typeof parsed !== OBJECT) return null;
  const found = new Map();
  for (const pkg of packagesFromPackagesMap(parsed.packages)) addPackage(found, pkg);
  for (const pkg of packagesFromDependenciesTree(parsed.dependencies)) addPackage(found, pkg);
  return [...found.values()];
}

function packagesFromPackagesMap(packages) {
  if (!packages || typeof packages !== OBJECT) return [];
  const out = [];
  for (const [key, meta] of Object.entries(packages)) {
    const pkg = packageFromMeta(key, meta);
    if (pkg) out.push(pkg);
  }
  return out;
}

function packagesFromDependenciesTree(deps, out = []) {
  if (!deps || typeof deps !== OBJECT) return out;
  for (const [name, meta] of Object.entries(deps)) {
    const pkg = packageFromNamedMeta(name, meta);
    if (pkg) out.push(pkg);
    if (meta && typeof meta === OBJECT) packagesFromDependenciesTree(meta.dependencies, out);
  }
  return out;
}

function packageFromMeta(key, meta) {
  if (!key) return null;
  if (!meta || typeof meta !== OBJECT) return null;
  if (meta.link) return null;
  const version = meta.version;
  if (!version || isLocalVersion(version)) return null;
  const name = meta.name || nameFromNodeModulesKey(key);
  if (!name) return null;
  return { name, version };
}

function packageFromNamedMeta(name, meta) {
  if (!meta || typeof meta !== OBJECT) return null;
  if (meta.link) return null;
  const version = meta.version;
  if (!version || isLocalVersion(version)) return null;
  return { name, version };
}

function addPackage(found, pkg) {
  found.set(`${pkg.name}@${pkg.version}`, pkg);
}

function isLocalVersion(version) {
  return LOCAL_PREFIXES.some((prefix) => version.startsWith(prefix));
}

function nameFromNodeModulesKey(key) {
  const index = key.lastIndexOf(NODE_MODULES);
  if (index < 0) return "";
  return key.slice(index + NODE_MODULES.length);
}
