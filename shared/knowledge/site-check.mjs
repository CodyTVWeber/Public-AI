import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";

const HREF = /href="([^"]*)"/g;
const ID = /\sid="([^"]*)"/g;
const MAIN = /<main[^>]*>([\s\S]*)<\/main>/;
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

function missingBackLinks(pages, layerOf) {
  const missing = [];
  let crossLinks = 0;
  for (const [from, page] of pages) {
    for (const to of page.targets) {
      if (!layerOf(from) || !layerOf(to) || layerOf(from) === layerOf(to)) continue;
      crossLinks += 1;
      if (!pages.get(to)?.targets.has(from)) missing.push({ from, to });
    }
  }
  return { missing, crossLinks };
}

export function checkSite(root, { layerOf = () => null } = {}) {
  const pages = readPages(root);
  const broken = [];
  let links = 0;
  for (const [from, page] of pages) {
    for (const href of page.hrefs) {
      links += 1;
      checkLink({ root, pages, from, href, broken });
    }
  }
  const { missing, crossLinks } = missingBackLinks(pages, layerOf);
  return { pages: pages.size, links, crossLinks, broken, missingBack: missing };
}

export const layerByFirstSegment = (layers) => {
  const known = new Set(layers);
  return (path) => {
    const first = path.split("/")[0];
    return known.has(first) ? first : null;
  };
};
