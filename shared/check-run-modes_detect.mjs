import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SERVER_HINTS = /\b(express|fastify|koa|nestjs|next|nuxt|django|flask|fastapi|rails|spring|gin|fiber|actix|laravel|symfony)\b/i;
const UI_HINTS = /\b(react|vue|svelte|angular|solid-js|@solidjs|preact|remix|astro)\b/i;
const EXEMPT_FILE = ".ai/run-modes.json";

export function isAppRepo(root) {
  if (isExempt(root)) return false;
  if (docsProfile(root)) return false;
  if (isPureCli(root) && !hasServerSignal(root) && !hasUiSignal(root)) return false;
  return hasServerSignal(root) || hasUiSignal(root);
}

function isExempt(root) {
  const path = join(root, EXEMPT_FILE);
  if (!existsSync(path)) return false;
  try {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    return Boolean(raw && raw.exempt);
  } catch {
    return false;
  }
}

function docsProfile(root) {
  const path = join(root, ".ai", "verify.json");
  if (!existsSync(path)) return false;
  try {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    return raw && raw.profile === "docs";
  } catch {
    return false;
  }
}

function hasServerSignal(root) {
  const pkgText = packageText(root);
  if (pkgText && SERVER_HINTS.test(pkgText)) return true;
  if (textHas(join(root, "requirements.txt"), SERVER_HINTS)) return true;
  if (textHas(join(root, "pyproject.toml"), SERVER_HINTS)) return true;
  if (textHas(join(root, "Gemfile"), SERVER_HINTS)) return true;
  if (textHas(join(root, "composer.json"), SERVER_HINTS)) return true;
  if (goMainApp(root)) return true;
  if (existsSync(join(root, "cmd"))) return true;
  return false;
}

function hasUiSignal(root) {
  const pkgText = packageText(root);
  if (pkgText && UI_HINTS.test(pkgText)) return true;
  if (existsSync(join(root, "index.html"))) return true;
  if (existsSync(join(root, "app")) || existsSync(join(root, "pages"))) return true;
  return hasUiSourceDir(root);
}

function hasUiSourceDir(root) {
  for (const name of ["src", "web", "frontend", "client", "ui"]) {
    const dir = join(root, name);
    if (!existsSync(dir)) continue;
    if (listNames(dir).some((file) => /\.(tsx|jsx|vue|svelte)$/i.test(file))) return true;
  }
  return false;
}

function goMainApp(root) {
  if (!existsSync(join(root, "go.mod"))) return false;
  if (existsSync(join(root, "main.go"))) return true;
  return listNames(root).some((name) => name.endsWith(".go") && /package\s+main\b/.test(readSafe(join(root, name))));
}

function isPureCli(root) {
  const pkg = readJson(join(root, "package.json"));
  if (!pkg || !pkg.bin) return false;
  if (pkg.dependencies || pkg.peerDependencies) return false;
  return true;
}

function packageText(root) {
  return readSafe(join(root, "package.json"));
}

function textHas(path, re) {
  const text = readSafe(path);
  return Boolean(text) && re.test(text);
}

function readJson(path) {
  const text = readSafe(path);
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function readSafe(path) {
  if (!existsSync(path)) return "";
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function listNames(dir) {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}
