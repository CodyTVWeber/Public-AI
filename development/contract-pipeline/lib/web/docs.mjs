import { EXIT, die } from "../common.mjs";
import { escapeHtml } from "../html.mjs";

const HEADING = /^(#{1,6})\s+(\S+)\s*(.*)$/;
const SHOWN = /^\{([^}]*)\}\s*(.*)$/;
const FENCE = "```";

export const slug = (text) =>
  String(text).toLowerCase().replaceAll("§", "s").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
export const anchorOf = (address) => slug(address);

export function parseDocSpecs(spec) {
  return String(spec ?? "").split(",").filter((s) => s.trim()).map((pair) => {
    const at = pair.indexOf("=");
    if (at < 1) die(`--docs entry must be NAME=PATH, got '${pair}'`, EXIT.USAGE);
    return { name: pair.slice(0, at).trim(), path: pair.slice(at + 1).trim() };
  });
}

export function parseDoc(name, text) {
  const doc = { name, slug: slug(name), title: name, intro: [], pages: [], clauses: new Map() };
  let current = null;
  for (const line of text.split("\n")) {
    const m = line.startsWith(FENCE) || current?.fenced ? null : line.match(HEADING);
    if (line.startsWith(FENCE) && current) current.fenced = !current.fenced;
    if (!m) (current ? current.body : doc.intro).push(line);
    else if (m[1].length === 1) doc.title = `${m[2]} ${m[3]}`.trim();
    else current = addClause({ doc, level: m[1].length, address: m[2], rest: m[3].trim() });
  }
  return doc;
}

function addClause({ doc, level, address, rest }) {
  const shown = rest.match(SHOWN);
  return registerClause(doc, { level, address, shown: shown ? shown[1] : address, title: (shown ? shown[2] : rest).trim() });
}

export function registerClause(doc, { level, address, shown, title }) {
  if (doc.clauses.has(address)) die(`${doc.name}: duplicate address ${address}`, EXIT.INPUT);
  const anchor = anchorOf(address);
  if ([...doc.clauses.values()].some((c) => c.anchor === anchor)) die(`${doc.name}: address ${address} collides with another anchor`, EXIT.INPUT);
  if (level <= 2 || doc.pages.length === 0) doc.pages.push({ address, slug: slug(address), clauses: [] });
  const page = doc.pages.at(-1);
  const clause = { doc: doc.name, address, shown, title, anchor, page, level, body: [], fenced: false };
  page.clauses.push(clause);
  doc.clauses.set(address, clause);
  return clause;
}

export const addressesOf = (docs) => ({
  docs: Object.fromEntries(docs.map((d) => [d.name, { addresses: [...d.clauses.keys()] }])),
});

export function plainText(lines) {
  return lines.filter((l) => !l.startsWith(FENCE)).join(" ").replace(/\s+/g, " ").trim();
}

export function labelOf(clause) {
  const words = plainText(clause.body).split(" ");
  const text = clause.title || words.slice(0, 7).join(" ") + (words.length > 7 ? " …" : "");
  return `${clause.address} ${text}`.trim();
}

function parseBlocks(lines) {
  const blocks = [];
  let para = [];
  let fence = null;
  const flush = () => { if (para.length) blocks.push({ kind: "p", text: para.join(" ") }); para = []; };
  for (const raw of lines) {
    if (fence) {
      if (raw.startsWith(FENCE)) { blocks.push({ kind: "pre", text: fence.join("\n") }); fence = null; } else fence.push(raw);
    } else if (raw.startsWith(FENCE)) { flush(); fence = []; }
    else if (raw.startsWith("- ")) { flush(); blocks.push({ kind: "li", text: raw.slice(2).trim() }); }
    else if (raw.trim()) para.push(raw.trim());
    else flush();
  }
  flush();
  return blocks;
}

function renderBlocks(blocks, lead) {
  const out = [];
  blocks.forEach((b, i) => {
    const prefix = i === 0 && lead && b.kind === "p" ? `<span class="num">${escapeHtml(lead)}</span> ` : "";
    if (b.kind === "li") out.push(`<li>${escapeHtml(b.text)}</li>`);
    else out.push(b.kind === "pre" ? `<pre class="tbl">${escapeHtml(b.text)}</pre>` : `<p>${prefix}${escapeHtml(b.text)}</p>`);
  });
  return out;
}

export function renderBody(lines, lead = "") {
  const blocks = parseBlocks(lines);
  const html = renderBlocks(blocks, lead);
  const grouped = [];
  html.forEach((item, i) => {
    const list = item.startsWith("<li>");
    const open = list && !html[i - 1]?.startsWith("<li>") ? "<ul>" : "";
    const close = list && !html[i + 1]?.startsWith("<li>") ? "</ul>" : "";
    grouped.push(open + item + close);
  });
  const leadOnly = lead && blocks[0]?.kind !== "p" ? [`<p><span class="num">${escapeHtml(lead)}</span></p>`] : [];
  return [...leadOnly, ...grouped].join("\n");
}
