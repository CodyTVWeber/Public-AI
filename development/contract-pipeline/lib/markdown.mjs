import { escapeHtml } from "./html.mjs";

const HEADING = /^#{1,6} /;
const LIST_ITEM = /^\s*([-*]|\d+\.) /;
const TABLE_RULE = /^:?-{3,}:?$/;
const CSS = "body{font:15px/1.5 serif;max-width:48rem;margin:2rem auto}table{border-collapse:collapse}td,th{border:1px solid #999;padding:.3rem .5rem}";

export function parseBlocks(markdown) {
  const lines = markdown.split("\n");
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const [block, next] = readBlock(lines, i);
    if (block) blocks.push(block);
    i = next;
  }
  return blocks;
}

function readBlock(lines, i) {
  const line = lines[i];
  if (!line.trim()) return [null, i + 1];
  if (HEADING.test(line)) return [readHeading(line), i + 1];
  if (isTableLine(line)) return readTable(lines, i);
  if (LIST_ITEM.test(line)) return readList(lines, i);
  return readParagraph(lines, i);
}

const isTableLine = (line) => line.trimStart().startsWith("|");

function readHeading(line) {
  const level = line.length - line.replace(/^#+/, "").length;
  return { type: "heading", level, text: line.slice(level + 1).trim() };
}

function readTable(lines, start) {
  const rows = [];
  let i = start;
  while (i < lines.length && isTableLine(lines[i])) {
    rows.push(lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
    i += 1;
  }
  return [{ type: "table", rows: rows.filter((row) => !row.every((cell) => TABLE_RULE.test(cell))) }, i];
}

function readList(lines, start) {
  const ordered = /^\s*\d+\./.test(lines[start]);
  const items = [];
  let i = start;
  while (i < lines.length && LIST_ITEM.test(lines[i])) {
    items.push(lines[i].replace(LIST_ITEM, ""));
    i += 1;
  }
  return [{ type: "list", ordered, items }, i];
}

function readParagraph(lines, start) {
  const parts = [];
  let i = start;
  while (i < lines.length && lines[i].trim() && !HEADING.test(lines[i]) && !LIST_ITEM.test(lines[i]) && !isTableLine(lines[i])) {
    parts.push(lines[i].trim());
    i += 1;
  }
  return [{ type: "paragraph", text: parts.join(" ") }, i];
}

export function markdownToHtml(markdown, title) {
  const body = parseBlocks(markdown).map(blockToHtml).join("\n");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${CSS}</style><body>\n${body}\n</body></html>`;
}

function blockToHtml(block) {
  if (block.type === "heading") return `<h${block.level}>${inline(block.text)}</h${block.level}>`;
  if (block.type === "paragraph") return `<p>${inline(block.text)}</p>`;
  if (block.type === "list") {
    const tag = block.ordered ? "ol" : "ul";
    return `<${tag}>${block.items.map((x) => `<li>${inline(x)}</li>`).join("")}</${tag}>`;
  }
  const rows = block.rows.map((row, k) => {
    const tag = k === 0 ? "th" : "td";
    return "<tr>" + row.map((cell) => `<${tag}>${inline(cell)}</${tag}>`).join("") + "</tr>";
  });
  return `<table>${rows.join("")}</table>`;
}

function inline(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>");
}
