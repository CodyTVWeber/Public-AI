import { GRADES, MARKER_KEYS, TAGS } from "./ai-health_const.mjs";

export function parseMarker(raw) {
  const row = asObject(raw);
  if (!row) return null;
  if (!knownKeys(row)) return null;
  if (!validSlug(row.slug)) return null;
  if (!GRADES.includes(row.grade)) return null;
  if (!TAGS.includes(row.tag)) return null;
  if (!row.session) return null;
  return { slug: row.slug, grade: row.grade, tag: row.tag, session: String(row.session) };
}

function asObject(raw) {
  if (raw && typeof raw === "object") return raw;
  try {
    return JSON.parse(String(raw || ""));
  } catch {
    return null;
  }
}

function knownKeys(row) {
  return Object.keys(row).every((key) => MARKER_KEYS.includes(key));
}

function validSlug(slug) {
  if (typeof slug !== "string" || !slug) return false;
  if (slug.startsWith("/") || slug.includes("..") || slug.includes("\\")) return false;
  return /^[A-Za-z0-9_./-]+$/.test(slug);
}
