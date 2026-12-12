import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { GROUPS, PROJECT_DIR } from "./hookspec.mjs";
import { gitPath, LOCAL_NOTE_RELATIVE } from "./record.mjs";
import { Repo } from "./repo.mjs";
import { isExecutable, isFile, run } from "./util.mjs";
import { AGENTS_SKILLS, CLAUDE_LINK, CLAUDE_RULES, CLAUDE_SKILLS, CURSOR_SKILLS, RULES_DIR, SKILLS_DIR } from "./layout.mjs";
import { legacyFindings } from "./legacy.mjs";
import { CORE_SCRIPTS, fileHas, isLocal, loadManifest, result, settingsFile } from "./verify_common.mjs";
import { checkDrift, checkLocalClean, driftOf } from "./verify_drift.mjs";
import { checkGitHooks } from "./verify_git.mjs";
const ANALYZER = "analyzer";
const POST_GIT = "post-git";
const SCRIPTS = "scripts";
const CLEAN_CODE = "clean-code";
const SETTINGS = "settings";
const HOOK_SCRIPTS = "hook-scripts";
const PROBE_TS = "probe.ts";
const SKILLS = "skills";
const AGENTS_DOC = "agents-doc";

const CHECK_TIMEOUT_MS = 60000;
const CORE_PACKAGES = ["cleancode/cli.mjs", "cleancode/adapters/claude/main.mjs", "gitscan/cli.mjs"];
const HOOK_GROUPS_BY_FEATURE = { "agent-hooks": ["guard", "docs-lint", ANALYZER, "stop"], "post-git-hook": [POST_GIT],
  "approval-gate": ["approval-gate"], "research-ref": ["research-ref"] };
const SEEDED_VIOLATION = "export const probe = 1;\n// a note\n";
const SEEDED_CLEAN = "export const probe = 1;\n";
const GIT_IDENTITY = ["-c", "user.name=probe", "-c", "user.email=probe.example", "-c", "commit.gpgsign=false"];

function checkScripts(root) {
  const base = path.join(root, SCRIPTS, CLEAN_CODE);
  const missing = [...CORE_SCRIPTS.filter((name) => !isExecutable(path.join(base, name))),
    ...CORE_PACKAGES.filter((name) => !isFile(path.join(base, name)))];
  if (missing.length) return result(SCRIPTS, "fail", "missing or not executable in scripts/clean-code: " + missing.join(", "));
  return result(SCRIPTS, "pass", "analyzer, guards and scanner are installed");
}

function expectedCommands(manifest, registered) {
  if (manifest === null) return registered.filter((command) => command.includes("scripts/clean-code"));
  const groups = manifest.features.flatMap((feature) => HOOK_GROUPS_BY_FEATURE[feature] ?? []);
  return groups.flatMap((group) => GROUPS[group].map((spec) => spec.command));
}

function registeredCommands(settings) {
  const hooks = settings.hooks || {};
  return Object.values(hooks).flatMap((entries) => entries.flatMap((entry) => (entry.hooks ?? []).map((hook) => hook.command ?? "")));
}

function checkSettings(root, manifest) {
  const file = settingsFile(root, manifest);
  if (!isFile(file)) {
    const wanted = manifest && manifest.features.some((feature) => feature in HOOK_GROUPS_BY_FEATURE);
    return result(SETTINGS, wanted ? "fail" : "skip", "no " + path.relative(root, file));
  }
  let settings;
  try {
    settings = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return result(SETTINGS, "fail", "settings.json is not valid JSON: " + error.message);
  }
  const registered = registeredCommands(settings);
  const missing = expectedCommands(manifest, registered).filter((command) => !registered.includes(command));
  if (missing.length) return result(SETTINGS, "fail", "hooks not registered: " + missing.join("; "));
  return result(SETTINGS, "pass", registered.length + " hook commands registered");
}

function checkHookScripts(root, manifest) {
  let commands;
  try {
    commands = registeredCommands(JSON.parse(fs.readFileSync(settingsFile(root, manifest), "utf8")));
  } catch {
    return result(HOOK_SCRIPTS, "skip", "no readable settings.json");
  }
  const prefix = PROJECT_DIR + "/";
  const missing = commands.filter((command) => command.startsWith(prefix))
    .map((command) => command.slice(prefix.length).split(" ")[0])
    .filter((script) => !isExecutable(path.join(root, script)));
  if (missing.length) return result(HOOK_SCRIPTS, "fail", "registered scripts missing or not executable: " + [...new Set(missing)].sort().join(", "));
  return result(HOOK_SCRIPTS, "pass", "every registered script exists and is executable");
}

function runAnalyzer(root, cwd, name) {
  const command = path.join(root, SCRIPTS, CLEAN_CODE, "code-quality-check.sh");
  const outcome = run(command, [name], { cwd, timeout: CHECK_TIMEOUT_MS });
  return outcome ? outcome.status : null;
}

function seededAnalyzerRun(root, tmp) {
  const probe = path.join(tmp, PROBE_TS);
  fs.writeFileSync(probe, SEEDED_VIOLATION);
  const dirty = runAnalyzer(root, tmp, PROBE_TS);
  fs.writeFileSync(probe, SEEDED_CLEAN);
  const clean = runAnalyzer(root, tmp, PROBE_TS);
  if (dirty === 1 && clean === 0) return result(ANALYZER, "pass", "exits 1 on a seeded comment, 0 once clean");
  return result(ANALYZER, "fail", "seeded violation exit " + dirty + " (want 1), clean exit " + clean + " (want 0)");
}

