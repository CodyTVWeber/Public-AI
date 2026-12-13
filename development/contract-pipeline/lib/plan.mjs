import { SCHEMA_VERSION } from "./common.mjs";

const SPECIAL_CHUNKS = { defer: ["DEFERRED", "Deferred"], na: ["NA", "Not applicable"] };

export function scaffoldPlan(doc, decisions) {
  const state = new Map((decisions?.decisions ?? []).map((d) => [d.rfp_id, d.state]));
  const titles = new Map(doc.sections.map((s) => [s.id, s.title]));
  const chunks = new Map();
  for (const req of doc.requirements) {
    const special = SPECIAL_CHUNKS[state.get(req.id)];
    const key = special ? special[0] : req.section;
    if (!chunks.has(key)) chunks.set(key, newChunk(key, chunks.size + 1, special?.[1] ?? titles.get(key) ?? key));
    chunks.get(key).requirement_ids.push(req.id);
  }
  return { schema_version: SCHEMA_VERSION, chunks: [...chunks.values()] };
}

function newChunk(key, order, title) {
  return { id: `M-${key}`, order, title, targets: [], depends_on: [], requirement_ids: [] };
}

export function checkPlan(plan, requirements) {
  const known = new Set(requirements.map((r) => r.id));
  const chunkIds = new Set(plan.chunks.map((c) => c.id));
  const seen = new Map();
  const errors = [];
  for (const chunk of plan.chunks) {
    for (const id of chunk.requirement_ids ?? []) {
      if (!known.has(id)) errors.push(`${chunk.id}: unknown requirement ${id}`);
      if (seen.has(id)) errors.push(`${id} mapped twice (${seen.get(id)}, ${chunk.id})`);
      seen.set(id, chunk.id);
    }
    for (const dep of chunk.depends_on ?? []) if (!chunkIds.has(dep)) errors.push(`${chunk.id}: unknown dependency ${dep}`);
  }
  return [...errors, ...requirements.filter((r) => !seen.has(r.id)).map((r) => `${r.id} unmapped`)];
}

export function renderPlan(plan, requirements) {
  const byId = new Map(requirements.map((r) => [r.id, r]));
  const mapped = plan.chunks.reduce((n, c) => n + c.requirement_ids.length, 0);
  const head = ["# Plan", "", `- chunks: ${plan.chunks.length}`, `- requirements mapped: ${mapped} of ${requirements.length}`, ""];
  return [...head, ...plan.chunks.flatMap((chunk) => renderChunk(chunk, byId))].join("\n");
}

function renderChunk(chunk, byId) {
  const lines = [`## ${chunk.order}. ${chunk.id} — ${chunk.title} (${chunk.requirement_ids.length})`, ""];
  if (chunk.targets?.length) lines.push("targets: " + chunk.targets.join(", "), "");
  const items = chunk.requirement_ids.filter((id) => byId.has(id)).map((id) => `- ${id}: ${byId.get(id).text.slice(0, 110)}`);
  return [...lines, ...items, ""];
}
