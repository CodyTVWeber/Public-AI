export const SAFETY_LEVELS = ["local-write", "read-only", "never-write"];

export const DEFAULT_METHODS = [
  { id: "ai-local-run", rank: 1, kind: "ai", writes: true, label: "AI: local run", how: "Play a scenario in a local sandbox. Writes land only at local-write checkpoints." },
  { id: "ai-observe", rank: 2, kind: "ai", label: "AI: observe telemetry", how: "Read logs, traces, and metrics. Read only." },
  { id: "ai-query-data", rank: 3, kind: "ai", label: "AI: query data", how: "Query the sandbox database, or run read-only SELECTs elsewhere. Never a write." },
  { id: "ai-read-code", rank: 4, kind: "ai", label: "AI: read code", how: "Read the latest default branch, never a stale checkout." },
  { id: "ai-read-docs", rank: 5, kind: "ai", label: "AI: read docs or tickets", how: "Search the docs, wiki, and tickets." },
  { id: "ask-human", rank: 6, kind: "human", label: "Ask a human", how: "Last: only for intent, ownership, or a decision no AI method can settle." },
];

export const needsResolution = (gap) => gap.status !== "clarified";

const rankOf = (methods, id) => methods.find((m) => m.id === id)?.rank ?? Infinity;

function methodViolations(methods) {
  const bad = [];
  const ranks = methods.map((m) => m.rank);
  if (new Set(ranks).size !== ranks.length) bad.push("methods: duplicate rank");
  if (ranks.some((r, i) => i > 0 && r < ranks[i - 1])) bad.push("methods: listed out of rank order");
  const lastAi = Math.max(0, ...methods.filter((m) => m.kind === "ai").map((m) => m.rank));
  if (methods.some((m) => m.kind === "human" && m.rank < lastAi)) bad.push("methods: a human method ranks before an AI method");
  return bad;
}

function checkpointViolations(checkpoints) {
  return checkpoints
    .filter((c) => !SAFETY_LEVELS.includes(c.safety))
    .map((c) => `checkpoint ${c.id}: unknown safety "${c.safety}"`);
}

function stepSafetyViolations(step, method, safeties) {
  const bad = [];
  if (!method.writes && safeties.includes("local-write")) bad.push(`${method.id} names a local-write checkpoint; only a method that writes may`);
  if (method.writes && safeties.includes("never-write")) bad.push(`${method.id} names a never-write checkpoint`);
  if (method.writes && !step.scenario) bad.push(`${method.id} needs a scenario`);
  if (!method.writes && step.scenario) bad.push("only a method that writes carries a scenario");
  return bad;
}

const idsOf = (list) => new Set((list ?? []).map((e) => e.id));

function refViolations(step, model) {
  const bad = [];
  if (model.people && step.owner && !idsOf(model.people).has(step.owner)) bad.push(`unknown owner "${step.owner}"`);
  if (model.scenarios && step.scenario && !idsOf(model.scenarios).has(step.scenario)) bad.push(`unknown scenario "${step.scenario}"`);
  const named = (model.people ?? []).filter((p) => step.action?.includes(p.name));
  for (const p of named) bad.push(`action names ${p.name} in free text; use the owner ref`);
  return bad;
}

function stepViolations(step, model) {
  const method = model.methods.find((m) => m.id === step.method);
  if (!method) return [`unknown method "${step.method}"`];
  const bad = step.action ? [] : ["empty action"];
  const found = (step.checkpoints ?? []).map((id) => [id, model.checkpoints.find((c) => c.id === id)]);
  for (const [id, cp] of found) if (!cp) bad.push(`unknown checkpoint "${id}"`);
  const safeties = found.flatMap(([, cp]) => (cp ? [cp.safety] : []));
  return [...bad, ...refViolations(step, model), ...stepSafetyViolations(step, method, safeties)];
}

function gapViolations(gap, model) {
  const steps = gap.resolveBy ?? [];
  if (gap.nextSteps !== undefined) return ["carries nextSteps; resolveBy is the only source of next steps"];
  if (!needsResolution(gap)) return steps.length ? [`a clarified gap carries no resolveBy`] : [];
  if (!steps.length) return ["needs at least one resolveBy"];
  const bad = steps.flatMap((s) => stepViolations(s, model));
  const ranks = steps.map((s) => rankOf(model.methods, s.method));
  if (ranks.some((r, i) => i > 0 && r < ranks[i - 1])) bad.push("resolveBy is not ordered by method rank, so a human step may precede an AI step");
  return bad;
}

export function resolutionViolations(model) {
  const gaps = model.gaps.flatMap((g) => gapViolations(g, model).map((m) => `gap ${g.id}: ${m}`));
  return [...methodViolations(model.methods), ...checkpointViolations(model.checkpoints), ...gaps];
}

export function todoItems({ methods, gaps, gapLabel = (g) => g.id, people = [], scenarios = [] }) {
  const items = gaps.filter(needsResolution).flatMap((gap) =>
    (gap.resolveBy ?? []).map((step, index) => ({
      gap: { id: gap.id, label: gapLabel(gap) },
      step,
      index,
      action: step.action,
      method: methods.find((m) => m.id === step.method),
      owner: step.owner ?? gap.owner,
      ownerLabel: people.find((p) => p.id === (step.owner ?? gap.owner))?.name,
      scenarioLabel: scenarios.find((s) => s.id === step.scenario)?.title,
      checkpoints: step.checkpoints ?? [],
      scenario: step.scenario,
    })),
  );
  return items.sort((a, b) => a.method.rank - b.method.rank || a.index - b.index);
}

export const nextUp = (items, count = 3) => items.filter((i) => i.index === 0).slice(0, count);

export const groupByMethod = (methods, items) =>
  methods.map((method) => ({ method, items: items.filter((i) => i.method.id === method.id) }));

export const TONE_BY_SAFETY = { "read-only": "go", "local-write": "warn", "never-write": "issue" };
