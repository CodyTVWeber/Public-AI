import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseKv } from "./kv-record.mjs";

export function readBypass(root, config) {
  const path = join(root, config.gate.flag_file);
  if (!existsSync(path)) return { value: "", present: false };
  const record = parseKv(readFileSync(path, "utf8"));
  const value = record[config.gate.flag_key] || "";
  return { value, present: true };
}

export function bypassState(root, config) {
  const flag = readBypass(root, config);
  if (!flag.present) return "missing";
  if (flag.value === "on" || flag.value === "off") return flag.value;
  return "invalid";
}
