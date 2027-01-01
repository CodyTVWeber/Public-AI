import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { parseRestrictionYaml } from "./restriction-yaml.mjs";
import { validateRestriction } from "./restriction-schema.mjs";

export function loadRestrictions(root) {
  const dir = path.join(root, RESTRICTION_DIR);
  if (!existsSync(dir)) return [];
  return yamlNames(dir).map((name) => readOne(dir, name));
}

export function readRestrictionFile(filePath) {
  const text = readFileSync(filePath, "utf8");
  const doc = parseRestrictionYaml(text);
  return { text, doc, errors: validateRestriction(doc) };
}

function yamlNames(dir) {
  return readdirSync(dir).filter((name) => name.endsWith(".yml")).sort();
}

function readOne(dir, name) {
  const filePath = path.join(dir, name);
  try {
    const parsed = readRestrictionFile(filePath);
    return { name, path: filePath, ...parsed };
  } catch (err) {
    return { name, path: filePath, text: "", doc: {}, errors: [err.message] };
  }
}

export const RESTRICTION_DIR = ".ai/risk/restrictions";
export const NAME_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.yml$/;
