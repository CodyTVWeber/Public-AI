import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const STACK_PATHS_FILE = ".ai/stack-paths.json";
export const DEFAULT_FAST_TRACK_MAX_LINES = 40;

export const DEFAULT_STACK_PATHS = {
  migrationDirs: ["db/migrations", "db/migrate", "prisma/migrations"],
  edgeGlobs: ["edge-functions/*", "*/edge-functions/*"],
  migrationHistoryTable: "schema_migrations",
  supportPathGlobs: [".github/*", ".gitlab/*"],
  ciFiles: [["gitlab", ".gitlab-ci.yml"]],
  protectedPathGlobs: [
    "**/.github/**",
    "**/.gitlab/**",
    "**/.gitlab-ci.yml",
    "**/Jenkinsfile",
    "**/azure-pipelines.yml",
    "**/.githooks/**",
    "**/.husky/**",
    "**/lefthook.yml",
    "**/.pre-commit-config.yaml",
    "**/.git/hooks/**",
    "**/AGENTS.md",
    "**/CLAUDE.md",
    "**/GEMINI.md",
    "**/.claude/**",
    "**/.cursor/**",
    "**/.cursorrules",
    "**/skills/**",
    "**/SKILL.md",
    "**/rules/**",
    "**/CODEOWNERS",
    "**/auth/**",
    "**/authn/**",
    "**/authz/**",
    "**/oauth/**",
    "**/iam/**",
    "**/rbac/**",
    "**/acl/**",
    "**/permissions/**",
    "**/security/**",
    "**/authentication/**",
    "**/authorization/**",
    "**/.env",
    "**/.env.*",
    "**/secrets/**",
    "**/*.pem",
    "**/*.key",
    "**/*.tfvars",
  ],
  fastTrackAllowGlobs: [
    "**/docs/**",
    "**/doc/**",
    "**/locales/**",
    "**/i18n/**",
    "**/messages/**",
    "**/lang/**",
    "**/copy/**",
    "**/config/*.json",
    "**/config/*.yml",
    "**/config/*.yaml",
    "**/config/*.toml",
    "**/config/**/*.json",
    "**/config/**/*.yml",
    "**/config/**/*.yaml",
    "**/config/**/*.toml",
    ".ai/*.json",
    ".ai/*.yml",
    ".ai/*.yaml",
    ".ai/*.toml",
    ".ai/**/*.json",
    ".ai/**/*.yml",
    ".ai/**/*.yaml",
    ".ai/**/*.toml",
    "**/*strings*.json",
    "**/*strings*.js",
    "**/*strings*.mjs",
    "**/*strings*.ts",
    "**/*strings*.tsx",
    "**/*.po",
    "**/*.pot",
    "**/*.md",
    "**/*.txt",
    "**/*.rst",
  ],
  fastTrackDenyGlobs: [
    "**/package.json",
    "**/package-lock.json",
    "**/yarn.lock",
    "**/pnpm-lock.yaml",
    "**/Cargo.toml",
    "**/Cargo.lock",
    "**/go.mod",
    "**/go.sum",
    "**/pom.xml",
    "**/build.gradle",
    "**/build.gradle.kts",
    "**/pyproject.toml",
    "**/requirements.txt",
    "**/Gemfile",
    "**/Gemfile.lock",
    "**/composer.json",
    "**/composer.lock",
    "**/*lock.json",
    "**/*lock.yaml",
    "**/migrations/**",
    "**/migrate/**",
    "**/alembic/**",
    "**/prisma/**",
  ],
  designSystemPathGlobs: [
    "**/design-system/**",
    "**/design-system*.{css,scss,sass,less,ts,tsx,js,jsx}",
    "**/tokens/**",
    "**/theme/**",
    "**/.ai/ui/**",
  ],
  fastTrackMaxLines: DEFAULT_FAST_TRACK_MAX_LINES,
};

export function loadStackPaths(root, rel = STACK_PATHS_FILE) {
  const defaults = structuredClone(DEFAULT_STACK_PATHS);
  const full = join(root, rel);
  if (!existsSync(full)) return defaults;
  const raw = JSON.parse(readFileSync(full, "utf8"));
  return mergeStackPaths(defaults, raw);
}

export function mergeStackPaths(defaults, raw) {
  return {
    migrationDirs: listOr(defaults.migrationDirs, raw.migrationDirs),
    edgeGlobs: listOr(defaults.edgeGlobs, raw.edgeGlobs),
    migrationHistoryTable: stringOr(defaults.migrationHistoryTable, raw.migrationHistoryTable),
    supportPathGlobs: listOr(defaults.supportPathGlobs, raw.supportPathGlobs),
    ciFiles: ciFilesOr(defaults.ciFiles, raw.ciFiles),
    protectedPathGlobs: listOr(defaults.protectedPathGlobs, raw.protectedPathGlobs),
    fastTrackAllowGlobs: listOr(defaults.fastTrackAllowGlobs, raw.fastTrackAllowGlobs),
    fastTrackDenyGlobs: listOr(defaults.fastTrackDenyGlobs, raw.fastTrackDenyGlobs),
    designSystemPathGlobs: listOr(defaults.designSystemPathGlobs, raw.designSystemPathGlobs),
    fastTrackMaxLines: numberOr(defaults.fastTrackMaxLines, raw.fastTrackMaxLines),
  };
}

function listOr(fallback, value) {
  if (!Array.isArray(value)) return [...fallback];
  return value.map((row) => String(row)).filter(Boolean);
}

function stringOr(fallback, value) {
  if (typeof value !== "string" || !value.trim()) return fallback;
  return value.trim();
}

function numberOr(fallback, value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function ciFilesOr(fallback, value) {
  if (!Array.isArray(value)) return fallback.map((row) => [...row]);
  return value
    .filter((row) => Array.isArray(row) && row.length >= 2)
    .map((row) => [String(row[0]), String(row[1])]);
}
