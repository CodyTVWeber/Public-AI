import { basename, extname } from "node:path";
import { readFileSync } from "node:fs";
import { HEADING_RE, ID_EXACT, LIST_DEF_RE, NUMBERED_RE, PAREN_DEF_RE, PIPE_ROW_DEF_RE, RANGE_TAIL_RE, ROW_DEF_RE, cleanText, exhibitsIn, idsIn, joinWrapped, sectionText, sectionsIn } from "./ref-text.mjs";
import { checkRelation } from "./relations.mjs";
import { collectDocs as collectKnowledgeDocs, createDefinitionIndex, definitionRows } from "../../../shared/knowledge/definitions.mjs";

export const collectDocs = (paths) => collectKnowledgeDocs(paths, { skip: (name) => /^SOURCES\./i.test(name) });
function docKey(file, lines) {
  const stem = basename(file, extname(file));
  const head = lines.find((l) => /^#\s/.test(l)) ?? "";
  return /request for proposal/i.test(head) || /^rfp$/i.test(stem) ? "RFP" : stem.toUpperCase();
}
function canonical(state, key, where) {
  state.index.define(key, where, { canonical: true });
}
const add = (state, key, where) => state.index.define(key, where);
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
    const noteText = h && !inFence ? sectionText(lines, i) : cleanText(joined[i] ?? line);
    state.index.setNoteText(noteText);
    if (h && !inFence) {
      const addr = h[2];
      const shown = (h[3] ?? "").trim().replace(/\.$/, "");
      section = addr;
      state.index.setNote({ role: "sec", id: "", where: here() }, noteText);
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
          add(state, exName, here());
          add(state, `${exName} item ${shown || ex[3]}`, here());
          if (/^T\d+$/.test(ex[3])) add(state, ex[3], here());
        }
      }
      if (shown && /^\d/.test(shown) && !/^§/.test(addr) && !/^(Ex|Sch)[A-Z]/.test(addr)) add(state, `${doc} §${shown}`, here());
      scanUses(h[4] ?? "", doc, here, state);
      return;
    }
    if (!inFence) {
      const top = /^\s*(\d+)\.\s+[A-Z]/.exec(line);
      if (top && doc === "RFP") {
        section = `§${top[1]}`;
        add(state, `${doc} §${top[1]}`, here());
        deliverables = false;
      }
      const sub = /^\s*(\d+\.\d+)\s+[A-Z]/.exec(line);
      if (sub && doc === "RFP") { section = `§${sub[1]}`; add(state, `${doc} §${sub[1]}`, here()); deliverables = false; }
      if (/^\s*Required Deliverables\s*$/.test(line)) deliverables = true;
      const num = NUMBERED_RE.exec(line);
      if (deliverables && num && doc === "RFP") add(state, `D${num[1]}`, here());
      const ld = LIST_DEF_RE.exec(line);
      if (ld) { canonical(state, ld[1], here()); state.skip.add(ld[1]); }
      const pr = PIPE_ROW_DEF_RE.exec(line);
      if (pr) { add(state, pr[1], here()); state.skip.add(pr[1]); }
    } else {
      const rd = ROW_DEF_RE.exec(line);
      if (rd) { add(state, rd[1], here()); state.skip.add(rd[1]); }
    }
    for (const p of line.matchAll(PAREN_DEF_RE)) {
      for (const id of p[1].split(/,\s*/)) {
        const tail = line.slice(p.index + p[0].length);
        if (!RANGE_TAIL_RE.test(tail) && !/^\.\w/.test(tail)) { add(state, id, here()); state.skip.add(id); }
      }
    }
    scanUses(joined[i] ?? "", doc, here, state);
  });
}
function scanUses(text, doc, here, state) {
  for (const id of idsIn(text)) {
    state.index.use(id, here(), { beyondDefinition: !state.skip.has(id) });
  }
  for (const s of sectionsIn(text, doc)) state.index.use(s, here());
  for (const e of exhibitsIn(text)) state.index.use(e, here());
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
const hiddenId = (id) => / §/.test(id) || /^(Exhibit|Schedule) /.test(id);

export function scanRefs(paths) {
  const files = collectDocs(paths);
  const state = { index: createDefinitionIndex(), skip: new Set() };
  for (const f of files) updateFile(f, state);
  const nodes = state.index.nodes({ resolve: (key) => resolve(key, state.index.defs), aliasesOf: aliases, hidden: hiddenId });
  const rows = definitionRows(checkRelation("definitions", nodes));
  const { notes, uses, beyond } = state.index;
  return { files, rows, notes, uses, self: beyond };
}
