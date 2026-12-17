export function sectionsOf(markdown) {
  const HEADING = /^(#{1,6}) (.*)$/;
  const slug = (text) => text.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replaceAll(" ", "-");
  const seen = new Map();
  const sections = [];
  let fenced = false;
  for (const line of markdown.split("\n")) {
    const heading = fenced ? null : HEADING.exec(line);
    if (line.startsWith("```")) fenced = !fenced;
    if (heading) {
      const base = slug(heading[2].replace(/[`*]/g, ""));
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      sections.push({ level: heading[1].length, heading: heading[2], anchor: count ? `${base}-${count}` : base, lines: [] });
    } else if (sections.length) sections[sections.length - 1].lines.push(line);
  }
  return sections.map(({ lines, ...section }) => ({ ...section, text: lines.join("\n").trim() }));
}
