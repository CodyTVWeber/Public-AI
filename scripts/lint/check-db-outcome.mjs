import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const MIGRATION_DIRS = [
  "supabase/migrations",
  "db/migrations",
  "db/migrate",
  "prisma/migrations",
];
const TEST_EXT = new Set(["js", "jsx", "ts", "tsx", "mjs", "cjs", "go", "py"]);
const SKIP_SEGMENTS = /(^|\/)(node_modules|\.git|\.public-ai|dist|coverage)(\/|$)/;
const BARE_MIGRATION = /^\d{8,}[_-][^*?\s/]+\.sql$/;

function parseMode(argv) {
  if (argv.length === 0) return { mode: "base", base: "HEAD" };
  if (argv[0] === "--staged") return { mode: "staged", base: "HEAD" };
  if (argv[0] === "--all") return { mode: "all", base: "HEAD" };
  if (argv[0].startsWith("-")) process.exit(2);
  if (argv.length !== 1) process.exit(2);
  return { mode: "base", base: argv[0] };
}

function selectFiles(selection) {
  const { root, mode, base } = selection;
  if (mode === "all") return listAll(root);
  if (mode === "staged") return listStaged(root);
  return listAgainstBase(root, base);
}

function listAll(root) {
  return gitLines(["ls-files"], root).filter(isTestFile);
}

function listStaged(root) {
  return gitLines(["diff", "--cached", "--name-only", "--diff-filter=ACM"], root).filter(
    (path) => path && isTestFile(path),
  );
}

function listAgainstBase(root, base) {
  const paths = new Set();
  for (const line of gitLines(["diff", "--name-status", "--no-renames", base], root)) {
    if (!line) continue;
    const tab = line.indexOf("\t");
    if (tab < 0) continue;
    const status = line.slice(0, tab);
    const path = line.slice(tab + 1);
    if (status === "D") continue;
    if (isTestFile(path)) paths.add(path);
  }
  for (const path of gitLines(["ls-files", "--others", "--exclude-standard"], root)) {
    if (path && isTestFile(path)) paths.add(path);
  }
  return [...paths];
}

function scanFile(root, rel) {
  const full = join(root, rel);
  let hits = 0;
  const content = readFileSync(full, "utf8");
  for (const lit of quotedLiterals(content)) {
    const name = migrationNameFromLiteral(lit);
    if (!name) continue;
    console.error(
      `check-db-outcome: ${rel}: quotes migration file ${name}. Assert the database after every migration, not this file.`,
    );
    hits += 1;
  }
  return hits;
}

function migrationNameFromLiteral(lit) {
  const normalized = lit.replace(/\\/g, "/");
  if (normalized.includes("*") || normalized.includes("?")) return null;
  if (BARE_MIGRATION.test(normalized)) return normalized;
  const pathHit = pathMigrationLiteral(normalized);
  if (!pathHit) return null;
  return pathHit.split("/").pop() ?? pathHit;
}

function pathMigrationLiteral(lit) {
  const normalized = lit.replace(/\\/g, "/");
  if (normalized.includes("*") || normalized.includes("?")) return null;
  if (!normalized.endsWith(".sql")) return null;
  for (const dir of MIGRATION_DIRS) {
    const needle = `${dir}/`;
    let from = 0;
    while (from < normalized.length) {
      const idx = normalized.indexOf(needle, from);
      if (idx === -1) break;
      if (idx === 0 || normalized[idx - 1] === "/") {
        const tail = normalized.slice(idx + needle.length);
        if (tail) return normalized;
      }
      from = idx + 1;
    }
  }
  return null;
}

function* quotedLiterals(source) {
  let i = 0;
  while (i < source.length) {
    const quote = source[i];
    if (quote !== "'" && quote !== '"' && quote !== "`") {
      i += 1;
      continue;
    }
    let j = i + 1;
    let value = "";
    while (j < source.length) {
      const ch = source[j];
      if (ch === "\\" && j + 1 < source.length) {
        value += source.slice(j, j + 2);
        j += 2;
        continue;
      }
      if (ch === quote) {
        yield value;
        i = j + 1;
        break;
      }
      value += ch;
      j += 1;
    }
    if (j >= source.length) break;
  }
}

function isTestFile(rel) {
  if (!rel || SKIP_SEGMENTS.test(rel)) return false;
  const base = rel.split("/").pop() ?? "";
  const dot = base.lastIndexOf(".");
  if (dot < 0) return false;
  const ext = base.slice(dot + 1);
  if (!TEST_EXT.has(ext)) return false;
  const stem = base.slice(0, dot);
  if (stem.endsWith("_test")) return true;
  return /\.(test|spec)\./.test(base);
}

function gitLines(args, root) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if (result.status !== 0) return [];
  return result.stdout.split("\n").map((line) => line.replace(/\r$/, ""));
}

function loadExempt(root) {
  const path = join(root, ".dboutcomeexempt");
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function isExempt(rel, patterns) {
  return patterns.some((re) => new RegExp(re).test(rel));
}

function gitRoot() {
  const result = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
  if (result.status !== 0) process.exit(2);
  return result.stdout.trim();
}

const { mode, base } = parseMode(process.argv.slice(2));
const root = gitRoot();
const exempt = loadExempt(root);
let violations = 0;
for (const rel of selectFiles({ root, mode, base })) {
  if (isExempt(rel, exempt)) continue;
  violations += scanFile(root, rel);
}
process.exit(violations > 0 ? 1 : 0);