const ID = String.raw`(?:[A-Z][A-Za-z0-9]{0,3}-\d{1,3}|[A-Z]\d{1,3}|[a-z]\d-[a-z0-9]+(?:-[a-z0-9]+)*)`;
export const ID_RE = new RegExp(String.raw`(?<![\w$-])(${ID})(?![\w-]|\.\d)`, "g");
export const RANGE_RE = new RegExp(String.raw`(?<![\w$-])(${ID})\s*(?:–|—|-|through|to)\s*(${ID})(?![\w-]|\.\d)`, "g");
export const RANGE_TAIL_RE = new RegExp(String.raw`^\s*(?:–|—|-|through|to)\s*(${ID})`);
export const ID_EXACT = new RegExp(String.raw`^${ID}$`);
export const SECTION_RE = /\b(RFP\s+)?(?:Sections?|§§?)\s*(\d+(?:\.\d+)*)((?:\s*(?:,|and|or|through|to|–|—)\s*(?:(?:Sections?|§§?)\s*)?\d+(?:\.\d+)*)*)/g;
export const EXHIBIT_RE = /\b(Exhibit|Schedule)\s+([A-Z])\b(?:\s+items?\s+(\d+|[A-Z]\d+))?/g;
export const HEADING_RE = /^(#{1,6})\s+(\S+)(?:\s+\{([^}]*)\})?(.*)$/;
export const LIST_DEF_RE = new RegExp(String.raw`^\s*[-*]\s+(${ID})(?![\w-]|\.\d)`);
export const PIPE_ROW_DEF_RE = new RegExp(String.raw`^\s*\|\s*(?:\*\*)?(${ID})(?:\*\*)?\s*\|`);
export const ROW_DEF_RE = new RegExp(String.raw`^\s*(${ID})(?![\w-]|\.\d)`);
export const PAREN_DEF_RE = new RegExp(String.raw`\(((${ID})(?:,\s*${ID})*)\)`, "g");
export const NUMBERED_RE = /^\s*(\d+)\.\s+\S/;
export function joinWrapped(lines) {
  return lines.map((line, i) => {
    let [text, j] = [line, i];
    while (/(?:\bSections?|§|\bRFP)\s*$/.test(text) && j + 1 < lines.length && /^\s*(?:\d|Sections?\b)/.test(lines[j + 1])) {
      text = text.replace(/\s*$/, " ") + lines[j + 1].trim();
      j++;
    }
    return text;
  });
}
function idParts(id) {
  const m = /^(.*?)(\d+)$/.exec(id);
  return m ? { prefix: m[1], num: Number(m[2]), width: m[2].length } : null;
}
function expandRange(a, b) {
  const [pa, pb] = [idParts(a), idParts(b)];
  if (!pa || !pb || pa.prefix !== pb.prefix || pb.num < pa.num || pb.num - pa.num > 200) return [a, b];
  return Array.from({ length: pb.num - pa.num + 1 }, (_, k) => pa.prefix + String(pa.num + k).padStart(pa.width, "0"));
}
export function idsIn(text) {
  const found = [];
  const taken = [];
  for (const m of text.matchAll(RANGE_RE)) {
    taken.push([m.index, m.index + m[0].length]);
    for (const id of expandRange(m[1], m[2])) found.push(id);
  }
  for (const m of text.matchAll(ID_RE)) {
    if (m[1] !== "SHA-256" && !/^\.\w/.test(text.slice(m.index + m[0].length)) && !taken.some(([s, e]) => m.index >= s && m.index < e)) found.push(m[1]);
  }
  return found;
}
function sectionList(first, tail) {
  const nums = [first];
  const parts = [...tail.matchAll(/(,|and|or|through|to|–|—)?\s*(?:(?:Sections?|§§?)\s*)?(\d+(?:\.\d+)*)/g)];
  for (const p of parts) {
    const n = p[2];
    const prev = nums[nums.length - 1];
    if (/through|to|–|—/.test(p[1] ?? "") && !n.includes(".") && !prev.includes(".") && Number(n) > Number(prev)) {
      for (let k = Number(prev) + 1; k <= Number(n); k++) nums.push(String(k));
    } else nums.push(n);
  }
  return nums;
}
export function sectionsIn(text, doc) {
  const found = [];
  for (const m of text.matchAll(SECTION_RE)) {
    const scope = m[1] ? "RFP" : doc;
    for (const n of sectionList(m[2], m[3] ?? "")) found.push(`${scope} §${n}`);
  }
  return found;
}
export const exhibitsIn = (text) => [...text.matchAll(EXHIBIT_RE)].map((m) => (m[3] ? `${m[1]} ${m[2]} item ${m[3]}` : `${m[1]} ${m[2]}`));
export const cleanText = (text) => String(text).replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim();
export function sectionText(lines, i) {
  const out = [lines[i].replace(/^#+\s*/, "").replace(/\{[^}]*\}\s*/, "")];
  for (let j = i + 1; j < lines.length && out.join(" ").length < 600; j++) {
    if (HEADING_RE.test(lines[j])) break;
    if (lines[j].trim() && !/^\s*```/.test(lines[j])) out.push(lines[j].trim());
  }
  return cleanText(out.join(" "));
}
