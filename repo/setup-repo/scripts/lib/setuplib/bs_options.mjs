import { CLAUDE_LINK } from "./layout.mjs";
import { RENAMED_FEATURES } from "./legacy.mjs";
import { validSet } from "./skills_sets.mjs";

const AGENTS_DOC = "agents-doc";
const SKILLS = "skills";
const UI_LISTS = "ui-lists";
const RUN_MODES = "run-modes";
export const FEATURES = ["rules", "git-hooks", "agent-hooks", "post-git-hook", AGENTS_DOC, SKILLS, "ci", "ai-risk",
  "pr-template", "approval-gate", "privacy", "research-ref", CLAUDE_LINK, UI_LISTS, RUN_MODES];
const MINIMAL = ["rules", "git-hooks", AGENTS_DOC, CLAUDE_LINK];
const STANDARD = [...MINIMAL, "agent-hooks", "post-git-hook", SKILLS, UI_LISTS, RUN_MODES];
const PROFILES = { minimal: MINIMAL, standard: STANDARD, factory: [...STANDARD, "ci", "ai-risk", "pr-template"], local: STANDARD };
const HOOKS_VIA = ["auto", "githooks", "husky", "lefthook", "precommit", "none"];

export const USAGE = `Usage: bootstrap.sh <target> [--plan | --apply] [--profile minimal|standard|factory|local] [--local] [--upgrade]
                    [--with a,b] [--without a,b] [--hooks-via auto|githooks|husky|lefthook|precommit|none]
                    [--skills-from PATH] [--skills SET] [--force] [--yes] [-h|--help]

Repo-aware bootstrap of the AI guardrails (rules, clean-code scripts, git and agent hooks).
Prints the plan as JSON on stdout and a digest on stderr. --plan (default) writes nothing; --apply executes it.

Profiles:
  minimal   rules (.ai/rules, linked from .claude/rules), clean-code scripts, git pre-commit and pre-push hooks, AGENTS.md guardrails section
            (the floors, and that a miss fails the check)
  standard  minimal + agent hooks (push and MR guard, post-git check, analyzer and docs lint after edits,
            analyzer at turn end; Claude adapters only) + core skill symlinks in .ai/skills + ui-lists + run-modes (default)
  factory   standard + ci + ai-risk + pr-template (no approval-gate: factories run unattended)
  local     standard guardrails without changing tracked files (alias --local): hooks in .claude/settings.local.json,
            git hooks in .git/hooks, a note in .git/info/local-guardrails.md instead of AGENTS.md, every installed
            path in .git/info/exclude, install record in .git/info/local-guardrails.json; --with ci is refused
Skills (--skills): core (write-plan, align, implement, review, watch, pirw, apirvwdm, plus the support skills they call: plan-implement-review, verify-change, request, deploy, monitor, review-*; default),
  core+aliases (adds the other one-line aliases, apirw, rapirw and code-review), assistant (the personal assistant
  bundle: writing and life skills; its rules ride on the rules feature), all, none, or a comma list of names. The source is --skills-from PATH or
  $PUBLIC_AI_DIR; with neither, the skills step is a manual step.
Drift: .ai/guardrails.json (local: .git/info/local-guardrails.json) records the source commit and a hash per
  installed file; --upgrade re-applies only files changed upstream and keeps locally modified ones unless --force.
Features for --with and --without: rules, git-hooks, agent-hooks, post-git-hook, agents-doc, skills, ci, ai-risk,
  pr-template, approval-gate, privacy, research-ref, claude-link (the .claude/rules and .claude/skills links; Claude Code reads
  those paths; .agents/skills and .cursor/skills link whenever skills are on), ui-lists (.ai/ui/branding.json and design-systems.json,
  each with one generic default entry), run-modes (run/ scaffold + check-run-modes + check-design-tokens for app and static-site pipelines).
Plan step: {id, action: create|merge|skip|manual, path, reason}. Idempotent: a second --apply changes nothing.
Existing differing files are kept unless --force. --apply on a dirty working tree needs --yes.
Exit: 0 ok, 1 a step failed, 2 usage, 3 precondition (not a git repo, dirty tree without --yes)`;

export class UsageError extends Error {}

