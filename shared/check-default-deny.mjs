import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

function main(argv) {
  const selection = parseMode(argv);
  const root = gitRoot();
  const files = selectFiles(root, selection).filter(Boolean);
  if (files.length === 0) process.exit(0);
  const findings = scan(root, files);
  if (findings.length === 0) process.exit(0);
  for (const line of findings) console.error(line);
  process.exit(1);
}

function scan(root, files) {
  const text = files.map((rel) => stripSql(readFileSync(join(root, rel), "utf8"))).join("\n");
  const created = names(CREATE_TABLE, text);
  const enabled = names(ENABLE_RLS, text);
  const disabled = names(DISABLE_RLS, text);
  const granted = names(GRANT_OPEN, text);
  const allowed = optInTables(root);
  const findings = [];
  for (const table of created) {
    if (!enabled.has(table)) findings.push(`${table}: CREATE TABLE without ENABLE ROW LEVEL SECURITY`);
  }
  for (const table of disabled) findings.push(`${table}: DISABLE ROW LEVEL SECURITY`);
  for (const table of granted) {
    if (!allowed.has(table)) findings.push(`${table}: GRANT to anon or public`);
  }
  return findings;
}

function selectFiles(root, selection) {
  if (selection.mode === "all") return gitLines(["ls-files"], root).filter(isSql);
  if (selection.mode === "staged") {
    return gitLines(["diff", "--cached", "--name-only", "--diff-filter=ACM"], root).filter(isSql);
  }
  const paths = new Set();
  for (const line of gitLines(["diff", "--name-status", "--no-renames", selection.base], root)) {
    if (!line) continue;
    const tab = line.indexOf("\t");
    if (tab < 0) continue;
    const status = line.slice(0, tab);
    const path = line.slice(tab + 1);
    if (status === "D") continue;
    if (isSql(path)) paths.add(path);
  }
  for (const path of gitLines(["ls-files", "--others", "--exclude-standard"], root)) {
    if (path && isSql(path)) paths.add(path);
  }
  return [...paths];
}

function parseMode(argv) {
  if (argv.length === 0) return { mode: "base", base: "HEAD" };
  if (argv[0] === "--staged") return { mode: "staged", base: "HEAD" };
  if (argv[0] === "--all") return { mode: "all", base: "HEAD" };
  if (argv[0].startsWith("-")) process.exit(2);
  if (argv.length !== 1) process.exit(2);
  return { mode: "base", base: argv[0] };
}

function gitRoot() {
  const run = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
  if (run.status !== 0) process.exit(2);
  return run.stdout.trim();
}

function gitLines(args, root) {
  const run = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if (run.status !== 0) process.exit(2);
  return run.stdout.split("\n");
}

function isSql(path) {
  return path.endsWith(".sql") && !SKIP_SEGMENTS.test(path);
}

function stripSql(sql) {
  return sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");
}

function names(pattern, text) {
  const found = new Set();
  const regex = new RegExp(pattern, "gi");
  let match = regex.exec(text);
  while (match) {
    found.add(match[1].toLowerCase());
    match = regex.exec(text);
  }
  return found;
}

function optInTables(root) {
  const path = join(root, ".ai", "secure-opt-in.json");
  if (!existsSync(path)) return new Set();
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  return new Set((parsed.tables || []).map((name) => String(name).toLowerCase()));
}

const SKIP_SEGMENTS = /(^|\/)(node_modules|\.git|\.public-ai|dist|coverage)(\/|$)/;
const IDENT = String.raw`(?:(?:"?[\w]+"?)\.)?"?([\w]+)"?`;
const CREATE_TABLE = String.raw`create\s+table\s+(?:if\s+not\s+exists\s+)?` + IDENT;
const ENABLE_RLS = String.raw`alter\s+table\s+(?:only\s+)?` + IDENT + String.raw`\s+enable\s+row\s+level\s+security`;
const DISABLE_RLS = String.raw`alter\s+table\s+(?:only\s+)?` + IDENT + String.raw`\s+disable\s+row\s+level\s+security`;
const GRANT_OPEN =
  String.raw`grant\s+[\s\S]*?\s+on\s+(?:table\s+)?` + IDENT + String.raw`\s+to\s+(?:anon|public)\b`;

main(process.argv.slice(2));
