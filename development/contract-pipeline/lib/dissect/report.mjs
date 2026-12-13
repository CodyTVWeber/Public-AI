import { escapeCell } from "../common.mjs";

const MIN_TEXT_CHARS = 8;

export function warningsFor(doc) {
  return [...sectionWarnings(doc), ...doc.requirements.flatMap(textWarnings), ...duplicateWarnings(doc.requirements)];
}

function sectionWarnings(doc) {
  const numbers = doc.sections.map((s) => s.number);
  const contiguous = numbers.every((n, i) => n === numbers[0] + i);
  const gaps = contiguous ? [] : [`section numbering gap: [${numbers.join(", ")}]`];
  return [...gaps, ...doc.sections.filter((s) => s.count === 0).map((s) => `${s.id} has zero requirements`)];
}

function textWarnings(req) {
  const text = req.text;
  const found = [];
  if (text.length < MIN_TEXT_CHARS) found.push(`${req.id} very short text: ${JSON.stringify(text)}`);
  if (/^\p{Ll}/u.test(text)) found.push(`${req.id} starts lowercase (wrap/split issue?): ${JSON.stringify(text.slice(0, 40))}`);
  if (text.endsWith(":")) found.push(`${req.id} ends with ':' (lead-in not folded?): ${JSON.stringify(text.slice(0, 40))}`);
  if (text.includes("  ") || text.includes("\f")) found.push(`${req.id} contains stray whitespace`);
  return found;
}

function duplicateWarnings(requirements) {
  const seen = new Map();
  const warnings = [];
  for (const req of requirements) {
    if (seen.has(req.hash)) warnings.push(`${req.id} duplicates text of ${seen.get(req.hash)}`);
    else seen.set(req.hash, req.id);
  }
  return warnings;
}

export function renderInventory(doc, warnings) {
  const c = doc.counts;
  const head = [
    `# Inventory: ${doc.source.title || doc.source.file}`, "",
    `- source: ${doc.source.file} (sha256 ${doc.source.sha256.slice(0, 12)})`,
    `- atomic requirements: ${c.total} (hard ${c.hard}, soft "may" ${c.soft})`,
    `- skipped non-binding prose sentences: ${c.skipped_prose}`,
    "- kinds: " + Object.entries(c.by_kind).map(([k, v]) => `${k}=${v}`).join(", "), "",
"## By section", "", "| Section | Title | Hard | Soft | Total | Skipped prose |", "|---|---|---:|---:|---:|---:|",
  ];
  const rows = [...preambleRow(c, doc.requirements), ...doc.sections.flatMap(sectionRows)];
  const total = [`| **Total** | | **${c.hard}** | **${c.soft}** | **${c.total}** | **${c.skipped_prose}** |`, "", "## Warnings", ""];
  return [...head, ...rows, ...total, ...(warnings.length ? warnings.map((w) => `- ${w}`) : ["- none"])].join("\n");
}

function preambleRow(counts, requirements) {
  if (!("S00" in counts.by_section)) return [];
  const preamble = requirements.filter((req) => req.section === "S00");
  const tier = (name) => preamble.filter((req) => req.tier === name).length;
  return [`| S00 | (preamble) | ${tier("hard")} | ${tier("soft")} | ${counts.by_section.S00} | 0 |`];
}

function sectionRows(s) {
  const rows = [`| ${s.id} | ${escapeCell(s.title)} | ${s.hard} | ${s.soft} | ${s.count} | ${s.skipped_prose} |`];
  for (const sb of s.subsections) rows.push(`| ${sb.id} | ${escapeCell(sb.title)} | ${sb.hard} | ${sb.soft} | ${sb.count} | |`);
  if (s.subsections.length && s.root_count) {
    const subHard = s.subsections.reduce((n, sb) => n + sb.hard, 0);
    const subSoft = s.subsections.reduce((n, sb) => n + sb.soft, 0);
    rows.push(`| ${s.id} (root) | intro outside subsections | ${s.hard - subHard} | ${s.soft - subSoft} | ${s.root_count} | |`);
  }
  return rows;
}
