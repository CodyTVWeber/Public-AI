import { escapeHtml as h } from "../html.mjs";
import { slug } from "./docs.mjs";

const SUB = /<([a-zA-Z][\w-]*)([^>]*?)\sdata-subpage="([^"]+)"([^>]*)>/g;
const TAGS = /<(\/?)([a-zA-Z][\w-]*)\b[^>]*?(\/?)>/g;
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const ATTR = (tag, name) => tag.match(new RegExp("\\s" + name + "=\"([^\"]*)\""))?.[1] ?? "";

function walk(html, start, onTag) {
  const re = new RegExp(TAGS.source, "g");
  re.lastIndex = start;
  let m;
  while ((m = re.exec(html))) {
    const name = m[2].toLowerCase();
    if (name === "script" && !m[1]) re.lastIndex = html.indexOf("<\/script>", re.lastIndex);
    if (m[3] || VOID.has(name) || (name === "script" && !m[1])) continue;
    if (onTag(m, re.lastIndex) === false) return;
  }
}

export function elementEnd(html, start) {
  let depth = 0;
  let end = html.length;
  walk(html, start, (m, at) => {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return (end = at), false;
  });
  return end;
}

export function ancestors(html, from, to) {
  const stack = [];
  walk(html, from, (m, at) => {
    if (m.index >= to) return false;
    if (m[1]) stack.pop();
    else stack.push(m[0]);
  });
  return stack;
}

export function findSubpages(html) {
  const body = Math.max(0, html.search(/<body[\s>]/));
  return [...html.matchAll(SUB)].map((m) => {
    const own = ATTR(m[0], "data-address");
    const up = own ? "" : ancestors(html, body, m.index).map((t) => ATTR(t, "data-address")).filter(Boolean).at(-1) ?? "";
    const name = m[3];
    return { name, title: ATTR(m[0], "data-subpage-title"), address: own || up, own: Boolean(own), file: slug(name) + ".html", start: m.index };
  });
}

export const stripAsides = (html, cls) => html.replace(new RegExp('<aside class="[^"]*\\b' + cls + '\\b[^"]*"[\\s\\S]*?<\\/aside>', "g"), "");

export function extractSubpage(html, name) {
  const sp = findSubpages(html).find((s) => s.name === name);
  const end = elementEnd(html, sp.start);
  const stack = ancestors(html, html.search(/<main[\s>]/), sp.start);
  const close = stack.map((t) => "</" + t.match(/^<([a-zA-Z][\w-]*)/)[1] + ">").reverse().join("");
  return { open: stack.join(""), element: stripAsides(html.slice(sp.start, end), "parent-only"), close };
}

export function subStrip(doc, index, parentFile) {
  const list = doc.subpages;
  const link = (sp, label, cls = "") => '<a href="' + h(sp.file) + '"' + (cls ? ' class="' + cls + '"' : "") + ">" + label + "</a>";
  const prev = index > 0 ? link(list[index - 1], "← " + h(list[index - 1].name)) : "";
  const next = index < list.length - 1 ? link(list[index + 1], h(list[index + 1].name) + " →") : "";
  const all = list.map((sp, i) => link(sp, "<b>" + h(sp.name) + "</b>" + (sp.title ? " " + h(sp.title) : ""), i === index ? "on" : "")).join("");
  return '<nav class="sub-strip"><a class="sub-back" href="' + h(parentFile) + '">← Back to ' + h(doc.title) + "</a>" + prev + '<span class="sub-list">' + all + "</span>" + next + "</nav>";
}

export const SUB_CSS = [
  "@media screen{.skin-web:not(.subpage) .web-hide{display:none!important}.skin-web:not(.subpage) .sub-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;margin:10px 0}}",
  ".sub-strip{display:flex;flex-wrap:wrap;gap:.4rem .9rem;align-items:center;padding:.5rem 1.1rem;border-bottom:1px solid #e3e1db;background:#fbfaf7;font:600 12.5px/1.5 ui-sans-serif,system-ui,sans-serif}",
  ".sub-strip a{color:#24364f;text-decoration:none}.sub-strip .sub-back{font-weight:800}.sub-strip .sub-list{display:flex;flex-wrap:wrap;gap:.3rem}.sub-strip .sub-list a{border:1px solid #d6d3cc;border-radius:999px;padding:1px 9px;font-weight:500}.sub-strip .sub-list a.on{background:#24364f;color:#fff}",
  "@media print{.sub-strip{display:none!important}}",
].join("\n");

export const subLabel = (doc, sp) => (sp.name + (sp.title ? " " + sp.title : "") + " · " + doc.title).trim();
