const CARDINALITIES = new Set(["1:1", "1:N", "M:N"]);

const registry = new Map([
  ["requirements", { title: "Requirements References", cardinality: "M:N" }],
  ["definitions", { title: "Definition References", cardinality: "1:N" }],
]);

export function defineRelation(name, { title, cardinality }) {
  if (!CARDINALITIES.has(cardinality)) throw new Error("unknown cardinality " + cardinality);
  if (registry.has(name)) throw new Error("relation already defined " + name);
  registry.set(name, { title, cardinality });
}

export function relationType(name) {
  const type = registry.get(name);
  if (!type) throw new Error("unknown relation " + name);
  return { name, ...type, uniqueAnchor: type.cardinality.startsWith("1:"), singleMember: type.cardinality.endsWith(":1") };
}

export const relationNames = () => [...registry.keys()];

function statusOf(type, node) {
  const anchors = node.anchors.length;
  const members = node.members.length;
  if (type.uniqueAnchor && anchors > 1) return "DUPLICATE";
  if (type.singleMember && members > 1) return "DUPLICATE";
  if (members > 0 && anchors === 0) return "DANGLING";
  if (anchors > 0 && members === 0 && node.needsUse !== false) return "DANGLING";
  return "OK";
}

export function checkRelation(name, nodes) {
  const type = relationType(name);
  return nodes.map((node) => ({ id: node.id, anchors: node.anchors, members: node.members, status: statusOf(type, node) }));
}

export function summarizeRelation(name, nodes) {
  const type = relationType(name);
  const rows = checkRelation(name, nodes);
  const count = (status) => rows.filter((r) => r.status === status).length;
  const sources = new Map();
  for (const node of nodes) for (const member of new Set(node.members)) sources.set(member, (sources.get(member) ?? 0) + 1);
  return {
    title: type.title,
    cardinality: type.cardinality,
    nodes: rows.length,
    ok: count("OK"),
    dangling: count("DANGLING"),
    duplicate: count("DUPLICATE"),
    multi_member: nodes.filter((n) => new Set(n.members).size > 1).length,
    multi_anchor: [...sources.values()].filter((n) => n > 1).length,
  };
}

export function requirementNodes(requirements, xref) {
  const entries = new Map((xref.entries ?? []).map((e) => [e.rfp_id, e]));
  return requirements.map((r) => {
    const entry = entries.get(r.id);
    return { id: r.id, anchors: ["RFP"], members: (entry?.links ?? []).map((l) => l.doc + " " + l.address), needsUse: !entry?.waiver };
  });
}
