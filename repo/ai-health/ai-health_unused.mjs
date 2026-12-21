import { parseFront } from "./ai-health_frontmatter.mjs";
import { absOf, gitFiles, readText } from "./ai-health_fs.mjs";
import { MANIFEST_REL, SKILL_FILE, YOUNG_DAYS } from "./ai-health_const.mjs";
import { fileAgeDays, fileChurn } from "./ai-health_age.mjs";
import { buildGraph } from "./ai-health_graph.mjs";

export function unusedReport(root) {
  const graph = buildGraph(root);
  const slash = slashOnlyNames(root);
  const rows = graph.files.map((rel) => scoreFile({ root, rel, graph, slash })).filter(Boolean);
  return { advisory: true, unused: rows, graphSize: graph.files.length };
}

function scoreFile(job) {
  if (exempt(job)) return null;
  const inbound = job.graph.inbound[job.rel] || 0;
  if (inbound > 0) return null;
  return {
    path: job.rel,
    inbound,
    churn: fileChurn(job.root, job.rel),
    ageDays: fileAgeDays(job.root, job.rel),
  };
}

function exempt(job) {
  if (fileAgeDays(job.root, job.rel) < YOUNG_DAYS) return true;
  if (job.rel.startsWith("experimental/")) return true;
  if (lowerLevelShared(job.rel)) return true;
  if (job.rel.endsWith(SKILL_FILE) && job.slash.has(skillNameOf(job.rel))) return true;
  return false;
}

function lowerLevelShared(rel) {
  return rel.startsWith("shared/") && rel.endsWith(".md");
}

function slashOnlyNames(root) {
  const names = new Set();
  const manifest = readManifest(root);
  for (const name of manifest.slashOnly || []) names.add(name);
  for (const name of manifest.aliases || []) names.add(name);
  for (const rel of gitFiles(root).filter((item) => item.endsWith(SKILL_FILE))) {
    const parsed = parseFront(readText(absOf(root, rel)) || "");
    if (parsed.slashOnly) names.add(parsed.name);
  }
  return names;
}

function readManifest(root) {
  try {
    return JSON.parse(readText(absOf(root, MANIFEST_REL)) || "{}");
  } catch {
    return {};
  }
}

function skillNameOf(rel) {
  const parts = rel.split("/");
  return parts[parts.length - 2] || "";
}