export class HelpRequested extends Error {}

const csv = (value) => value.split(",").filter(Boolean);

const VALUE_OPTIONS = {
  "--profile": (opts, value) => {
    if (!Object.keys(PROFILES).includes(value)) throw new UsageError("argument --profile: invalid choice: '" + value + "'");
    opts.profile = value;
  },
  "--with": (opts, value) => opts.with.push(...csv(value)),
  "--without": (opts, value) => opts.without.push(...csv(value)),
  "--hooks-via": (opts, value) => {
    if (!HOOKS_VIA.includes(value)) throw new UsageError("argument --hooks-via: invalid choice: '" + value + "'");
    opts.hooksVia = value;
  },
  "--skills-from": (opts, value) => {
    opts.skillsFrom = value;
  },
  "--skills": (opts, value) => {
    if (!validSet(value)) throw new UsageError("argument --skills: use core, core+aliases, assistant, all, none or a comma list of skill names");
    opts.skills = value;
  },
};
const FLAG_OPTIONS = { "--local": "local", "--upgrade": "upgrade", "--force": "force", "--yes": "yes" };

class ArgvReader {
  constructor(argv) {
    this.argv = argv;
    this.index = 0;
    this.opts = { target: null, mode: null, profile: null, local: false, upgrade: false, with: [], without: [],
      hooksVia: "auto", skillsFrom: null, skills: "core", force: false, yes: false };
  }

  readOption() {
    const arg = this.argv[this.index];
    const eq = arg.startsWith("--") ? arg.indexOf("=") : -1;
    const name = eq > 0 ? arg.slice(0, eq) : arg;
    if (name in VALUE_OPTIONS) {
      const value = eq > 0 ? arg.slice(eq + 1) : this.argv[++this.index];
      if (value === undefined) throw new UsageError("argument " + name + ": expected one argument");
      VALUE_OPTIONS[name](this.opts, value);
    } else if (name in FLAG_OPTIONS) this.opts[FLAG_OPTIONS[name]] = true;
    else if (name === "--plan" || name === "--apply") this.setMode(name);
    else if (name === "-h" || name === "--help") throw new HelpRequested();
    else throw new UsageError("unrecognized arguments: " + arg);
  }

  setMode(name) {
    const mode = name.slice(2);
    if (this.opts.mode && this.opts.mode !== mode) throw new UsageError("argument " + name + ": not allowed with argument --" + this.opts.mode);
    this.opts.mode = mode;
  }

  read() {
    for (; this.index < this.argv.length; this.index++) {
      const arg = this.argv[this.index];
      if (arg.startsWith("-") && arg !== "-") this.readOption();
      else if (this.opts.target === null) this.opts.target = arg;
      else throw new UsageError("unrecognized arguments: " + arg);
    }
    if (this.opts.target === null) throw new UsageError("the following arguments are required: target");
    return this.opts;
  }
}

function resolveFeatures(profile, withList, without) {
  const unknown = [...withList, ...without].filter((name) => !FEATURES.includes(name));
  if (unknown.length) throw new UsageError("unknown feature: " + unknown.map((name) => name + (name in RENAMED_FEATURES ? " (renamed " + RENAMED_FEATURES[name] + ")" : "")).join(", "));
  const chosen = new Set([...PROFILES[profile], ...withList]);
  for (const name of without) chosen.delete(name);
  return FEATURES.filter((name) => chosen.has(name));
}

function resolveProfile(options) {
  if (options.local && ![null, "local"].includes(options.profile)) throw new UsageError("--local conflicts with --profile " + options.profile);
  const profile = options.local ? "local" : (options.profile || "standard");
  if (profile === "local" && options.with.includes("ci")) throw new UsageError("ci edits tracked files: not available with the local profile");
  return profile;
}

export function parse(argv) {
  const options = new ArgvReader(argv).read();
  options.profile = resolveProfile(options);
  options.mode = options.mode === "apply" ? "apply" : "plan";
  options.apply = options.mode === "apply";
  options.features = resolveFeatures(options.profile, options.with, options.without);
  if (options.skills === "none") options.features = options.features.filter((name) => name !== SKILLS);
  return options;
}
