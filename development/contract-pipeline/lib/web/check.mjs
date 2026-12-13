import { checkItems } from "./check-items.mjs";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";

const HREF = /href="([^"]*)"/g;
const ID = /\sid="([^"]*)"/g;
const MAIN = /<main[^>]*>([\s\S]*)<\/main>/;
const LAYERS = new Map([["rfp", "rfp"], ["rfp.html", "rfp"], ["xref", "xref"], ["contracts", "contracts"]]);
const unescape = (s) => s.replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

function listHtml(root, dir = root) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.isDirectory()) return listHtml(root, full);
    return e.name.endsWith(".html") ? [relative(root, full).split(sep).join("/")] : [];
  });
}

function readPages(root) {
  const pages = new Map();
  for (const path of listHtml(root)) {
    const html = readFileSync(join(root, path), "utf8");
    const ids = new Set([...html.matchAll(ID)].map((m) => unescape(m[1])));
    const hrefs = [...html.matchAll(HREF)].map((m) => unescape(m[1]));
    const main = html.match(MAIN)?.[1] ?? html;
    const content = new Set([...main.matchAll(HREF)].map((m) => unescape(m[1])));
    pages.set(path, { ids, hrefs, content, targets: new Set() });
  }
  return pages;
}

function resolveHref(from, href) {
  const [rawPath, fragment = null] = href.split("#");
  const path = rawPath ? posix.normalize(posix.join(posix.dirname(from), rawPath)) : from;
  return { path, fragment };
}

function checkLink({ root, pages, from, href, broken }) {
  if (/^[a-z]+:/i.test(href)) return null;
  const { path, fragment } = resolveHref(from, href);
  const target = pages.get(path);
  if (!target && !existsSync(join(root, path))) return broken.push({ from, href, reason: "missing file" });
  if (fragment && (!target || !target.ids.has(decodeURIComponent(fragment)))) return broken.push({ from, href, reason: "missing anchor" });
  if (pages.get(from).content.has(href)) pages.get(from).targets.add(path);
  return null;
}

const layer = (path) => LAYERS.get(path.split("/")[0]) ?? null;

export function checkSite(root) {
  const pages = readPages(root);
  const broken = [];
  let links = 0;
  for (const [from, page] of pages) {
    for (const href of page.hrefs) {
      links += 1;
      checkLink({ root, pages, from, href, broken });
    }
  }
  const missingBack = [];
  let crossLinks = 0;
  for (const [from, page] of pages) {
    for (const to of page.targets) {
      if (!layer(from) || !layer(to) || layer(from) === layer(to)) continue;
      crossLinks += 1;
      if (!pages.get(to)?.targets.has(from)) missingBack.push({ from, to });
    }
  }
  const itemGaps = checkItems(root);
  return { pages: pages.size, links, crossLinks, broken, missingBack: [...missingBack, ...itemGaps.missing], itemLinks: itemGaps.checked };
}
