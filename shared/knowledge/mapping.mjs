export const hasText = (value) => String(value ?? "").trim() !== "";

export function mappingState(entry) {
  const links = entry?.links ?? [];
  if (links.some((link) => hasText(link.commentary))) return "linked";
  if (entry?.waiver && hasText(entry.waiver.rationale)) return "waived-" + entry.waiver.status;
  return "unlinked";
}

export function linkProblems(links, { keyOf, known = null }) {
  return links.flatMap((link) => {
    const key = keyOf(link);
    const problems = [];
    if (!hasText(link.commentary)) problems.push({ problem: "empty_commentary", key });
    if (known && !known.has(key)) problems.push({ problem: "dangling_target", key });
    return problems;
  });
}

export function mappingErrors(entries, { idOf, linkStatuses, waiverStatuses, keyFields, entryErrors = () => [] }) {
  const seen = new Set();
  return entries.flatMap((entry) => {
    const id = idOf(entry) ?? "?";
    const errors = seen.has(idOf(entry)) ? [`${id}: duplicate entry`] : [];
    seen.add(idOf(entry));
    if (entry.waiver && !waiverStatuses.includes(entry.waiver.status)) errors.push(`${id}: waiver.status must be one of [${waiverStatuses.join(", ")}]`);
    (entry.links ?? []).forEach((link, i) => {
      if (keyFields.some((f) => !hasText(link[f]))) errors.push(`${id}: link[${i}] needs ${keyFields.join(" and ")}`);
      if (!linkStatuses.includes(link.status)) errors.push(`${id}: link[${i}] status must be one of [${linkStatuses.join(", ")}]`);
    });
    return [...errors, ...entryErrors(entry, id)];
  });
}

export function mappingNodes(sources, entries, { anchor, sourceIdOf = (s) => s.id, entryIdOf = (e) => e.id, memberOf }) {
  const byId = new Map((entries ?? []).map((e) => [entryIdOf(e), e]));
  return sources.map((source) => {
    const id = sourceIdOf(source);
    const entry = byId.get(id);
    return { id, anchors: [anchor], members: (entry?.links ?? []).map(memberOf), needsUse: !entry?.waiver };
  });
}
