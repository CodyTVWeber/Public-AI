import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { HEADING_RE, ID_EXACT, LIST_DEF_RE, NUMBERED_RE, PAREN_DEF_RE, PIPE_ROW_DEF_RE, RANGE_TAIL_RE, ROW_DEF_RE, cleanText, exhibitsIn, idsIn, joinWrapped, sectionText, sectionsIn } from "./ref-text.mjs";
import { checkRelation } from "./relations.mjs";

const TEXT_EXT = new Set([".md", ".txt"]);
export function collectDocs(paths) {
  const files = [];
  for (const p of paths) {
    if (statSync(p).isDirectory()) {
      for (const name of readdirSync(p).sort()) {
        if (TEXT_EXT.has(extname(name)) && !/^SOURCES\./i.test(name)) files.push(join(p, name));
      }
    } else files.push(p);
  }
  return files;
}
function docKey(file, lines) {
  const stem = basename(file, extname(file));
  const head = lines.find((l) => /^#\s/.test(l)) ?? "";
  return /request for proposal/i.test(head) || /^rfp$/i.test(stem) ? "RFP" : stem.toUpperCase();
}
const NOTE = { notes: new Map(), text: "" };
function add(map, key, where) {
  const k = [map.role ?? "use", key, where].join("\u0000");
  if (!NOTE.notes.has(k)) NOTE.notes.set(k, NOTE.text);
  if (!map.has(key)) map.set(key, []);
  if (!map.get(key).includes(where)) map.get(key).push(where);
}
function canonical(state, key, where) {
  add(state.defs, key, where);
  if (!state.canon.has(key)) state.canon.set(key, []);
  state.canon.get(key).push(where);
}
function updateFile(file, state) {
  const lines = readFileSync(file, "utf8").split("\n");
  const doc = docKey(file, lines);
  const name = basename(file);
  state.skip = new Set();
  let section = "top";
  let inFence = false;
  let deliverables = false;
  const joined = joinWrapped(lines);
  lines.forEach((line, i) => {
    state.skip = new Set();
    const here = () => `${name} ${section}`;
    if (/^\s*```/.test(line)) { inFence = !inFence; return; }
    const h = HEADING_RE.exec(line);
    NOTE.text = h && !inFence ? sectionText(lines, i) : cleanText(joined[i] ?? line);
    if (h && !inFence) {
      const addr = h[2];
      const shown = (h[3] ?? "").trim().replace(/\.$/, "");
      section = addr;
      NOTE.notes.set(["sec", "", here()].join("\u0000"), NOTE.text);
      if (/^§\d/.test(addr)) {
        canonical(state, `${doc} §${addr.slice(1)}`, here());
        deliverables = false;
      } else if (/^\d+(?:\.\d+)*$/.test(addr)) {
        canonical(state, `${doc} §${addr}`, here());
      } else if (ID_EXACT.test(addr) || /^[A-Z][A-Za-z0-9]*-[A-Za-z0-9-]+$/.test(addr)) {
        canonical(state, addr, here());
        state.skip.add(addr);
        const ex = /^(Ex|Sch)([A-Z])-(.+)$/.exec(addr);
        if (ex) {
          const exName = `${ex[1] === "Ex" ? "Exhibit" : "Schedule"} ${ex[2]}`;
          add(state.defs, exName, here());
          add(state.defs, `${exName} item ${shown || ex[3]}`, here());
          if (/^T\d+$/.test(ex[3])) add(state.defs, ex[3], here());
        }
      }
      if (shown && /^\d/.test(shown) && !/^§/.test(addr) && !/^(Ex|Sch)[A-Z]/.test(addr)) add(state.defs, `${doc} §${shown}`, here());
      scanUses(h[4] ?? "", doc, here, state);
      return;
    }
    if (!inFence) {
      const top = /^\s*(\d+)\.\s+[A-Z]/.exec(line);
      if (top && doc === "RFP") {
        section = `§${top[1]}`;
        add(state.defs, `${doc} §${top[1]}`, here());
        deliverables = false;
      }
      const sub = /^\s*(\d+\.\d+)\s+[A-Z]/.exec(line);
      if (sub && doc === "RFP") { section = `§${sub[1]}`; add(state.defs, `${doc} §${sub[1]}`, here()); deliverables = false; }
      if (/^\s*Required Deliverables\s*$/.test(line)) deliverables = true;
      const num = NUMBERED_RE.exec(line);
      if (deliverables && num && doc === "RFP") add(state.defs, `D${num[1]}`, here());
      const ld = LIST_DEF_RE.exec(line);
      if (ld) { canonical(state, ld[1], here()); state.skip.add(ld[1]); }
      const pr = PIPE_ROW_DEF_RE.exec(line);
      if (pr) { add(state.defs, pr[1], here()); state.skip.add(pr[1]); }
    } else {
      const rd = ROW_DEF_RE.exec(line);
      if (rd) { add(state.defs, rd[1], here()); state.skip.add(rd[1]); }
    }
    for (const p of line.matchAll(PAREN_DEF_RE)) {
      for (const id of p[1].split(/,\s*/)) {
        const tail = line.slice(p.index + p[0].length);
        if (!RANGE_TAIL_RE.test(tail) && !/^\.\w/.test(tail)) { add(state.defs, id, here()); state.skip.add(id); }
      }
    }
    scanUses(joined[i] ?? "", doc, here, state);
  });
}
function scanUses(text, doc, here, state) {
  for (const id of idsIn(text)) {
    add(state.uses, id, here());
    if (!state.skip.has(id)) add(state.self, id, here());
  }
  for (const s of sectionsIn(text, doc)) add(state.uses, s, here());
  for (const e of exhibitsIn(text)) add(state.uses, e, here());
}
function resolve(key, defs) {
  if (defs.has(key)) return [key];
  const m = /^(\S+) §(\d+(?:\.\d+)*)$/.exec(key);
  if (!m || m[1] === "RFP") return [];
  return [...defs.keys()].filter((k) => k.endsWith(` §${m[2]}`) && !k.startsWith("RFP "));
}
function aliases(key) {
  const ex = /^(Ex|Sch)([A-Z])-(.+)$/.exec(key);
  if (!ex) return [];
  const name = `${ex[1] === "Ex" ? "Exhibit" : "Schedule"} ${ex[2]}`;
  return [name, `${name} item ${ex[3]}`, ex[3]];
}
function anchorsOf(state, targets) {
  const dup = targets.map((t) => state.canon.get(t) ?? []).find((list) => list.length > 1);
  if (dup) return dup;
  const found = [...new Set(targets.flatMap((t) => state.defs.get(t)))];
  return found.length ? [found.join("; ")] : [];
}
function idNodes(state) {
  const nodes = [];
  for (const [key, where] of state.uses) nodes.push({ id: key, members: where, anchors: anchorsOf(state, resolve(key, state.defs)) });
  for (const [key, where] of state.defs) {
    if (state.self.has(key) || / §/.test(key) || /^(Exhibit|Schedule) /.test(key)) continue;
    const via = aliases(key).filter((a) => state.uses.has(a));
    const members = [...new Set(via.flatMap((a) => state.uses.get(a)))];
    nodes.push({ id: key, members, anchors: via.length ? where : anchorsOf(state, [key]) });
  }
  return nodes;
}
export function scanRefs(paths) {
  const files = collectDocs(paths);
  const state = { defs: Object.assign(new Map(), { role: "def" }), uses: new Map(), self: Object.assign(new Map(), { role: "self" }), canon: new Map() };
  NOTE.notes = new Map();
  for (const f of files) updateFile(f, state);
  const rows = checkRelation("definitions", idNodes(state)).map((r) => ({ id: r.id, used: r.members, defined: r.anchors, status: r.status }));
  rows.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
  return { files, rows, notes: NOTE.notes, uses: state.uses, self: state.self };
}
export const noteOf = (notes, role, id, where) => notes?.get([role, id, where].join("\u0000")) ?? notes?.get(["sec", "", where].join("\u0000")) ?? "";
const cell = (list) => (list.length ? list.join("; ") : "-");
export const formatRow = (r) => `${r.id} | ${cell(r.used)} | ${cell(r.defined)} | ${r.status}`;
