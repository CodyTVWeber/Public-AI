import { mappingNodes } from "../../../shared/knowledge/mapping.mjs";
import { createKinds } from "../../../shared/knowledge/kinds.mjs";

const kinds = createKinds();
kinds.define("requirements", { title: "Requirements References", cardinality: "M:N" });
kinds.define("definitions", { title: "Definition References", cardinality: "1:N" });

export const defineRelation = kinds.define;
export const relationType = kinds.get;
export const relationNames = kinds.names;
export const checkRelation = kinds.check;
export const summarizeRelation = kinds.summarize;

export const requirementNodes = (requirements, xref) =>
  mappingNodes(requirements, xref.entries, { anchor: "RFP", entryIdOf: (e) => e.rfp_id, memberOf: (l) => l.doc + " " + l.address });
