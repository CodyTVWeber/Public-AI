import { extensionOf, CODE_EXTENSIONS } from "./detect_stacks.mjs";

const DOCS = "docs";
const STATIC = "static-site";
const APP = "app";
const APP_STACKS = new Set(["go", "rust", "maven", "gradle", "ruby", "php", "swift", "dotnet", "python"]);
const STATIC_EXTS = new Set(["html", "htm", "css", "scss", "sass", "less"]);
const DOC_EXTS = new Set(["md", "mdx", "rst", "adoc", "txt"]);
const ASSET_EXTS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp", "ico", "woff", "woff2", "ttf"]);
const SERVER_HINTS = /\b(express|fastify|koa|nestjs|next|nuxt|django|flask|fastapi|rails|spring|gin|fiber|actix)\b/i;

export function recommendPipeline(parts) {
  const tally = counts(parts._files || []);
  const docs = pickDocs(tally, parts);
  if (docs) return docs;
  const site = pickStatic(tally, parts);
  if (site) return site;
  return {
    pipeline_profile: APP,
    pipeline_profile_reason: "app or tool stack, or no stronger docs/static-site signal",
  };
}

function counts(files) {
  let docs = 0;
  let staticFiles = 0;
  let code = 0;
  let assets = 0;
  for (const name of files) {
    const ext = extensionOf(name);
    if (DOC_EXTS.has(ext)) docs += 1;
    else if (STATIC_EXTS.has(ext)) staticFiles += 1;
    else if (CODE_EXTENSIONS.has(ext)) code += 1;
    else if (ASSET_EXTS.has(ext)) assets += 1;
  }
  return { docs, staticFiles, code, assets };
}

function pickDocs(tally, parts) {
  if (tally.code > 0 || tally.staticFiles > 0) return null;
  if (parts.stacks.some((stack) => stack.name !== "shell")) return null;
  if (tally.docs === 0) return null;
  return { pipeline_profile: DOCS, pipeline_profile_reason: "markdown and notes dominate; no app or site sources" };
}

function pickStatic(tally, parts) {
  if (tally.staticFiles === 0) return null;
  if (hasServerStack(parts)) return null;
  if (tally.code > tally.staticFiles * 2 && parts.stacks.some((stack) => stack.name === "node")) return null;
  return {
    pipeline_profile: STATIC,
    pipeline_profile_reason: "HTML/CSS/assets present without a backend stack",
  };
}

function hasServerStack(parts) {
  if (parts.stacks.some((stack) => APP_STACKS.has(stack.name))) return true;
  if (!parts.stacks.some((stack) => stack.name === "node")) return false;
  return SERVER_HINTS.test(parts._package_text || "");
}
