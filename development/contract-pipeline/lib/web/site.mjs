import { rmSync } from "node:fs";
import { join } from "node:path";
import { writeText } from "../common.mjs";
import { copyMounts } from "./mount.mjs";
import { renderIndex, renderMatrix } from "./index-pages.mjs";
import { navEntries, paths, prefix } from "./layout.mjs";
import { clauseMarker, renderContract } from "./contract.mjs";
import { renderStyledDoc, renderStyledSubpage } from "./styled.mjs";
import { skinOf } from "./skins.mjs";
import { renderRfp } from "./rfp.mjs";
import { siteCss } from "./style.mjs";
import { THEME_FILE } from "./theme.mjs";
import { renderXref } from "./xref-page.mjs";
import { renderBrowse } from "./browse.mjs";
import { renderDef, renderDefs } from "./def-pages.mjs";

const OWNED = ["index.html", "matrix.html", "browse.html", "defs.html", "def", "rfp.html", "rfp.pdf", "style.css", THEME_FILE, "rfp", "xref", "contracts", "packages"];

export function siteFiles(model) {
  const files = [["style.css", siteCss(model.theme)], ...(model.theme ? [[THEME_FILE, model.theme]] : []), [paths.index(), renderIndex(model)], ["matrix.html", renderMatrix(model)], [paths.browse(), renderBrowse(model)], ["rfp.html", renderRfp(model)]];
  for (const item of model.items) files.push([paths.xref(item), renderXref(model, item)]);
  if (model.defs) files.push([paths.defs(), renderDefs(model)], ...model.defs.items.map((item) => [paths.def(item), renderDef(model, item)]));
  for (const doc of model.docs) files.push([paths.doc(doc), doc.styled ? styledPage(model, doc) : renderContract(model, doc)]);
  for (const doc of model.docs) (doc.subpages ?? []).forEach((sp, i) => files.push([paths.sub(sp), renderStyledSubpage(doc, i, { ...styledOptions(model, doc), pdf: model.pdf ? sp.file.replace(/\.html$/, ".pdf") : null, parentFile: doc.slug + ".html" })]));
  const taken = new Set();
  for (const [path] of files) if (taken.has(path)) throw new Error("duplicate page: " + path); else taken.add(path);
  return files;
}

const styledOptions = (model, doc) => ({ nav: navEntries(1)(model), marker: model.marker ?? "b", markerFor: (clause) => clauseMarker(model, clause, 1), skin: skinOf(model, doc.name, "web"), theme: model.theme ? prefix(1) + THEME_FILE : null });
const styledPage = (model, doc) => renderStyledDoc(doc, { ...styledOptions(model, doc), pdf: model.pdf ? doc.slug + ".pdf" : null });

export const documentPages = (model) => ["rfp.html", ...model.docs.flatMap((doc) => [paths.doc(doc), ...(doc.subpages ?? []).map((sp) => paths.sub(sp))])];

export function writeSite(model, out) {
  for (const name of OWNED) rmSync(join(out, name), { recursive: true, force: true });
  const files = siteFiles(model);
  for (const [path, text] of files) writeText(join(out, path), text);
  copyMounts(model.mounts ?? [], out);
  return files.map(([path]) => path);
}
