import { checkSite as checkKnowledgeSite } from "../../../../shared/knowledge/site-check.mjs";
import { checkItems } from "./check-items.mjs";

const LAYERS = new Map([["rfp", "rfp"], ["rfp.html", "rfp"], ["xref", "xref"], ["contracts", "contracts"]]);
const layerOf = (path) => LAYERS.get(path.split("/")[0]) ?? null;

export function checkSite(root) {
  const site = checkKnowledgeSite(root, { layerOf });
  const itemGaps = checkItems(root);
  return { ...site, missingBack: [...site.missingBack, ...itemGaps.missing], itemLinks: itemGaps.checked };
}
