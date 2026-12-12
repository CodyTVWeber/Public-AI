export function unsupportedKeywords(schema) {
  const found = new Set();
  collectUnsupported(schema, found);
  return [...found];
}

export function validateAgainst(root, data) {
  const ctx = { root, errors: [] };
  checkNode(ctx, { schema: root, data, path: '' });
  return ctx.errors;
}

export function applyDefaults(root, data) {
  return fillNode(root, { schema: root, data });
}

function checkNode(ctx, at) {
  const node = resolveRef(ctx.root, at.schema);
  const issue = (message) => ctx.errors.push(`${at.path || '/'}: ${message}`);
  const view = { ctx, node, data: at.data, path: at.path, issue };
  if (node.type && !TYPE_TESTS[node.type](at.data)) {
    issue(`expected ${node.type}`);
    return;
  }
  checkValue(view);
  if (Array.isArray(at.data)) checkArray(view);
  if (isObject(at.data)) checkObject(view);
  checkConditions(view);
}

function checkValue(view) {
  const { node, data, issue } = view;
  if ('const' in node && data !== node.const) issue(`must equal ${JSON.stringify(node.const)}`);
  if (node.enum && !node.enum.includes(data)) issue(`must be one of ${node.enum.join(', ')}`);
  if (typeof data === 'string') checkString(view);
  if (typeof data === 'number') checkNumber(view);
}

function checkString(view) {
  const { node, data, issue } = view;
  if (node.pattern && !new RegExp(node.pattern, 'u').test(data)) issue(`does not match ${node.pattern}`);
  if (node.minLength !== undefined && data.length < node.minLength) issue(`shorter than ${node.minLength}`);
  if (node.maxLength !== undefined && data.length > node.maxLength) issue(`longer than ${node.maxLength}`);
}

function checkNumber(view) {
  const { node, data, issue } = view;
  if (node.minimum !== undefined && data < node.minimum) issue(`below ${node.minimum}`);
  if (node.maximum !== undefined && data > node.maximum) issue(`above ${node.maximum}`);
}

function checkArray(view) {
  const { node, data, issue } = view;
  if (node.minItems !== undefined && data.length < node.minItems) issue(`fewer than ${node.minItems} items`);
  if (node.maxItems !== undefined && data.length > node.maxItems) issue(`more than ${node.maxItems} items`);
  if (node.uniqueItems && new Set(data.map((item) => JSON.stringify(item))).size !== data.length) issue('items must be unique');
  if (node.items) data.forEach((item, index) => visit(view, { schema: node.items, data: item, segment: index }));
}

function checkObject(view) {
  const { data, issue } = view;
  for (const key of view.node.required ?? []) {
    if (!Object.hasOwn(data, key)) issue(`missing required key ${key}`);
  }
  for (const [key, value] of Object.entries(data)) checkMember(view, { key, value });
}

function checkMember(view, entry) {
  const known = view.node.properties ?? {};
  if (view.node.propertyNames) visit(view, { schema: view.node.propertyNames, data: entry.key, segment: entry.key });
  if (Object.hasOwn(known, entry.key)) visit(view, { schema: known[entry.key], data: entry.value, segment: entry.key });
  else checkExtra(view, entry);
}

function checkExtra(view, entry) {
  const extra = view.node.additionalProperties;
  if (extra === false) view.issue(`unknown key ${entry.key}`);
  else if (isObject(extra)) visit(view, { schema: extra, data: entry.value, segment: entry.key });
}

function checkConditions(view) {
  const { ctx, node, data, path } = view;
  if (node.if && node.then && passes(ctx, { schema: node.if, data, path })) checkNode(ctx, { schema: node.then, data, path });
  for (const part of node.allOf ?? []) checkNode(ctx, { schema: part, data, path });
}

function passes(ctx, at) {
  const probe = { root: ctx.root, errors: [] };
  checkNode(probe, at);
  return probe.errors.length === 0;
}

function visit(view, child) {
  checkNode(view.ctx, { schema: child.schema, data: child.data, path: `${view.path}/${child.segment}` });
}

function fillNode(root, at) {
  const node = resolveRef(root, at.schema);
  const view = { root, node, data: at.data };
  if (Array.isArray(at.data)) return node.items ? at.data.map((item) => fillNode(root, { schema: node.items, data: item })) : at.data;
  return isObject(at.data) ? fillExtras(view, fillObject(view)) : at.data;
}

function fillObject(view) {
  const known = view.node.properties ?? {};
  const result = { ...view.data };
  for (const [key, schema] of Object.entries(known)) {
    const filled = fillMember(view, { key, schema });
    if (filled) result[key] = filled.value;
  }
  return result;
}

function fillMember(view, entry) {
  const resolved = resolveRef(view.root, entry.schema);
  if (Object.hasOwn(view.data, entry.key)) return { value: fillNode(view.root, { schema: entry.schema, data: view.data[entry.key] }) };
  if (!('default' in resolved)) return null;
  return { value: fillNode(view.root, { schema: entry.schema, data: structuredClone(resolved.default) }) };
}

function fillExtras(view, result) {
  const extra = view.node.additionalProperties;
  if (!isObject(extra)) return result;
  const known = view.node.properties ?? {};
  const pairs = Object.entries(result).map(([key, value]) => [key, Object.hasOwn(known, key) ? value : fillNode(view.root, { schema: extra, data: value })]);
  return Object.fromEntries(pairs);
}

function collectUnsupported(node, found) {
  if (!isObject(node)) return;
  for (const [key, value] of Object.entries(node)) {
    if (!SUPPORTED_KEYWORDS.has(key)) found.add(key);
    childSchemas(key, value).forEach((child) => collectUnsupported(child, found));
  }
}

function childSchemas(key, value) {
  if (SCHEMA_MAPS.includes(key)) return Object.values(value);
  if (key === 'allOf') return value;
  return SCHEMA_VALUES.includes(key) ? [value] : [];
}

function resolveRef(root, schema) {
  if (!schema.$ref) return schema;
  const { $ref, ...siblings } = schema;
  const name = $ref.replace('#/$defs/', '');
  if (!$ref.startsWith('#/$defs/') || !Object.hasOwn(root.$defs ?? {}, name)) throw new Error(`unresolved $ref ${$ref}`);
  return { ...root.$defs[name], ...siblings };
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const SUPPORTED_KEYWORDS = new Set([
  '$schema', '$defs', '$ref', 'title', 'description', 'type', 'properties', 'required',
  'additionalProperties', 'propertyNames', 'items', 'minItems', 'maxItems', 'uniqueItems',
  'enum', 'const', 'pattern', 'minLength', 'maxLength', 'minimum', 'maximum', 'default',
  'if', 'then', 'allOf',
]);

const SCHEMA_MAPS = ['properties', '$defs'];
const SCHEMA_VALUES = ['items', 'additionalProperties', 'propertyNames', 'if', 'then'];

const TYPE_TESTS = {
  object: (value) => isObject(value),
  array: (value) => Array.isArray(value),
  string: (value) => typeof value === 'string',
  integer: (value) => Number.isInteger(value),
  number: (value) => typeof value === 'number' && Number.isFinite(value),
  boolean: (value) => typeof value === 'boolean',
  null: (value) => value === null,
};
