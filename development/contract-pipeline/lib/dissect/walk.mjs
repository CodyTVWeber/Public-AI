import { GAP_RE, META_RE, isMinorHeading, isSoftMay, modality, splitSentences } from "./text.mjs";
import { normalizeSpace } from "../common.mjs";

const SECTION_BOUNDARY = new Set(["bullet", "num", "subitem", "sec", "sub", null]);

export function walk(elements) {
  const state = newState();
  elements.forEach((element, i) => handlers[element.t](state, element, elements[i + 1]?.t ?? null));
  return state;
}

function newState() {
  return {
    sec: null, sub: null, minor: null, lead: null, inherit: false, groupSeen: false, tableMode: false,
    container: null, raw: [], skipped: [], sections: new Map(), metadata: {}, title: null,
  };
}

function resetContext(state) {
  Object.assign(state, { lead: null, inherit: false, groupSeen: false, tableMode: false, container: null });
}

function headingPath(state) {
  const section = state.sections.get(state.sec);
  return [section?.title, state.sub === null ? undefined : section.subs.get(state.sub), state.minor ?? undefined].filter(Boolean);
}

function add(state, { kind, text, line, mod, label = null, leadIn = null, parent = null }) {
  const item = {
    sec: state.sec, sub: state.sub, kind, text, line, modality: mod, label, lead_in: leadIn,
    heading_path: headingPath(state), container: false, parent,
  };
  state.raw.push(item);
  return item;
}

function onSection(state, el) {
  Object.assign(state, { sec: el.n, sub: null, minor: null });
  state.sections.set(el.n, { title: el.title, subs: new Map() });
  resetContext(state);
}

function onSubsection(state, el) {
  Object.assign(state, { sub: el.n, minor: null });
  state.sections.get(state.sec).subs.set(el.n, el.title);
  resetContext(state);
}

function updateListItem(state, el) {
  state.tableMode = false;
  const kind = el.t === "bullet" ? "bullet" : "numbered";
  state.container = add(state, { kind, text: el.text, line: el.line, mod: modality(el.text), label: el.label ?? null, leadIn: state.lead });
}

function updateSubitem(state, el) {
  const mod = modality(el.text);
  if (state.container === null) {
    state.container = add(state, { kind: "bullet", text: el.text, line: el.line, mod, leadIn: state.lead });
    return;
  }
  state.container.container = true;
  add(state, { kind: "subitem", text: el.text, line: el.line, mod, leadIn: state.container.text, parent: state.container });
}

function updateProse(state, el, next) {
  state.container = null;
  if (state.sec === null) return updatePreamble(state, el);
  if (isHeadingHere(state, el, next)) return setMinorHeading(state, el.text);
  if (el.nlines === 1 && !state.tableMode && GAP_RE.test(el.raw.trimStart())) {
    state.tableMode = true;
    return undefined;
  }
  if (state.tableMode && (el.nlines > 1 || /[.!?]$/.test(el.text))) state.tableMode = false;
  if (state.tableMode) return addTableRow(state, el);
  return splitIntoItems(state, el);
}

function isHeadingHere(state, el, next) {
  return el.nlines === 1 && isMinorHeading(el.text) && (!state.tableMode || SECTION_BOUNDARY.has(next));
}

function setMinorHeading(state, text) {
  state.minor = text;
  state.tableMode = false;
  state.groupSeen = state.groupSeen || state.inherit;
}

function updatePreamble(state, el) {
  const meta = el.nlines === 1 ? META_RE.exec(el.text) : null;
  if (state.title === null) state.title = el.text;
  else if (meta) state.metadata[meta[1].trim()] = meta[2].trim();
  const mod = modality(el.text);
  if (mod && state.title !== el.text) add(state, { kind: "sentence", text: el.text, line: el.line, mod });
  else if (state.title !== el.text && isSoftMay(el.text)) add(state, { kind: "sentence", text: el.text, line: el.line, mod: "may" });
}

function addTableRow(state, el) {
  const row = GAP_RE.test(el.raw.trimStart()) ? el.raw.trim().replace(/ {2,}/, ": ") : el.text;
  add(state, { kind: "table_row", text: normalizeSpace(row), line: el.line, mod: null });
}

function splitIntoItems(state, el) {
  for (const sentence of splitSentences(el.text)) updateSentence(state, sentence, el.line);
}

function updateSentence(state, sentence, line) {
  const mod = modality(sentence);
  if (sentence.endsWith(":")) return updateLeadIn(state, sentence, mod);
  state.lead = null;
  if (mod) return add(state, { kind: "sentence", text: sentence, line, mod });
  if (isSoftMay(sentence)) return add(state, { kind: "sentence", text: sentence, line, mod: "may" });
  if (state.inherit && state.groupSeen) return add(state, { kind: "inherited", text: sentence, line, mod: "inherited" });
  return state.skipped.push({ section: state.sec, subsection: state.sub, line, text: sentence });
}

function updateLeadIn(state, sentence, mod) {
  state.lead = sentence;
  if (mod) Object.assign(state, { inherit: true, groupSeen: false });
}

const handlers = { sec: onSection, sub: onSubsection, bullet: updateListItem, num: updateListItem, subitem: updateSubitem, prose: updateProse };
