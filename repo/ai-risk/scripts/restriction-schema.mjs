export function validateRestriction(doc) {
  const errors = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return ["restriction must be a mapping"];
  for (const key of Object.keys(doc)) {
    if (LOWER_KEYS.has(key)) errors.push("lowering field " + key);
    else if (!ALLOWED.has(key)) errors.push("unknown field " + key);
  }
  if (doc.min_risk !== "medium" && doc.min_risk !== "high") {
    errors.push("min_risk must be medium or high");
  }
  if (!nonEmpty(doc.reason)) errors.push("reason is required");
  if (!nonEmpty(doc.source) && !nonEmpty(doc.evidence)) errors.push("source or evidence is required");
  if (!hasAnyMatcher(doc)) errors.push("at least one matcher is required");
  for (const key of LIST_KEYS) {
    if (doc[key] !== undefined && !stringList(doc[key])) errors.push(key + " must be a string or string list");
  }
  return errors;
}

export function restrictionMatchers(doc) {
  return {
    paths: asList(doc.path).concat(asList(doc.paths)),
    tables: asList(doc.table).concat(asList(doc.tables)),
    columns: asList(doc.column).concat(asList(doc.columns)),
    functions: asList(doc.function).concat(asList(doc.functions)),
  };
}

function hasAnyMatcher(doc) {
  const matchers = restrictionMatchers(doc);
  return Boolean(matchers.paths.length || matchers.tables.length || matchers.columns.length || matchers.functions.length);
}

function asList(value) {
  if (value === undefined || value === "") return [];
  return Array.isArray(value) ? value.filter(nonEmpty) : [String(value)];
}

function stringList(value) {
  if (typeof value === TYPE_STRING) return value.length > 0;
  return Array.isArray(value) && value.every((item) => typeof item === TYPE_STRING && item.length > 0);
}

function nonEmpty(value) {
  return typeof value === TYPE_STRING && value.trim().length > 0;
}

const TYPE_STRING = "string";
const ALLOWED = new Set([
  "min_risk", "reason", "source", "evidence",
  "path", "paths", "table", "tables", "column", "columns", "function", "functions",
]);
const LOWER_KEYS = new Set(["allow", "exempt", "max_risk", "lower", "risk"]);
const LIST_KEYS = ["path", "paths", "table", "tables", "column", "columns", "function", "functions"];
