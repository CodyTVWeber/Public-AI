import { readOrDie } from "../common.mjs";
import { escapeHtml as h } from "../html.mjs";
import { parseDoc, registerClause, slug } from "./docs.mjs";
import { MARKER_CSS } from "./markers.mjs";
import { SKIN_CSS, skinToggle } from "./skins.mjs";
import { COMPANION_CSS, companionBar } from "./companion.mjs";
import { themeLink } from "./theme.mjs";
import { SUB_CSS, extractSubpage, findSubpages, stripAsides, subLabel, subStrip } from "./subpages.mjs";

const TAG = /<([a-zA-Z][\w-]*)([^>]*?)\sdata-address="([^"]+)"([^>]*)>/g;
const ATTR = (name) => new RegExp("\\s" + name + "=\"([^\"]*)\"");
const unescape = (s) => s.replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
const text = (html) => unescape(html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<aside class="web-only[^"]*"[\s\S]*?<\/aside>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const SLOT = (address) => '<span data-xref-slot="' + h(address) + '"></span>';

export const isStyled = (path) => /\.html?$/i.test(path);
export const loadDocs = (specs) => specs.map(({ name, path }) => (isStyled(path) ? parseStyledDoc(name, readOrDie(path)) : parseDoc(name, readOrDie(path))));

export function parseStyledDoc(name, html) {
  const title = text(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? name);
  const doc = { name, slug: slug(name), title, intro: [], pages: [], clauses: new Map(), styled: html };
  const tags = [...html.matchAll(TAG)];
  tags.forEach((m, i) => {
    const attrs = m[2] + m[4];
    const address = unescape(m[3]);
    const level = Number(attrs.match(ATTR("data-level"))?.[1] ?? 2);
    const shown = unescape(attrs.match(ATTR("data-shown"))?.[1] ?? address);
    const end = tags[i + 1]?.index ?? html.indexOf("</main>", m.index);
    const body = text(html.slice(m.index, end < 0 ? undefined : end));
    const clause = registerClause(doc, { level, address, shown, title: unescape(attrs.match(ATTR("data-title"))?.[1] ?? "") });
    clause.body.push(body);
  });
  doc.subpages = findSubpages(html);
  return doc;
}

function withAnchors(html, doc) {
  return html.replace(TAG, (all, tag, before, address, after) => {
    const clause = doc.clauses.get(unescape(address));
    const rest = (before + after).replace(/\sid="[^"]*"/, "");
    return "<" + tag + ' data-address="' + address + '"' + rest + ' id="' + h(clause.anchor) + '">';
  });
}

function withMarkers(html, doc, markerFor) {
  let out = html;
  for (const clause of doc.clauses.values()) {
    const marker = markerFor(clause);
    if (out.includes(SLOT(clause.address))) out = out.replace(SLOT(clause.address), marker);
    else if (marker) out = out.replace(new RegExp('(<[^>]*\\sid="' + clause.anchor + '"[^>]*>)'), "$1" + marker);
  }
  return out;
}

const NAV_CSS = [
  ".xw-nav{position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;gap:.35rem 1.1rem;align-items:center;padding:.45rem 1.1rem;background:rgba(255,255,255,.96);border-bottom:1px solid #e3e1db;font:600 13px/1.4 ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif}",
  ".xw-nav a{color:#24364f;text-decoration:none}.xw-nav a:hover{text-decoration:underline}.xw-nav .xw-quiet{color:#7a7f87;font-weight:500}.xw-nav select{font:inherit;font-weight:500;max-width:16rem}",
  "[data-address]{scroll-margin-top:3.2rem}:target{outline:2px solid #9db8e6;outline-offset:4px;border-radius:2px}",
].join("\n");

function navBar({ nav, doc, skin, pdf, jumper = true, theme = null }) {
  const links = nav.map((n) => '<a href="' + h(n.href) + '"' + (n.quiet ? ' class="xw-quiet"' : "") + ">" + h(n.label) + "</a>").join("");
  const tops = [...doc.clauses.values()].filter((c) => c.level <= 2);
  const options = tops.map((c) => '<option value="' + h(c.anchor) + '">' + h((c.shown + " " + c.title).trim() || c.address) + "</option>").join("");
  const jump = '<select aria-label="Jump to section" onchange="if(this.value)location.hash=this.value"><option value="">Jump to section</option>' + options + "</select>";
  return '<nav class="' + (theme ? "top " : "") + 'xw-nav">' + links + (jumper ? jump : "") + skinToggle(doc.name, skin) + companionBar(pdf) + "</nav>";
}

function withSkinnable(html, skin) {
  const media = skin === "web" ? "all" : "not all";
  const tagged = html.replace(/<style(\s[^>]*)?>/g, (all, attrs = "") => "<style data-skin-web" + attrs.replace(/\smedia="[^"]*"/, "") + ' media="' + media + '">');
  const linked = tagged.replace(/<link([^>]*rel="stylesheet"[^>]*)>/g, (all, attrs) => "<link data-skin-web" + attrs.replace(/\smedia="[^"]*"/, "") + ' media="' + media + '">');
  return linked.replace(/<main(\s[^>]*)?>/, (all, attrs = "") => {
    const cls = attrs.match(/\sclass="([^"]*)"/);
    return "<main" + (cls ? attrs.replace(cls[0], ' class="doc-body ' + cls[1] + '"') : attrs + ' class="doc-body"') + ">";
  });
}

function processed(doc, { marker, markerFor, skin, theme }) {
  const html = withSkinnable(withMarkers(withAnchors(doc.styled, doc), doc, markerFor), skin);
  return html.replace("</head>", "<style>" + MARKER_CSS + "\n" + NAV_CSS + "\n" + SKIN_CSS + "\n" + COMPANION_CSS + "\n" + SUB_CSS + "</style>" + themeLink(theme) + "\n</head>");
}

function withBody({ html, marker, skin, extra, lead }) {
  return html.replace(/<body([^>]*)>/, (all, attrs) => {
    const cls = attrs.match(/\sclass="([^"]*)"/);
    const names = "mk-" + marker + " skin-" + skin + extra;
    const next = cls ? attrs.replace(cls[0], ' class="' + names + " " + cls[1] + '"') : attrs + ' class="' + names + '"';
    return "<body" + next + ">\n" + lead;
  });
}

export function renderStyledDoc(doc, { nav, marker, markerFor, skin = "web", pdf = null, theme = null }) {
  const html = stripAsides(processed(doc, { marker, markerFor, skin, theme }), "sub-only");
  return withBody({ html, marker, skin, extra: "", lead: navBar({ nav, doc, skin, pdf, jumper: true, theme }) });
}

export function renderStyledSubpage(doc, index, { nav, marker, markerFor, skin = "web", pdf = null, parentFile, theme = null }) {
  const sp = doc.subpages[index];
  const html = processed(doc, { marker, markerFor, skin, theme });
  const { open, element, close } = extractSubpage(html, sp.name);
  const clause = doc.clauses.get(sp.address);
  const refs = !sp.own && clause ? markerFor(clause) : "";
  const head = html.slice(0, html.search(/<body[\s>]/)).replace(/<title>[\s\S]*?<\/title>/, "<title>" + h(subLabel(doc, sp)) + "</title>");
  const shell = head + html.match(/<body[^>]*>/)[0] + "</body></html>\n";
  return withBody({ html: shell, marker, skin, extra: " subpage", lead: navBar({ nav, doc, skin, pdf, jumper: false, theme }) + subStrip(doc, index, parentFile) + open + element + refs + close });
}
