import { fieldOf, frontmatterOf } from "../../shared/measure-eager-context_roots.mjs";

export function validSkillFront(text) {
  const parsed = parseFront(text);
  if (!parsed.raw) return { ok: false, why: "missing frontmatter" };
  if (!parsed.name) return { ok: false, why: "missing name" };
  if (!parsed.description) return { ok: false, why: "missing description" };
  return { ok: true, why: "", parsed };
}

export function parseFront(text) {
  const front = frontmatterOf(String(text || ""));
  return {
    raw: front,
    name: fieldOf(front, "name") || "",
    description: fieldOf(front, "description") || "",
    slashOnly: fieldOf(front, "disable-model-invocation") === "true",
  };
}

export function redirectsToAgents(text) {
  const body = String(text || "");
  if (body.includes("@AGENTS.md")) return true;
  if (/see AGENTS\.md/i.test(body)) return true;
  return false;
}

export function hasGuardrails(text) {
  return String(text || "").includes("ai-guardrails:begin");
}
