const FLAGS = {
  vague: {
    pattern: /\b(?:appropriate|reasonable|sufficient|necessary|applicable|qualified|equivalent|as soon as practical|where appropriate|material|substantial|complete|current|agreed|established|minimum|major|etc)\b/i,
    question: "Which measurable criterion defines this term?",
  },
  deferral: {
    pattern: /\b(?:future|separately priced|subsequent|optional|later phase|following contract|deferred|post-launch|may be proposed)\b/i,
    question: "Is this in scope for this contract, or deferred? Where is it recorded?",
  },
  choice: {
    pattern: /\b(?:or equivalent|unless|alternative|preferably|whichever|and\/or|at its discretion)\b/i,
    question: "Which option is chosen, and what is the default?",
  },
};

export const DECISION_STATES = ["decided", "defer", "na"];
const ANSWER_FIELDS = ["decision", "state", "decided_by", "rationale"];

export function buildQuestions(requirements) {
  const flagged = requirements
    .map((req) => ({ req, flags: Object.keys(FLAGS).filter((name) => FLAGS[name].pattern.test(req.text)) }))
    .filter(({ flags }) => flags.length > 0);
  return flagged.map(({ req, flags }, i) => ({
    id: `Q-${String(i + 1).padStart(3, "0")}`,
    rfp_id: req.id,
    flags,
    question: flags.map((f) => FLAGS[f].question).join(" "),
    text: req.text,
    decision: null, state: null, decided_by: null, rationale: null,
  }));
}

export function mergeExisting(questions, existing) {
  const previous = new Map((existing?.decisions ?? []).map((d) => [d.rfp_id, d]));
  return questions.map((q) => {
    const prev = previous.get(q.rfp_id);
    return prev ? { ...q, ...Object.fromEntries(ANSWER_FIELDS.map((k) => [k, prev[k] ?? null])) } : q;
  });
}

export function validateDecisions(doc, requirements) {
  const ids = new Set(requirements.map((r) => r.id));
  return (doc.decisions ?? []).flatMap((d) => {
    const label = d.id ?? "?";
    const errors = [];
    if (!ids.has(d.rfp_id)) errors.push(`${label}: unknown rfp_id ${JSON.stringify(d.rfp_id)}`);
    if (!DECISION_STATES.includes(d.state)) errors.push(`${label}: state must be one of [${DECISION_STATES.join(", ")}], got ${JSON.stringify(d.state)}`);
    for (const key of ["decision", "decided_by", "rationale"]) {
      if (!String(d[key] ?? "").trim()) errors.push(`${label}: empty ${key}`);
    }
    return errors;
  });
}

export function renderQuestions(doc, questions) {
  const head = [
    "# Clarifying questions", "",
    `- flagged requirements: ${questions.length} of ${doc.requirements.length}`,
    "- answer in decisions.json (state: decided|defer|na; decision, decided_by, rationale required)", "",
  ];
  const body = questions.flatMap((q) => [`## ${q.id} — ${q.rfp_id} [${q.flags.join(", ")}]`, "", `> ${q.text}`, "", `Q: ${q.question}`, ""]);
  return [...head, ...body, ...skippedSection(doc.skipped_prose ?? [])].join("\n");
}

function skippedSection(skipped) {
  if (skipped.length === 0) return [];
  const label = (s) => `S${String(s.section ?? 0).padStart(2, "0")}`;
  return ["## Skipped non-binding prose (confirm none is binding)", "", ...skipped.map((s) => `- line ${s.line} (${label(s)}): ${s.text}`)];
}
