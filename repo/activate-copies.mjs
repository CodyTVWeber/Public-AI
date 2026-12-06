const MAP_STAR = "*";
const COPIES_LIST = "copies.list";

export function parseCopies(text) {
  const parsed = emptyCopies();
  for (const line of text.split("\n")) pushCopyLine(parsed, line);
  return parsed;
}

export function expandCopies(files, parsed) {
  const extra = [];
  for (const file of files) for (const rule of parsed.rules) pushCopy(extra, { parsed, file, rule });
  return extra;
}

export function isCopiesList(file) {
  return file === COPIES_LIST || file.endsWith("/" + COPIES_LIST);
}

function pushCopyLine(parsed, line) {
  if (!line || line.startsWith("#")) return;
  if (line.startsWith("!")) {
    parsed.excludes.add(line.slice(1));
    return;
  }
  const tab = line.indexOf("\t");
  if (tab < 0) return;
  parsed.rules.push({ from: line.slice(0, tab), to: line.slice(tab + 1) });
}

function pushCopy(extra, item) {
  const pair = copyPair(item.file, item.rule);
  if (!pair || item.parsed.excludes.has(pair) || item.parsed.excludes.has(item.file)) return;
  extra.push(pair);
}

function copyPair(file, rule) {
  if (!rule.from.includes(MAP_STAR)) return exactPair(file, rule);
  return globPair(file, rule);
}

function exactPair(file, rule) {
  if (file === rule.from) return rule.to;
  if (file === rule.to) return rule.from;
  return "";
}

function globPair(file, rule) {
  if (!rule.to.endsWith("/")) return "";
  const star = rule.from.indexOf(MAP_STAR);
  const edge = { prefix: rule.from.slice(0, star), suffix: rule.from.slice(star + 1) };
  const base = file.slice(file.lastIndexOf("/") + 1);
  if (oneSegment(file, edge)) return rule.to + base;
  if (file.startsWith(rule.to) && base.endsWith(edge.suffix)) return edge.prefix + base;
  return "";
}

function oneSegment(file, edge) {
  if (!file.startsWith(edge.prefix) || !file.endsWith(edge.suffix)) return false;
  const middle = file.slice(edge.prefix.length, file.length - edge.suffix.length);
  return middle.length > 0 && !middle.includes("/");
}

function emptyCopies() {
  return { excludes: new Set(), rules: [] };
}
