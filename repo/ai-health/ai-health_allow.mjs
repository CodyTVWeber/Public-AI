import { gitFiles, readText, absOf } from "./ai-health_fs.mjs";
import { MANIFEST_REL } from "./ai-health_const.mjs";

export function allowedSlugs(root) {
  const files = new Set(gitFiles(root));
  for (const name of manifestNames(root)) files.add(name);
  return files;
}

export function slugAllowed(root, slug) {
  return allowedSlugs(root).has(slug);
}

function manifestNames(root) {
  const parsed = parseManifest(readText(absOf(root, MANIFEST_REL)) || "{}");
  return [...(parsed.core || []), ...(parsed.other || []), ...(parsed.aliases || []), ...(parsed.slashOnly || [])];
}

function parseManifest(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}
