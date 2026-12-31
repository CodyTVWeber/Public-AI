import { readFileSync } from "node:fs";

export function readKv(path) {
  return parseKv(readFileSync(path, "utf8"));
}

export function parseKv(text) {
  const record = {};
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const cut = trimmed.indexOf("=");
    if (cut < 1) continue;
    record[trimmed.slice(0, cut)] = trimmed.slice(cut + 1);
  }
  return record;
}

export function formatKv(record) {
  return `${Object.entries(record).map(([key, value]) => `${key}=${value}`).join("\n")}\n`;
}
