import { basename } from "node:path";
import { DEFAULT_PREFIX, SCHEMA_VERSION, countBy, pad, sha256File, shortHash } from "../common.mjs";
import { cleanLines } from "./text.mjs";
import { toElements } from "./elements.mjs";
import { walk } from "./walk.mjs";

export function buildRequirements(text, sourcePath, prefix = DEFAULT_PREFIX) {
  const state = walk(toElements(cleanLines(text)));
  const requirements = assignIds(state.raw, prefix);
  const sections = sectionSummaries(state, requirements);
  return {
    schema_version: SCHEMA_VERSION,
    prefix,
    source: { file: basename(sourcePath), sha256: sha256File(sourcePath), title: state.title, metadata: state.metadata },
    counts: countsFor(sections, requirements, state.skipped),
    sections,
    requirements,
    skipped_prose: state.skipped,
  };
}

const tierOf = (item) => (item.modality === "may" ? "soft" : "hard");
const countTier = (requirements, tier) => requirements.filter((r) => r.tier === tier).length;

function scopeOf(item) {
  if (item.sec === null) return "S00";
  return `S${pad(item.sec)}` + (item.sub ? `.${item.sub}` : "");
}

function assignIds(raw, prefix) {
  const counters = new Map();
  return raw.filter((item) => !item.container).map((item) => {
    const scope = scopeOf(item);
    counters.set(scope, (counters.get(scope) ?? 0) + 1);
    const section = item.sec === null ? "S00" : `S${pad(item.sec)}`;
    return {
      id: `${prefix}-${scope}-${pad(counters.get(scope), 3)}`,
      section,
      subsection: item.sub ? `${section}.${item.sub}` : null,
      kind: item.kind, tier: tierOf(item), modality: item.modality, label: item.label, text: item.text,
      lead_in: item.lead_in, heading_path: item.heading_path, line: item.line, hash: shortHash(item.text),
    };
  });
}

function tierCounts(requirements) {
  return { count: requirements.length, hard: countTier(requirements, "hard"), soft: countTier(requirements, "soft") };
}

function sectionSummaries(state, requirements) {
  return [...state.sections].map(([number, { title, subs }]) => {
    const id = `S${pad(number)}`;
    const subsections = [...subs].map(([n, subTitle]) => ({
      id: `${id}.${n}`, title: subTitle, ...tierCounts(requirements.filter((r) => r.subsection === `${id}.${n}`)),
    }));
    const inSection = requirements.filter((r) => r.section === id);
    const count = inSection.length;
    const skipped = state.skipped.filter((s) => s.section === number).length;
    const subTotal = subsections.reduce((sum, s) => sum + s.count, 0);
    return { id, number, title, count, hard: countTier(inSection, "hard"), soft: countTier(inSection, "soft"), root_count: count - subTotal, subsections, skipped_prose: skipped };
  });
}

function countsFor(sections, requirements, skipped) {
  const preamble = requirements.filter((r) => r.section === "S00").length;
  const bySection = Object.fromEntries([...(preamble ? [["S00", preamble]] : []), ...sections.map((s) => [s.id, s.count])]);
  const bySubsection = Object.fromEntries(sections.flatMap((s) => s.subsections.map((sb) => [sb.id, sb.count])));
  const byKind = Object.fromEntries([...countBy(requirements, (r) => r.kind)].sort(([a], [b]) => (a < b ? -1 : 1)));
  return { total: requirements.length, hard: countTier(requirements, "hard"), soft: countTier(requirements, "soft"), by_section: bySection, by_subsection: bySubsection, by_kind: byKind, skipped_prose: skipped.length };
}
