export function schemaErrors(schema, value, path = "$") {
  if (!schema || typeof schema !== "object") return [];
  if (schema.$ref) return schemaErrors(resolveRef(schema.$ref, schemaRoot(schema)), value, path);
  if (schema.oneOf) return oneOfErrors(schema, value, path);
  const typeError = typeMismatch(schema, value, path);
  if (typeError) return [typeError];
  if (schema.enum && !schema.enum.includes(value)) return [`${path} is not an allowed value`];
  if (schema.type === "object") return objectErrors(schema, value, path);
  if (schema.type === "array") return arrayErrors(schema, value, path);
  return [];
}

export function bindSchema(schema) {
  return walkBind(schema, schema);
}

function objectErrors(schema, value, path) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return [`${path} must be an object`];
  }
  const errors = [];
  const props = schema.properties || {};
  for (const key of Object.keys(value)) {
    if (props[key]) {
      errors.push(...schemaErrors(props[key], value[key], `${path}.${key}`));
      continue;
    }
    if (schema.additionalProperties === false) errors.push(`${path}.${key} is unknown`);
  }
  for (const key of schema.required || []) {
    if (!(key in value)) errors.push(`${path}.${key} is required`);
  }
  return errors;
}

function arrayErrors(schema, value, path) {
  if (!Array.isArray(value)) return [`${path} must be an array`];
  if (!schema.items) return [];
  return value.flatMap((item, index) => schemaErrors(schema.items, item, `${path}[${index}]`));
}

function typeMismatch(schema, value, path) {
  if (!schema.type) return "";
  if (schema.type === "integer") {
    return Number.isInteger(value) ? "" : `${path} must be an integer`;
  }
  if (schema.type === "array") return Array.isArray(value) ? "" : `${path} must be an array`;
  if (schema.type === "object") {
    const ok = value !== null && typeof value === "object" && !Array.isArray(value);
    return ok ? "" : `${path} must be an object`;
  }
  return typeof value === schema.type ? "" : `${path} must be a ${schema.type}`;
}

function oneOfErrors(schema, value, path) {
  const matches = schema.oneOf.filter((option) => schemaErrors(option, value, path).length === 0);
  if (matches.length === 1) return [];
  return [`${path} does not match the allowed shapes`];
}

function resolveRef(ref, root) {
  const parts = ref.replace(/^#\//, "").split("/");
  return parts.reduce((node, part) => node[part], root);
}

function schemaRoot(schema) {
  return schema.__root || schema;
}

function walkBind(node, root) {
  if (!node || typeof node !== "object") return node;
  if (Array.isArray(node)) return node.map((item) => walkBind(item, root));
  const bound = { ...node, __root: root };
  for (const key of Object.keys(node)) {
    if (key === "__root") continue;
    bound[key] = walkBind(node[key], root);
  }
  return bound;
}
