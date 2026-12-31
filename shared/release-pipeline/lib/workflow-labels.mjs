import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function workflowLabels(root, dir) {
  const path = join(root, dir);
  if (!existsSync(path)) return [];
  return readdirSync(path)
    .filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"))
    .flatMap((name) => labelsIn(readFileSync(join(path, name), "utf8")));
}

function labelsIn(text) {
  const labels = [];
  for (const line of text.split("\n")) {
    const match = line.match(/runs-on:\s*(.+)$/);
    if (!match) continue;
    labels.push(...splitLabels(match[1]));
  }
  return labels;
}

function splitLabels(raw) {
  return raw.replace(/[\[\]'"]/g, "").split(",").map((item) => item.trim()).filter(Boolean);
}
