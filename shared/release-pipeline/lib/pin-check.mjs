import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function checkPin(root) {
  const pin = readTrim(join(root, PIN_FILE));
  if (!pin) return { ok: false, reason: "pinned commit missing" };
  const synced = readTrim(join(root, SYNC_DIR, SYNC_FILE));
  if (!synced) return { ok: false, reason: "synced commit missing" };
  if (pin !== synced) return { ok: false, reason: "synced commit mismatch" };
  return { ok: true, commit: pin };
}

function readTrim(path) {
  if (!existsSync(path)) return "";
  return readFileSync(path, "utf8").trim();
}

const PIN_FILE = "release-pipeline.pin";
const SYNC_DIR = ".public-ai";
const SYNC_FILE = "SYNC_COMMIT";
