import { exitUsage } from "./exit-usage.mjs";
import { ADAPTERS, extensionsOf, languageIds } from "./code-graph.mjs";

export function applyGraphConfig(raw, label) {
  const languages = asLanguages(raw.languages, label);
  const extensions = asExtensions(raw.extensions, languages, label);
  return { languages, extensions };
}

export function defaultExtensions() {
  return extensionsOf(languageIds());
}

export function defaultLanguages() {
  return languageIds();
}

function asLanguages(value, label) {
  if (value == null) return defaultLanguages();
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    exitUsage(`${label}: languages must be a string array`);
  }
  const known = new Set(languageIds());
  for (const id of value) {
    if (!known.has(id)) exitUsage(`${label}: unknown language ${id}`);
  }
  return value.length ? value : defaultLanguages();
}

function asExtensions(value, languages, label) {
  if (value == null) return extensionsOf(languages);
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    exitUsage(`${label}: extensions must be a string array`);
  }
  return value.map(normalizeExt);
}

function normalizeExt(ext) {
  return ext.startsWith(".") ? ext : `.${ext}`;
}

export { ADAPTERS };
