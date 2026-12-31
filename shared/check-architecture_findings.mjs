import { matchGlob } from "./check-architecture_graph.mjs";

export function collectFindings(model, rules) {
  const inbound = inboundByGroup(model.groupEdges);
  const consumers = consumersByUnit(model, inbound);
  return {
    cycles: model.cycles,
    upward: upwardDeps(model),
    singleUser: singleUserParts(model, inbound, rules),
    clusters: coUsedClusters(model, consumers, rules),
    loose: looseSprawl(model, rules),
    unused: unusedUnits(model, inbound),
    lowCohesion: lowCohesionGroups(model, consumers, rules),
  };
}

function upwardDeps(model) {
  const rows = [];
  for (const edge of model.groupEdges) {
    const from = model.groupMeta.get(edge.from);
    const to = model.groupMeta.get(edge.to);
    if (!from || !to) continue;
    if (to.layer > from.layer) rows.push(edge);
  }
  return rows;
}

function singleUserParts(model, inbound, rules) {
  const rows = [];
  for (const [name, meta] of model.groupMeta) {
    if (meta.loose) continue;
    if (meta.kind !== "part" && meta.kind !== "feature-group") continue;
    if (okSingle(name, meta, rules.single_user_ok)) continue;
    const users = inbound.get(name) || new Set();
    if (users.size === 1) rows.push({ group: name, user: [...users][0], kind: meta.kind });
  }
  return rows;
}

function coUsedClusters(model, consumers, rules) {
  const units = [...model.groupMeta.values()].filter(
    (meta) => meta.loose || meta.kind === "part",
  );
  const clusters = [];
  const seen = new Set();
  for (let i = 0; i < units.length; i += 1) {
    for (let j = i + 1; j < units.length; j += 1) {
      const left = units[i];
      const right = units[j];
      const score = jaccard(consumers.get(left.name), consumers.get(right.name));
      if (score < rules.together_threshold) continue;
      const key = [left.name, right.name].sort().join("\0");
      if (seen.has(key)) continue;
      seen.add(key);
      const members = growCluster({
        units,
        consumers,
        seed: left.name,
        threshold: rules.together_threshold,
      });
      const memberKey = members.slice().sort().join("\0");
      if (seen.has(`c:${memberKey}`)) continue;
      seen.add(`c:${memberKey}`);
      if (members.length < 2) continue;
      clusters.push({
        members,
        score,
        consumers: sharedConsumers(members, consumers),
      });
    }
  }
  return clusters;
}

function growCluster(opts) {
  const members = [opts.seed];
  for (const unit of opts.units) {
    if (unit.name === opts.seed) continue;
    if (members.every((name) => jaccard(opts.consumers.get(name), opts.consumers.get(unit.name)) >= opts.threshold)) {
      members.push(unit.name);
    }
  }
  return members.sort();
}

function looseSprawl(model, rules) {
  const files = [...model.membership.entries()]
    .filter(([, group]) => String(group).startsWith("loose:"))
    .map(([file]) => file)
    .sort();
  return { count: files.length, max: rules.max_loose_shared, over: files.length > rules.max_loose_shared, files };
}

function unusedUnits(model, inbound) {
  const rows = [];
  for (const [name, meta] of model.groupMeta) {
    if (meta.loose || meta.kind === "entry") continue;
    const users = inbound.get(name) || new Set();
    if (users.size === 0) rows.push({ group: name, kind: meta.kind });
  }
  return rows;
}

function lowCohesionGroups(model, consumers, rules) {
  const rows = [];
  for (const [name, meta] of model.groupMeta) {
    if (meta.loose || meta.kind !== "feature-group") continue;
    const members = filesOfGroup(model, name);
    if (members.length < 2) continue;
    const score = meanPairwise(members.map((file) => consumers.get(file) || consumers.get(name)));
    if (score < rules.min_cohesion) rows.push({ group: name, score, min: rules.min_cohesion });
  }
  return rows;
}

function filesOfGroup(model, name) {
  return [...model.membership.entries()].filter(([, group]) => group === name).map(([file]) => file);
}

function inboundByGroup(groupEdges) {
  const map = new Map();
  for (const edge of groupEdges) {
    if (!map.has(edge.to)) map.set(edge.to, new Set());
    map.get(edge.to).add(edge.from);
  }
  return map;
}

function consumersByUnit(model, inbound) {
  const map = new Map();
  for (const name of model.groupMeta.keys()) {
    map.set(name, inbound.get(name) || new Set());
  }
  return map;
}

function okSingle(name, meta, globs) {
  return globs.some((pattern) => matchGlob(name, pattern) || matchGlob(meta.name, pattern));
}

function jaccard(left, right) {
  const a = left || new Set();
  const b = right || new Set();
  if (!a.size && !b.size) return 0;
  let inter = 0;
  for (const item of a) if (b.has(item)) inter += 1;
  return inter / (a.size + b.size - inter);
}

function sharedConsumers(members, consumers) {
  let set = null;
  for (const name of members) {
    const next = consumers.get(name) || new Set();
    set = set ? intersect(set, next) : new Set(next);
  }
  return [...(set || [])].sort();
}

function intersect(left, right) {
  const out = new Set();
  for (const item of left) if (right.has(item)) out.add(item);
  return out;
}

function meanPairwise(sets) {
  if (sets.length < 2) return 1;
  let total = 0;
  let count = 0;
  for (let i = 0; i < sets.length; i += 1) {
    for (let j = i + 1; j < sets.length; j += 1) {
      total += jaccard(sets[i], sets[j]);
      count += 1;
    }
  }
  return count ? total / count : 1;
}
