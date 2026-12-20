import { absOf, readText } from "./ai-health_fs.mjs";
import { aiFiles } from "./ai-health_graph.mjs";

export function generalizeReport(root) {
  const docs = aiFiles(root).map((rel) => ({ rel, text: readText(absOf(root, rel)) || "" }));
  return {
    advisory: true,
    clusters: imperativeClusters(docs),
    specifics: hardcoded(docs),
    deletes: [],
  };
}

function imperativeClusters(docs) {
  const map = new Map();
  for (const doc of docs) {
    for (const line of imperativeLines(doc.text)) {
      const list = map.get(line) || [];
      list.push(doc.rel);
      map.set(line, list);
    }
  }
  return [...map.entries()]
    .filter(([, files]) => new Set(files).size >= CLUSTER_MIN)
    .map(([line, files]) => ({ line, files: [...new Set(files)] }));
}

function imperativeLines(text) {
  return text.split("\n")
    .map((line) => line.replace(/^[-*]\s+/, "").trim())
    .filter((line) => IMPERATIVE.test(line) && line.length >= LINE_MIN);
}

function hardcoded(docs) {
  const hits = [];
  for (const doc of docs) {
    if (!genericPath(doc.rel)) continue;
    for (const line of doc.text.split("\n")) {
      if (SPECIFIC.test(line)) hits.push({ path: doc.rel, line: line.trim().slice(0, 120) });
    }
  }
  return hits.slice(0, HIT_CAP);
}

function genericPath(rel) {
  return rel.startsWith("shared/") || rel.endsWith("SKILL.md") || rel === "AGENTS.md";
}

const IMPERATIVE = /^(Run|Never|Always|Use|Do|Read|Write|Keep|Skip|Stop)\b/;
const SPECIFIC = /(?:\/Users\/|\/home\/|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|hostname\s*=)/;
const CLUSTER_MIN = 3;
const LINE_MIN = 16;
const HIT_CAP = 40;
