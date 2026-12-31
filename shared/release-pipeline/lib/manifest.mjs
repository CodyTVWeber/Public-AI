import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

export function writeManifest(dir) {
  const lines = listFiles(dir).filter((file) => file !== MANIFEST).map((file) => hashLine(dir, file));
  writeFileSync(join(dir, MANIFEST), `${lines.join("\n")}\n`);
}

export function manifestOk(dir) {
  return readManifest(dir) === currentManifest(dir);
}

export function assertManifest(dir) {
  if (!manifestOk(dir)) throw new Error("packet manifest mismatch");
}

function readManifest(dir) {
  try {
    return readFileSync(join(dir, MANIFEST), "utf8");
  } catch {
    return "";
  }
}

function currentManifest(dir) {
  return `${listFiles(dir).filter((file) => file !== MANIFEST).map((file) => hashLine(dir, file)).join("\n")}\n`;
}

function hashLine(dir, file) {
  const hash = createHash("sha256").update(readFileSync(join(dir, file))).digest("hex");
  return `${hash}  ${file}`;
}

function listFiles(dir) {
  const out = [];
  walk(dir, dir, out);
  return out.sort();
}

function walk(root, dir, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(root, full, out);
    else out.push(relative(root, full));
  }
}

const MANIFEST = "manifest.sha256";
