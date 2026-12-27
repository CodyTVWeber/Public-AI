import { readFileSync } from "node:fs";
import { join } from "node:path";
import { escapeHtml as h } from "../html.mjs";
import { renderPdfs } from "./print.mjs";

const SCRIPT = [
  "(()=>{const bar=document.currentScript.previousElementSibling;const pdf=bar.dataset.pdf;",
  "bar.querySelector(\".pdf-print\").addEventListener(\"click\",()=>{const f=document.createElement(\"iframe\");f.className=\"pdf-printer\";f.src=pdf;",
  "f.onload=()=>setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(err){window.open(pdf,\"_blank\")}},300);document.body.appendChild(f)})})();",
].join("");

export const pdfName = (htmlPath) => htmlPath.split("/").pop().replace(/\.html$/, ".pdf");

export function companionBar(pdfHref) {
  if (!pdfHref) return "";
  return [
    '<span class="view-tog" role="group" aria-label="View" data-pdf="' + h(pdfHref) + '">',
    '<a class="pdf-open" href="' + h(pdfHref) + '">Open PDF</a><button type="button" class="pdf-print">Print</button></span>',
    "<script>" + SCRIPT + "<\/script>",
  ].join("");
}

export const COMPANION_CSS = [
  ".view-tog{display:inline-flex;gap:.4rem;align-items:center;margin-left:.6rem}.view-tog .pdf-open,.view-tog .pdf-print{font:600 12px/1.6 ui-sans-serif,system-ui,sans-serif;color:#24364f;background:none;border:0;cursor:pointer;text-decoration:underline}",
  ".pdf-printer{position:fixed;right:0;bottom:0;width:0;height:0;border:0}",
].join("\n");

export function writeCompanions(out, pages, chrome) {
  const specs = pages.map((page) => companionSpec(out, page));
  const results = renderPdfs(chrome, specs);
  return pages.map((page, i) => ({ page, pdf: page.replace(/\.html$/, ".pdf"), ok: results[i].ok, stderr: "" }));
}

function companionSpec(out, page) {
  const header = pageTitle(readFileSync(join(out, page), "utf8"));
  return { input: join(out, page), output: join(out, page.replace(/\.html$/, ".pdf")), header };
}

function pageTitle(html) {
  const raw = html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
  return raw.replace(/&amp;/g, "&").replace(/&[a-z#0-9]+;/gi, "").trim();
}
