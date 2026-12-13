export const citeAnchor = (id, index) => (index === 0 ? id : id + "--c" + (index + 1));

export function citesOf(req) {
  const extra = Array.isArray(req.citations) ? req.citations : [];
  const all = [{ section: req.section, subsection: req.subsection ?? null, line: req.line, text: req.text }, ...extra.map((c) => ({ section: c.section, subsection: c.subsection ?? null, line: c.line, text: c.text ?? c.quote ?? req.text }))];
  return all.map((c, i) => ({ ...c, anchor: citeAnchor(req.id, i) }));
}

export function citationErrors(requirements) {
  const errors = [];
  for (const req of requirements) {
    if (req.citations === undefined) continue;
    if (!Array.isArray(req.citations)) { errors.push({ rfp_id: req.id, error: "citations must be a list" }); continue; }
    const seen = new Set([req.section + ":" + req.line]);
    for (const c of req.citations) {
      if (!c || typeof c.section !== "string" || !c.section) errors.push({ rfp_id: req.id, error: "citation missing section" });
      else if (seen.has(c.section + ":" + c.line)) errors.push({ rfp_id: req.id, error: "duplicate citation " + c.section + ":" + c.line });
      else seen.add(c.section + ":" + c.line);
    }
  }
  return errors;
}
