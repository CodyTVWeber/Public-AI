import { readdirSync, statSync } from "node:fs";
import { extname, join } from "node:path";

export function collectDocs(paths, { extensions = [".md", ".txt"], skip = () => false } = {}) {
  const wanted = new Set(extensions);
  const listed = (dir) => readdirSync(dir).sort().filter((name) => wanted.has(extname(name)) && !skip(name)).map((name) => join(dir, name));
  return paths.flatMap((p) => (statSync(p).isDirectory() ? listed(p) : [p]));
}

export function createDefinitionIndex() {
  const index = { defs: new Map(), uses: new Map(), beyond: new Map(), canon: new Map(), notes: new Map(), noteText: "" };
  return {
    defs: index.defs,
    uses: index.uses,
    beyond: index.beyond,
    canon: index.canon,
    notes: index.notes,
    setNoteText: (text) => { index.noteText = text; },
    setNote: (ref, text) => index.notes.set(noteKey(ref), text),
    define: (id, where, options) => defineId(index, { id, where }, options),
    use: (id, where, options) => useId(index, { id, where }, options),
    nodes: (options) => indexNodes(index, options),
  };
}

const noteKey = ({ role, id, where }) => [role, id, where].join("\u0000");

export const noteOf = (notes, { role, id, where }) => notes?.get(noteKey({ role, id, where })) ?? notes?.get(noteKey({ role: "sec", id: "", where })) ?? "";

function remember(index, ref, note) {
  if (!index.notes.has(noteKey(ref))) index.notes.set(noteKey(ref), note ?? index.noteText);
}

function pushUnique(map, id, where) {
  if (!map.has(id)) map.set(id, []);
  if (!map.get(id).includes(where)) map.get(id).push(where);
}

function defineId(index, { id, where }, { canonical = false, note } = {}) {
  remember(index, { role: "def", id, where }, note);
  pushUnique(index.defs, id, where);
  if (!canonical) return;
  if (!index.canon.has(id)) index.canon.set(id, []);
  index.canon.get(id).push(where);
}

function useId(index, { id, where }, { beyondDefinition = false, note } = {}) {
  remember(index, { role: "use", id, where }, note);
  pushUnique(index.uses, id, where);
  if (!beyondDefinition) return;
  remember(index, { role: "self", id, where }, note);
  pushUnique(index.beyond, id, where);
}

function anchorsOf(index, targets) {
  const duplicate = targets.map((t) => index.canon.get(t) ?? []).find((list) => list.length > 1);
  if (duplicate) return duplicate;
  const found = [...new Set(targets.flatMap((t) => index.defs.get(t)))];
  return found.length ? [found.join("; ")] : [];
}

function indexNodes(index, { resolve = (id) => (index.defs.has(id) ? [id] : []), aliasesOf = () => [], hidden = () => false } = {}) {
  const mentioned = [...index.uses].map(([id, where]) => ({ id, members: where, anchors: anchorsOf(index, resolve(id)) }));
  const defined = [...index.defs].filter(([id]) => !index.beyond.has(id) && !hidden(id)).map(([id, where]) => {
    const via = aliasesOf(id).filter((a) => index.uses.has(a));
    const members = [...new Set(via.flatMap((a) => index.uses.get(a)))];
    return { id, members, anchors: via.length ? where : anchorsOf(index, [id]) };
  });
  return [...mentioned, ...defined];
}

export function definitionRows(checked) {
  const rows = checked.map((r) => ({ id: r.id, used: r.members, defined: r.anchors, status: r.status }));
  return rows.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}

export const formatRow = (r) => `${r.id} | ${cell(r.used)} | ${cell(r.defined)} | ${r.status}`;
const cell = (list) => (list.length ? list.join("; ") : "-");
