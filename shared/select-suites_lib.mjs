import { matchGlob } from "./list-source-files.mjs";

const EXIT_BAD = 3;
const SHARED_CONFIG_GLOBS = [
  ".ai/**",
  "**/AGENTS.md",
  "**/CLAUDE.md",
  "**/GEMINI.md",
  "**/.mr-size",
  "**/.func-size",
];
const MANIFEST_GLOBS = [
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
];
const REASON_FORCE = "force full";
const REASON_FAIL_SAFE = "fail-safe path";
const REASON_UNMAPPED = "unmapped path";
const REASON_SELECTED = "path match";

export function selectSuites(input) {
  if (input.forceFull) return fullResult({ suites: input.suites, reason: REASON_FORCE, triggers: [] });
  const failHits = failSafeHits(input.changed, input.failSafeGlobs);
  if (failHits.length) {
    return fullResult({ suites: input.suites, reason: REASON_FAIL_SAFE, triggers: failHits });
  }
  const mapped = mapChanged(input.suites, input.changed);
  if (mapped.unmapped.length) {
    return fullResult({ suites: input.suites, reason: REASON_UNMAPPED, triggers: mapped.unmapped });
  }
  return {
    full: false,
    reason: REASON_SELECTED,
    suites: mapped.ids,
    triggers: mapped.triggers,
  };
}

export function failSafeGlobsFromStack(stack) {
  const ciPaths = (stack.ciFiles || []).map((row) => row[1]).filter(Boolean);
  return unique([
    ...SHARED_CONFIG_GLOBS,
    ...MANIFEST_GLOBS,
    ...(stack.protectedPathGlobs || []),
    ...(stack.supportPathGlobs || []),
    ...ciPaths,
    ...ciPaths.map((path) => `**/${path}`),
  ]);
}

export function parseSuitesConfig(text) {
  const raw = JSON.parse(text);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw badInput("suites config must be an object");
  }
  if (!Array.isArray(raw.suites)) throw badInput("suites config needs suites[]");
  return raw.suites.map(parseSuiteRow);
}

export function normalizePath(path) {
  return String(path || "").trim().replaceAll("\\", "/");
}

export function splitPaths(text) {
  return unique(text.split(/\r?\n/).map(normalizePath).filter(Boolean));
}

function mapChanged(suites, changed) {
  const ids = new Set();
  const triggers = [];
  const unmapped = [];
  for (const path of changed) {
    const hits = suites.filter((suite) => pathMatches(path, suite.paths));
    if (!hits.length) {
      unmapped.push(path);
      continue;
    }
    for (const suite of hits) {
      ids.add(suite.id);
      triggers.push({ path, suite: suite.id });
    }
  }
  return { ids: [...ids].sort(), triggers, unmapped };
}

function failSafeHits(changed, globs) {
  return changed.filter((path) => globs.some((glob) => matchGlob(path, glob)));
}

function fullResult(body) {
  return {
    full: true,
    reason: body.reason,
    suites: body.suites.map((suite) => suite.id).sort(),
    triggers: body.triggers,
  };
}

function parseSuiteRow(row) {
  if (!row || typeof row !== "object") throw badInput("suite row must be an object");
  const id = String(row.id || "").trim();
  if (!id) throw badInput("suite row needs id");
  if (!Array.isArray(row.paths) || !row.paths.length) {
    throw badInput(`suite ${id} needs paths[]`);
  }
  return { id, paths: row.paths.map((path) => String(path)).filter(Boolean) };
}

function pathMatches(path, patterns) {
  return patterns.some((pattern) => matchGlob(path, pattern));
}

function unique(values) {
  return [...new Set(values)];
}

function badInput(message) {
  const err = new Error(message);
  err.code = EXIT_BAD;
  return err;
}
