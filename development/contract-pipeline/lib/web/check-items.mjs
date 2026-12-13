import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileId } from "./model.mjs";

const FWD = /href="\.\.\/(contracts\/[^"#]+)#([^"]+)" class="fwd"/g;
const BACK = /href="\.\.\/rfp\.html#([^"]+)" class="back"/g;
const SPAN = /<span id="([^"]+)" class="req-anchor"><\/span>/g;
const CODE = /<code>([^<]+)<\/code>/;
const baseId = (anchor) => anchor.replace(/--c\d+$/, "");

function slice(html, openMark, closeTags) {
  const start = html.indexOf(openMark);
  if (start < 0) return null;
  const ends = closeTags.map((t) => html.indexOf(t, start + openMark.length)).filter((i) => i >= 0);
  return ends.length ? html.slice(start, Math.min(...ends)) : html.slice(start);
}

const rfpBlock = (rfp, anchor) => slice(rfp, '<span id="' + anchor + '" class="req-anchor">', ["</p>", "</li>", "</h2>", "</h3>"]);

function itemGaps({ root, file, rfp, matrix }) {
  const html = readFileSync(join(root, "xref", file), "utf8");
  const id = html.match(CODE)[1];
  const forward = [...html.matchAll(FWD)].map((m) => ({ page: m[1], anchor: m[2] }));
  const cites = [...html.matchAll(BACK)].map((m) => m[1]);
  const gaps = [];
  const need = ({ text, needle, from, to }) => text?.includes(needle) || gaps.push({ from, to, missing: needle });
  need({ text: cites.join(" "), needle: id, from: "xref/" + file, to: "rfp.html#" + id });
  need({ text: html, needle: 'href="../matrix.html#' + id + '"', from: "xref/" + file, to: "matrix.html#" + id });
  const row = slice(matrix, '<tr id="' + id + '"', ["</tr>"]);
  need({ text: row, needle: 'href="xref/' + file + '"', from: "matrix.html#" + id, to: "xref/" + file });
  for (const anchor of cites) {
    need({ text: rfpBlock(rfp, anchor), needle: 'href="xref/' + file + '"', from: "rfp.html#" + anchor, to: "xref/" + file });
    need({ text: row, needle: 'href="rfp.html#' + anchor + '"', from: "matrix.html#" + id, to: "rfp.html#" + anchor });
  }
  for (const { page, anchor } of forward) {
    need({ text: row, needle: 'href="' + page + "#" + anchor + '"', from: "matrix.html#" + id, to: page + "#" + anchor });
    const clause = slice(readFileSync(join(root, page), "utf8"), 'id="' + anchor + '"', ["</section>", " data-address="]);
    need({ text: clause, needle: 'href="../xref/' + file + '"', from: page + "#" + anchor, to: "xref/" + file });
  }
  return { gaps, checked: forward.length + cites.length };
}

function rfpGaps(root, rfp) {
  return [...rfp.matchAll(SPAN)].flatMap((m) => {
    const file = fileId(baseId(m[1])) + ".html";
    const path = join(root, "xref", file);
    const html = existsSync(path) ? readFileSync(path, "utf8") : "";
    return html.includes('href="../rfp.html#' + m[1] + '"') ? [] : [{ from: "rfp.html#" + m[1], to: "xref/" + file, missing: "back-link to rfp.html#" + m[1] }];
  });
}

export function checkItems(root) {
  const rfp = readFileSync(join(root, "rfp.html"), "utf8");
  const matrix = readFileSync(join(root, "matrix.html"), "utf8");
  const results = readdirSync(join(root, "xref")).map((file) => itemGaps({ root, file, rfp, matrix }));
  return { missing: [...results.flatMap((r) => r.gaps), ...rfpGaps(root, rfp)], checked: results.reduce((n, r) => n + r.checked, 0) };
}
