import { cpSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { EXIT, die } from "../common.mjs";
import { parseDocSpecs, slug } from "./docs.mjs";

const ENTRIES = ["index.html", "INDEX.html", "Index.html"];
const strip = (s) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
const first = (html, re) => strip(html.match(re)?.[1] ?? "");

function entryOf(dir) {
  const names = readdirSync(dir);
  const found = ENTRIES.find((name) => names.includes(name));
  return found ?? names.find((name) => name.endsWith(".html")) ?? null;
}

function countFiles(dir, test) {
  return readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? countFiles(join(dir, e.name), test) : test(e.name) ? 1 : 0), 0);
}

export function loadMounts(spec) {
  return parseDocSpecs(spec).map(({ name, path }) => {
    if (!existsSync(path) || !statSync(path).isDirectory()) die("--mount " + name + ": not a directory: " + path, EXIT.INPUT);
    const entry = entryOf(path);
    if (!entry) die("--mount " + name + ": no .html entry page in " + path, EXIT.INPUT);
    const html = readFileSync(join(path, entry), "utf8");
    const title = first(html, /<title>([\s\S]*?)<\/title>/) || first(html, /<h1[^>]*>([\s\S]*?)<\/h1>/) || name;
    const excerpt = first(html, /<p[^>]*>([\s\S]*?)<\/p>/);
    const pages = countFiles(path, (f) => f.endsWith(".html"));
    return { name, slug: slug(name), source: path, entry, title, excerpt, pages };
  });
}

export const mountHref = (mount) => "packages/" + mount.slug + "/" + mount.entry;

export function copyMounts(mounts, out) {
  for (const m of mounts) cpSync(m.source, join(out, "packages", m.slug), { recursive: true });
  return mounts.length;
}
