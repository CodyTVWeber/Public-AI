export function parseRestrictionYaml(text) {
  const doc = {};
  const lines = String(text).replace(/^\uFEFF/, "").split(/\r?\n/);
  let listKey = "";
  for (let i = 0; i < lines.length; i += 1) {
    const parsed = readLine(lines[i], i + 1);
    if (!parsed) continue;
    listKey = applyLine({ doc, parsed, listKey });
  }
  return doc;
}

function readLine(raw, no) {
  if (raw.includes("\t")) throw new Error("line " + no + ": tab indentation");
  const trimmed = stripComment(raw).trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("- ")) return { kind: "item", value: unquote(trimmed.slice(2).trim()), no };
  const cut = trimmed.indexOf(":");
  if (cut < 1) throw new Error("line " + no + ": expected key");
  const key = trimmed.slice(0, cut).trim();
  const rest = trimmed.slice(cut + 1).trim();
  if (!KEY_RE.test(key)) throw new Error("line " + no + ": bad key");
  return { kind: rest ? "pair" : "list", key, value: unquote(rest), no };
}

function applyLine(state) {
  const doc = state.doc;
  const parsed = state.parsed;
  if (parsed.kind === "item") {
    if (!state.listKey) throw new Error("line " + parsed.no + ": list item without key");
    doc[state.listKey].push(parsed.value);
    return state.listKey;
  }
  if (Object.prototype.hasOwnProperty.call(doc, parsed.key)) {
    throw new Error("line " + parsed.no + ": duplicate key " + parsed.key);
  }
  if (parsed.kind === "list") {
    doc[parsed.key] = [];
    return parsed.key;
  }
  doc[parsed.key] = parsed.value;
  return "";
}

function stripComment(raw) {
  let quote = "";
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "#") return raw.slice(0, i);
  }
  return raw;
}

function unquote(value) {
  if (value.length >= 2 && value[0] === value[value.length - 1] && (value[0] === '"' || value[0] === "'")) {
    return value.slice(1, -1);
  }
  return value;
}

const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