function checkAnalyzer(root) {
  if (!isExecutable(path.join(root, SCRIPTS, CLEAN_CODE, "code-quality-check.sh"))) {
    return result(ANALYZER, "fail", "scripts/clean-code/code-quality-check.sh is missing");
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "verify-"));
  try {
    run("git", ["init", "-q", tmp]);
    fs.writeFileSync(path.join(tmp, "base.ts"), "export const base = 1;\n");
    run("git", ["-C", tmp, "add", "--", "base.ts"]);
    run("git", ["-C", tmp, ...GIT_IDENTITY, "commit", "-q", "-m", "base"]);
    return seededAnalyzerRun(root, tmp);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function checkPostGit(root) {
  const hook = path.join(root, SCRIPTS, CLEAN_CODE, "adapters", "claude", "post-git-check.sh");
  if (!isExecutable(hook)) return result(POST_GIT, "skip", "adapters/claude/post-git-check.sh not installed");
  const payload = JSON.stringify({ tool_name: "Bash", tool_input: { command: "ls" }, cwd: root });
  const outcome = run(hook, [], { input: payload, timeout: CHECK_TIMEOUT_MS });
  if (outcome && outcome.status === 0 && !outcome.stdout.trim()) return result(POST_GIT, "pass", "silent on a non-git command");
  return result(POST_GIT, "fail", "expected exit 0 and no output on `ls`, got exit " + (outcome ? outcome.status : "none"));
}

function isLink(file) {
  return fs.lstatSync(file).isSymbolicLink();
}

function checkSkills(root, manifest) {
  const base = path.join(root, SKILLS_DIR);
  const links = fs.existsSync(base) ? fs.readdirSync(base).sort().map((name) => path.join(base, name)) : [];
  const dangling = [...danglingIn(base), ...danglingIn(path.join(root, AGENTS_SKILLS)), ...danglingIn(path.join(root, CURSOR_SKILLS))];
  if (dangling.length) return result(SKILLS, "fail", "dangling skill links: " + dangling.join(", "));
  if (manifest && manifest.features.includes(SKILLS) && !links.length) {
    return result(SKILLS, "fail", "skills are in the install record but " + SKILLS_DIR + " is empty");
  }
  return result(SKILLS, links.length ? "pass" : "skip", links.length + " skill links resolve");
}

function danglingIn(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => {
    const link = path.join(dir, name);
    return isLink(link) && !fs.existsSync(link);
  });
}

function claudeLinkProblems(root, manifest) {
  const problems = [];
  if (manifest.features.includes("rules") && !fs.existsSync(path.join(root, CLAUDE_RULES, "clean-code.md"))) {
    problems.push(CLAUDE_RULES + " does not resolve to " + RULES_DIR);
  }
  const base = path.join(root, SKILLS_DIR);
  const names = manifest.features.includes(SKILLS) && fs.existsSync(base) ? fs.readdirSync(base).sort() : [];
  for (const name of names) {
    if (!fs.existsSync(path.join(root, CLAUDE_SKILLS, name))) problems.push(CLAUDE_SKILLS + "/" + name + " does not resolve");
  }
  return problems;
}

function checkClaudeLink(root, manifest) {
  if (!manifest || !manifest.features.includes(CLAUDE_LINK)) return result(CLAUDE_LINK, "skip", "claude-link not in the install record");
  const problems = claudeLinkProblems(root, manifest);
  if (problems.length) return result(CLAUDE_LINK, "fail", problems.join("; "));
  return result(CLAUDE_LINK, "pass", "Claude Code paths resolve to .ai");
}

function checkNames(root, manifest) {
  const found = legacyFindings(root, manifest);
  if (!found.length) return result("names", "pass", "no old-name hook scripts, features or settings");
  return result("names", "fail", "old-name install, rerun bootstrap.sh <target> --upgrade: " + found.join("; "));
}

function checkCi(root, manifest) {
  if (!manifest || !manifest.features.includes("ci")) return result("ci", "skip", "ci not in the install record");
  const candidates = [".gitlab/ci/ai-guardrails.yml", ".github/workflows/ai-guardrails.yml"];
  const found = candidates.filter((name) => isFile(path.join(root, name)));
  if (found.length) return result("ci", "pass", found[0]);
  return result("ci", "fail", "ci is in the install record but no guardrails job file exists");
}

function checkDoc(root, manifest) {
  if (!manifest || !manifest.features.includes(AGENTS_DOC)) return result(AGENTS_DOC, "skip", "agents-doc not in the install record");
  const names = isLocal(manifest) ? [path.relative(root, gitPath(root, LOCAL_NOTE_RELATIVE))] : ["AGENTS.md", "CLAUDE.md"];
  for (const name of names) {
    if (fileHas(path.join(root, name), "<!-- ai-guardrails:begin -->")) return result(AGENTS_DOC, "pass", name + " holds the AI guardrails section");
  }
  return result(AGENTS_DOC, "fail", "no AI guardrails section in AGENTS.md or CLAUDE.md");
}

export function runChecks(root) {
  const repo = new Repo(root);
  const manifest = loadManifest(root);
  const drift = driftOf(root, manifest);
  const checks = [checkScripts(root), checkGitHooks(root, repo, manifest), checkSettings(root, manifest),
    checkHookScripts(root, manifest), checkAnalyzer(root), checkPostGit(root), checkSkills(root, manifest), checkClaudeLink(root, manifest),
    checkCi(root, manifest), checkDoc(root, manifest), checkNames(root, manifest), checkDrift(drift, manifest), checkLocalClean(root, manifest)];
  return [checks, [manifest, drift]];
}
