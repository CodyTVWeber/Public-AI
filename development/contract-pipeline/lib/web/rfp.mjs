import { a, h, page, paths, tierLabel } from "./layout.mjs";
import { slug } from "./docs.mjs";
import { markerHtml } from "./markers.mjs";
import { viewToolbar } from "./view.mjs";
import { skinOf } from "./skins.mjs";
import { refId, requirementGloss } from "./labels.mjs";

const DEPTH = 0;
const LABEL = /^([A-Z][A-Za-z .&/-]{1,40}):\s+(\S.*)$/;
const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
const escapeRe = (s) => s.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&");

function locate(cite, lines) {
  const probe = norm(cite.text).slice(0, 24);
  const start = Math.max(0, (cite.line ?? 1) - 1);
  for (const at of [start, start - 1, start + 1, start - 2, start + 2]) {
    if (at >= 0 && at < lines.length && norm(lines[at]).includes(probe)) return at;
  }
  return Math.min(start, lines.length - 1);
}

function headingMarks(model, lines) {
  const marks = new Map();
  let from = 0;
  for (const sec of model.sections.values()) {
    const at = sec.number ? lines.findIndex((l, i) => i >= from && new RegExp("^" + sec.number + "\\.\\s+" + escapeRe(sec.title) + "$", "i").test(l.trim())) : -1;
    if (at < 0) continue;
    marks.set(at, { kind: "sec", sec });
    from = at;
    for (const [sub, title] of sec.subsections) {
      const sAt = lines.findIndex((l, i) => i > at && new RegExp("^" + escapeRe(sub.replace(/^S0*/, "")) + "\\.?\\s+" + escapeRe(title) + "$", "i").test(l.trim()));
      if (sAt >= 0) marks.set(sAt, { kind: "sub", sub });
    }
  }
  return marks;
}

function lineAnchors(model, lines) {
  const map = new Map();
  for (const item of model.items) {
    for (const cite of item.cites) {
      const at = locate(cite, lines);
      if (!map.has(at)) map.set(at, []);
      map.get(at).push({ item, anchor: cite.anchor });
    }
  }
  return map;
}


function destinations(model, item) {
  const seen = new Set();
  for (const l of item.links) {
    const id = l.clause ? refId(l.doc, l.clause) : (l.doc + " " + l.address).trim();
    seen.add(id);
  }
  const ids = [...seen];
  if (ids.length === 0) return ["see note"];
  return ids.length > 3 ? [...ids.slice(0, 3), "+" + (ids.length - 3)] : ids;
}

const markOf = (model) => (item) => ({ href: paths.xref(item), id: item.id.replace(/^RFP-/, ""), gloss: requirementGloss(item.req, model.labels?.requirements), dests: destinations(model, item), title: tierLabel(item) + " " + item.id, kind: item.tier === "hard" ? "hard" : "soft" });

function blockClass(line, text, front) {
  if (front) return LABEL.test(text) ? "mast" : "mast-title";
  if (/^\s{2,}\d+\.\s/.test(line)) return "ol-item";
  return "";
}

function lineHtml(text, cls) {
  const m = cls === "mast" ? text.match(LABEL) : null;
  return m ? "<strong>" + h(m[1]) + ":</strong> " + h(m[2]) : h(text);
}

function blockTag(block) {
  const single = block.lines.length === 1 && !block.cls;
  const sub = single && /^[A-Z]/.test(block.raw[0]) && !/[.:;,)]$/.test(block.raw[0]) && block.raw[0].split(" ").length <= 10;
  const cls = block.cls || (sub ? "subhead" : "");
  return "<p" + (cls ? ' class="' + cls + '"' : "") + ">" + block.lines.join(" ") + markerHtml(block.marks) + "</p>";
}

export function renderRfp(model) {
  const lines = model.rfpLines.map((l) => l.replaceAll("\f", "").replace(/\s+$/, ""));
  const anchors = lineAnchors(model, lines);
  const marks = headingMarks(model, lines);
  const out = [];
  let open = false;
  let front = true;
  let block = null;
  let list = false;
  const flush = () => { if (block) out.push(blockTag(block)); block = null; };
  const endList = () => { if (list) out.push("</ul>"); list = false; };
  const wrapper = (id) => { flush(); endList(); if (open) out.push("</section>"); out.push('<section class="doc-sec" id="sec-' + id + '" data-sec="sec-' + id + '">'); open = true; };
  lines.forEach((line, i) => {
    const text = line.trim();
    const hits = anchors.get(i) ?? [];
    const items = hits.map((x) => x.item);
    const ids = hits.map((x) => '<span id="' + h(x.anchor) + '" class="req-anchor"></span>').join("");
    const mark = marks.get(i);
    if (i === 0 && !mark) wrapper(model.sections.has("S00") ? model.sections.get("S00").slug : "front");
    if (mark?.kind === "sec") { if (front) { flush(); out.push('<hr class="mast-rule">'); } front = false; wrapper(mark.sec.slug); }
    if (!text) { flush(); endList(); return; }
    if (mark) { flush(); endList(); const tag = mark.kind === "sec" ? "h2" : "h3"; out.push("<" + tag + (mark.kind === "sub" ? ' id="sec-' + slug(mark.sub) + '"' : "") + ">" + ids + h(text) + markerHtml(items.map(markOf(model))) + "</" + tag + ">"); return; }
    if (text.startsWith("•")) { flush(); if (!list) out.push("<ul>"); list = true; out.push("<li>" + ids + h(text.slice(1).trim()) + markerHtml(items.map(markOf(model))) + "</li>"); return; }
    endList();
    const cls = blockClass(line, text, front);
    if (block && (cls || block.cls)) flush();
    if (!block) block = { lines: [], raw: [], marks: [], cls };
    block.lines.push(ids + lineHtml(text, cls));
    block.raw.push(text);
    block.marks.push(...items.map(markOf(model)));
  });
  flush(); endList();
  if (open) out.push("</section>");
  return shell(model, out);
}

function shell(model, out) {
  const entries = [...model.sections.values()].map((s) => ({ value: "sec-" + s.slug, target: "sec-" + s.slug, label: s.label }));
  const body = [viewToolbar(entries), '<div class="legal rfp-paper doc-body">' + out.join("\n") + "</div>"];
  return page({ depth: DEPTH, title: "Full RFP", body: body.join("\n"), model, crumbs: [a(DEPTH, paths.index(), "Library"), "Full RFP"], bodyClass: "rfp-page", skin: skinOf(model, "rfp", "legal"), skinKey: "rfp", pdf: model.pdf ? "rfp.pdf" : null });
}
