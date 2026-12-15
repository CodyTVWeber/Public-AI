import { columnsOf, widestColumn } from "./flow-diagram_layout.mjs";

export const KINDS = ["actor", "service", "db", "saas"];
export const DEFAULT_MAX_NODES = 7;
export const MAX_PER_COLUMN = 3;
export const EXTRA_NODES = 5;
const MAX_NODE_LABEL = 28;
const MAX_EDGE_LABEL = 48;

export function validateSpec(spec, maxNodes = DEFAULT_MAX_NODES) {
  const errors = [];
  if (!spec || !Array.isArray(spec.flows) || spec.flows.length === 0) {
    return ["spec needs a non-empty flows array"];
  }
  const ids = new Set();
  spec.flows.forEach((flow, i) => {
    const name = flow.id ?? `flows[${i}]`;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(flow.id ?? "")) errors.push(`${name}: id must be lowercase letters, digits, hyphens`);
    if (ids.has(flow.id)) errors.push(`${name}: duplicate flow id`);
    ids.add(flow.id);
    errors.push(...flowErrors(flow, name, maxNodes));
  });
  return errors;
}

function flowErrors(flow, name, maxNodes) {
  const nodes = flow.nodes ?? [];
  const edges = flow.edges ?? [];
  const errors = [];
  if (nodes.length === 0 || edges.length === 0) errors.push(`${name}: needs nodes and edges`);
  errors.push(...nodeErrors(nodes, name));
  errors.push(...edgeErrors(edges, new Set(nodes.map((n) => n.id)), name));
  errors.push(...orphanErrors(nodes, edges, name));
  errors.push(...textErrors(flow, name));
  if (errors.length === 0) errors.push(...sizeErrors(flow, name, maxNodes));
  return errors;
}

function sizeErrors(flow, name, maxNodes) {
  const columns = columnsOf(flow);
  const widest = widestColumn(flow);
  const total = flow.nodes.length;
  const errors = [];
  if (columns > maxNodes) errors.push(`${name}: ${columns} columns, max ${maxNodes}; split into more flows`);
  if (widest > MAX_PER_COLUMN) errors.push(`${name}: ${widest} nodes stacked in one column, max ${MAX_PER_COLUMN}; split into more flows`);
  if (total > maxNodes + EXTRA_NODES) errors.push(`${name}: ${total} nodes, max ${maxNodes + EXTRA_NODES}; split into more flows`);
  return errors;
}

function textErrors(flow, name) {
  const errors = [];
  for (const field of ["title", "description"]) {
    if (flow[field] !== undefined && typeof flow[field] !== "string") errors.push(`${name}: ${field} must be a string`);
  }
  if (flow.notes !== undefined && !(Array.isArray(flow.notes) && flow.notes.every((n) => typeof n === "string"))) {
    errors.push(`${name}: notes must be an array of strings`);
  }
  for (const [kind, items] of [["node", flow.nodes ?? []], ["edge", flow.edges ?? []]]) {
    items.forEach((item, i) => {
      for (const field of ["ref", "href"]) {
        if (item[field] !== undefined && typeof item[field] !== "string") errors.push(`${name}: ${kind} ${i + 1} ${field} must be a string`);
      }
    });
  }
  (flow.edges ?? []).forEach((edge, i) => {
    if (edge.note !== undefined && typeof edge.note !== "string") errors.push(`${name}: edge ${i + 1} note must be a string`);
  });
  return errors;
}

function nodeErrors(nodes, name) {
  const seen = new Set();
  return nodes.flatMap((node) => {
    const errors = [];
    if (seen.has(node.id)) errors.push(`${name}: duplicate node id ${node.id}`);
    seen.add(node.id);
    if (!KINDS.includes(node.kind)) errors.push(`${name}: node ${node.id} kind must be one of ${KINDS.join(", ")}`);
    if (!node.label || node.label.length > MAX_NODE_LABEL) errors.push(`${name}: node ${node.id} label needs 1-${MAX_NODE_LABEL} chars`);
    return errors;
  });
}

function edgeErrors(edges, nodeIds, name) {
  return edges.flatMap((edge, i) => {
    const errors = [];
    for (const end of ["from", "to"]) {
      if (!nodeIds.has(edge[end])) errors.push(`${name}: edge ${i + 1} ${end} unknown node ${edge[end]}`);
    }
    if (edge.from === edge.to) errors.push(`${name}: edge ${i + 1} loops on one node`);
    if (!edge.label || edge.label.length > MAX_EDGE_LABEL) errors.push(`${name}: edge ${i + 1} label needs 1-${MAX_EDGE_LABEL} chars`);
    return errors;
  });
}

function orphanErrors(nodes, edges, name) {
  const used = new Set(edges.flatMap((e) => [e.from, e.to]));
  return nodes.filter((n) => !used.has(n.id)).map((n) => `${name}: node ${n.id} has no edge`);
}
