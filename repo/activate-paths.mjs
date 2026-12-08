import path from "node:path";

const SKILL_NAME = "SKILL.md";
const MIN_BASENAME = 8;
const SOURCE_EXT = new Set(["sh", "mjs", "js", "cjs", "ts", "tsx", "jsx", "py", "go", "rs", "sql", "rb", "java", "kt"]);
const SKIP_BASENAMES = new Set(["main.mjs", "index.mjs", "index.js", "index.ts", "check.sh", "lib.sh", "util.sh", "common.sh"]);
const CODE_EXT = /\.(java|kt|kts|scala|go|py|rb|rs|cs|php|ex|exs|swift|ts|tsx|js|jsx|mjs|cjs|vue|svelte|sh|sql)$/;
const SCRIPT_EXT = /\.(sh|mjs|js|awk)$/;
const DOC_EXT = /\.(md|mdx|rst|txt|adoc)$/;
const UI_EXT = /\.(tsx|jsx|vue|svelte|html|css|scss|sass|less|svg|hbs|erb|ftl|png|jpe?g|gif|webp|ico)$/;
const TEST_PATH = /(?:^|\/)(?:tests?|spec|__tests__|e2e)\/|\.(?:test|spec)\.|_test\.|_spec\.|(?:^|\/)test_|tests?\.[a-z]+$/;
const DOC_PATH = /(?:^|\/)docs\/|(?:^|\/)(?:license|changelog)/;
const UI_PATH = /\.stories\.|(?:^|\/)(?:components|pages|views|templates|styles)\//;
const DB_PATH = /\.(?:sql|prisma)$|(?:^|\/)(?:migrations?|db\/migrate|flyway|liquibase|schemas?|entit(?:y|ies)|models?|repositor(?:y|ies))(?:\/|\.)/;
const SECURITY_PATH = /auth|login|session|oauth|crypto|secur|permission|rbac|jwt|credential|secret/;
const CATALOG_PATH = /(?:^|\/)skill\.md$|(?:^|\/)catalog\.md$|skills-manifest\.json$/;
const ASSET_MARK = "/setup-repo/assets/";
const ASSET_TESTS_MARK = "/setup-repo/assets/scripts/tests/";
const MODULE_MARK = "/node_modules/";

export function classesFor(file) {
  const lower = file.toLowerCase();
  const names = [];
  if (isTestPath(lower)) names.push("test");
  if (isDocsPath(lower)) names.push("docs");
  if (isUiPath(lower)) names.push("ui");
  if (isDbPath(lower)) names.push("db");
  if (isSecurityPath(lower)) names.push("security");
  if (isCatalogPath(lower)) names.push("catalog");
  if (isScriptPath(lower)) names.push("script");
  if (isCodePath(lower)) names.push("code");
  return names;
}

export function pairTests(file) {
  if (isTestPath(file)) return [];
  const dir = path.posix.dirname(file);
  const base = path.posix.basename(file);
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return [];
  const stem = base.slice(0, dot);
  return [
    joinPosix(dir, stem + ".test.sh"),
    joinPosix(dir, stem + ".test.mjs"),
    joinPosix(dir, "tests/" + stem + ".test.sh"),
    joinPosix(dir, "tests/" + stem + ".test.mjs"),
  ];
}

export function subjectsOf(file) {
  const base = path.posix.basename(file);
  const match = /^(.*)\.test\.(sh|mjs)$/.exec(base);
  if (!match) return [];
  const stem = match[1];
  const dir = path.posix.dirname(file);
  const names = [stem + ".sh", stem + ".mjs", stem + ".js"];
  const out = names.map((name) => joinPosix(dir, name));
  if (path.posix.basename(dir) !== "tests") return out;
  const parent = path.posix.dirname(dir);
  for (const name of names) out.push(joinPosix(parent, name));
  return out;
}

export function aiKind(file) {
  if (file.endsWith("/" + SKILL_NAME) || file === SKILL_NAME) return "skill";
  if (file === "CATALOG.md" || file.endsWith("/CATALOG.md") || file.endsWith("/skills-manifest.json")) return "catalog";
  if (file === "AGENTS.md" || file.endsWith("/AGENTS.md") || file.endsWith("/CLAUDE.md") || file.endsWith("/GEMINI.md")) return "entry";
  if (file === "PRIVACY.md" || file.endsWith("/PRIVACY.md")) return "rule";
  if (isSharedRule(file) || (file.includes("/rules/") && file.endsWith(".md"))) return "rule";
  if (file.includes("/adapters/") || file.includes("/githooks/") || file.endsWith(".claude/settings.json")) return "hook";
  if (file.includes("/assets/templates/") || file.endsWith("/assets/pr-body.md")) return "template";
  if (isCheckScript(file) || (file.startsWith("repo/guard/") && file.endsWith(".sh"))) return "check";
  return "";
}

export function skillOf(file, skillDirs) {
  const dirs = [...skillDirs].filter(Boolean).sort(longestFirst);
  for (const dir of dirs) {
    const skill = dir + "/" + SKILL_NAME;
    if (file === skill) return "";
    if (file.startsWith(dir + "/")) return skill;
  }
  return "";
}

export function dependentBasenames(changed) {
  const names = new Set();
  for (const file of changed) {
    const base = path.posix.basename(file);
    const ext = base.slice(base.lastIndexOf(".") + 1);
    if (base.length < MIN_BASENAME || SKIP_BASENAMES.has(base) || !SOURCE_EXT.has(ext)) continue;
    names.add(base);
  }
  return [...names];
}

export function suiteTest(file) {
  if (file.includes(MODULE_MARK)) return false;
  return !file.includes(ASSET_MARK) || file.includes(ASSET_TESTS_MARK);
}

export function isCodePath(file) {
  if (isTestPath(file) || isDocsPath(file)) return false;
  return CODE_EXT.test(file);
}

export function isScriptPath(file) {
  if (isTestPath(file) || isDocsPath(file)) return false;
  return SCRIPT_EXT.test(file);
}

export function isDocsPath(file) {
  return DOC_EXT.test(file) || DOC_PATH.test(file);
}

export function isTestPath(file) {
  return TEST_PATH.test(file);
}

export function isUiPath(file) {
  return UI_EXT.test(file) || UI_PATH.test(file);
}

export function isDbPath(file) {
  return DB_PATH.test(file);
}

export function isSecurityPath(file) {
  return SECURITY_PATH.test(file);
}

export function isCatalogPath(file) {
  return CATALOG_PATH.test(file);
}

function isSharedRule(file) {
  return file.startsWith("shared/") && file.endsWith(".md") && !file.endsWith("/README.md");
}

function isCheckScript(file) {
  return /(?:^|\/)(?:check|lint)-[^/.]+\.(?:sh|mjs)$/.test(file);
}

function joinPosix(dir, name) {
  if (!dir || dir === ".") return name;
  return dir + "/" + name;
}

function longestFirst(left, right) {
  return right.length - left.length;
}
