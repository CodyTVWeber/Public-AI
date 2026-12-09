import { writeFileSync } from "node:fs";

export function writePdf(path, pages) {
  writeFileSync(path, buildPdf(pages), "latin1");
}

export function countPdfPages(data) {
  return (String(data).match(/\/Type\s*\/Page(?![\w])/g) || []).length;
}

function buildPdf(pages) {
  const objs = new Map();
  const kids = pages.map((_, i) => `${PAGE_OBJ + i * PAIR} 0 R`).join(" ");
  const font = PAGE_OBJ + pages.length * PAIR;
  objs.set(1, "<< /Type /Catalog /Pages 2 0 R >>");
  objs.set(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  pages.forEach((lines, i) => addPage(objs, { i, lines, font }));
  objs.set(font, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  return xrefFile(objs);
}

function addPage(objs, page) {
  const stream = pageStream(page.lines);
  const pageId = PAGE_OBJ + page.i * PAIR;
  const contentId = pageId + 1;
  objs.set(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${page.font} 0 R >> >> >>`);
  objs.set(contentId, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
}

function pageStream(lines) {
  const parts = [`BT /F1 ${FONT_SIZE} Tf ${MARGIN} ${PAGE_H - MARGIN} Td`];
  lines.forEach((line, i) => {
    const body = `(${escapePdf(line)}) Tj`;
    parts.push(i === 0 ? body : `0 -${LINE_H} Td ${body}`);
  });
  parts.push("ET");
  return parts.join(" ");
}

function escapePdf(text) {
  return escapeParens(String(text).replace(/\\/g, "\\\\"));
}

function escapeParens(text) {
  return text.replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function xrefFile(objs) {
  let out = "%PDF-1.4\n";
  const offsets = new Map();
  for (const n of [...objs.keys()].sort((a, b) => a - b)) {
    offsets.set(n, out.length);
    out += `${n} 0 obj\n${objs.get(n)}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objs.size + 1}\n0000000000 65535 f \n`;
  for (const n of [...objs.keys()].sort((a, b) => a - b)) out += `${String(offsets.get(n)).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.size + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 72;
const FONT_SIZE = 12;
const LINE_H = 16;
const PAGE_OBJ = 3;
const PAIR = 2;

export const PDF_PAGE = { PAGE_W, PAGE_H, MARGIN, FONT_SIZE, LINE_H };
