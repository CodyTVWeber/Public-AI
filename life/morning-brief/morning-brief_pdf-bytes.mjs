export function escapePdf(text) {
  return escapeParens(escapeSlash(String(text)));
}

export function assemblePdf(stream) {
  const objs = new Map();
  objs.set(OBJ_CATALOG, "<< /Type /Catalog /Pages 2 0 R >>");
  objs.set(OBJ_PAGES, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  objs.set(OBJ_PAGE, pageDict());
  objs.set(OBJ_CONTENT, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  addFonts(objs);
  return xrefFile(objs);
}

function addFonts(objs) {
  objs.set(OBJ_HE, fontObj("Helvetica"));
  objs.set(OBJ_HEB, fontObj("Helvetica-Bold"));
  objs.set(OBJ_CO, fontObj("Courier"));
  objs.set(OBJ_COB, fontObj("Courier-Bold"));
}

function pageDict() {
  return `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Contents 4 0 R /Resources << /Font << /He 5 0 R /HeB 6 0 R /Co 7 0 R /CoB 8 0 R >> >> >>`;
}

function fontObj(name) {
  return `<< /Type /Font /Subtype /Type1 /BaseFont /${name} >>`;
}

function xrefFile(objs) {
  let out = pdfMagic();
  const offsets = new Map();
  for (const n of [...objs.keys()].sort((a, b) => a - b)) {
    offsets.set(n, out.length);
    out += `${n} 0 obj\n${objs.get(n)}\nendobj\n`;
  }
  const xref = out.length;
  out += xrefBlock(objs, offsets);
  out += `trailer\n<< /Size ${objs.size + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}

function pdfMagic() {
  return ["%PDF-1", ".4"].join("") + "\n";
}

function xrefBlock(objs, offsets) {
  let block = `xref\n0 ${objs.size + 1}\n0000000000 65535 f \n`;
  for (const n of [...objs.keys()].sort((a, b) => a - b)) {
    block += `${String(offsets.get(n)).padStart(10, "0")} 00000 n \n`;
  }
  return block;
}

function escapeSlash(text) {
  return text.replace(/\\/g, "\\\\");
}

function escapeParens(text) {
  return text.replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export const PAGE_W = 612;
export const PAGE_H = 792;
const OBJ_CATALOG = 1;
const OBJ_PAGES = 2;
const OBJ_PAGE = 3;
const OBJ_CONTENT = 4;
const OBJ_HE = 5;
const OBJ_HEB = 6;
const OBJ_CO = 7;
const OBJ_COB = 8;
