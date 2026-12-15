export const CARDINALITIES = new Set(["1:1", "1:N", "M:N"]);

function statusOf(type, node) {
  const anchors = node.anchors.length;
  const members = node.members.length;
  if (type.uniqueAnchor && anchors > 1) return "DUPLICATE";
  if (type.singleMember && members > 1) return "DUPLICATE";
  if (members > 0 && anchors === 0) return "DANGLING";
  if (anchors > 0 && members === 0 && node.needsUse !== false) return "DANGLING";
  return "OK";
}

export function createKinds() {
  const registry = new Map();

  function define(name, { title, cardinality }) {
    if (!CARDINALITIES.has(cardinality)) throw new Error("unknown cardinality " + cardinality);
    if (registry.has(name)) throw new Error("kind already defined " + name);
    registry.set(name, { title, cardinality });
  }

  function get(name) {
    const type = registry.get(name);
    if (!type) throw new Error("unknown kind " + name);
    return { name, ...type, uniqueAnchor: type.cardinality.startsWith("1:"), singleMember: type.cardinality.endsWith(":1") };
  }

  const names = () => [...registry.keys()];

  function check(name, nodes) {
    const type = get(name);
    return nodes.map((node) => ({ id: node.id, anchors: node.anchors, members: node.members, status: statusOf(type, node) }));
  }

  function summarize(name, nodes) {
    const type = get(name);
    const rows = check(name, nodes);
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

  return { define, get, names, check, summarize };
}
