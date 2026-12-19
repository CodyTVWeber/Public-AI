import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const COMMAND = "node .cursor/hooks/public-ai-gate.mjs";
const GATE_NAME = "public-ai-gate.mjs";
const INSTALL_NAME = "public-ai-gate-install.mjs";
const HOOKS_REL = ".cursor/hooks.json";
const STUB_MARK = "PUBLIC_AI_GATE_INSTALL";
const ASSET_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
const CLOSED_TIMEOUT = 300;
const OPEN_TIMEOUT = 30;
const SPECS = [
  { event: "preToolUse", timeout: CLOSED_TIMEOUT, failClosed: true },
  { event: "beforeShellExecution", timeout: CLOSED_TIMEOUT, failClosed: true },
  { event: "beforeReadFile", timeout: OPEN_TIMEOUT, failClosed: false },
  { event: "postToolUse", timeout: OPEN_TIMEOUT, failClosed: false },
];

export function ensureCursorHooks(root) {
  copyGate(root);
  return writeHooksFile(root);
}

function copyGate(root) {
  const dest = join(root, ".cursor/hooks", GATE_NAME);
  if (keepForeign(dest)) return;
  for (const name of gateAssets()) copyAsset(root, name);
}

function writeHooksFile(root) {
  const dest = join(root, HOOKS_REL);
  const parsed = readHooks(dest);
  if (parsed.error) return 1;
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, JSON.stringify(fillHooks(parsed.body), null, 2) + "\n");
  return 0;
}

function fillHooks(body) {
  body.version = 1;
  body.hooks = hookMap(body.hooks);
  for (const spec of SPECS) applySpec(body.hooks, spec);
  return body;
}

function applySpec(hooks, spec) {
  const list = Array.isArray(hooks[spec.event]) ? hooks[spec.event].slice() : [];
  const index = list.findIndex(sameCommand);
  const entry = refreshed(index >= 0 ? list[index] : {}, spec);
  if (index >= 0) list[index] = entry;
  else list.push(entry);
  hooks[spec.event] = list;
}

function refreshed(prev, spec) {
  const entry = { ...prev, command: COMMAND, timeout: spec.timeout };
  if (spec.failClosed) entry.failClosed = true;
  else delete entry.failClosed;
  return entry;
}

function readHooks(dest) {
  if (!existsSync(dest)) return { body: {} };
  try {
    return parsedHooks(JSON.parse(readFileSync(dest, "utf8")));
  } catch (err) {
    return badHooks(err);
  }
}

function parsedHooks(body) {
  if (!isRecord(body)) return { error: true };
  return { body };
}

function copyAsset(root, name) {
  const dest = join(root, ".cursor/hooks", name);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, readFileSync(join(ASSET_DIR, name)));
}

function gateAssets() {
  return readdirSync(ASSET_DIR).filter(gateAsset).sort();
}

function gateAsset(name) {
  return name.startsWith("public-ai-gate") && name.endsWith(".mjs");
}

function keepForeign(dest) {
  const marker = markerFile(dest);
  if (!existsSync(marker)) return false;
  return !readFileSync(marker, "utf8").includes(STUB_MARK);
}

function markerFile(dest) {
  const sibling = join(dirname(dest), INSTALL_NAME);
  if (existsSync(sibling)) return sibling;
  return dest;
}

function hookMap(hooks) {
  if (isRecord(hooks)) return hooks;
  return {};
}

function sameCommand(row) {
  return isRecord(row) && row.command === COMMAND;
}

function isRecord(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function badHooks(_err) {
  return { error: true };
}
