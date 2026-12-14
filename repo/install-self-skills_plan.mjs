import fs from "node:fs";
import path from "node:path";
import { inFormerPack } from "./install-self-skills_former.mjs";
import { skillsOf } from "./install-self-skills_names.mjs";

const CREATE = "create";
const REPLACE = "replace";
const REMOVE = "remove";
const SAME = "same";
const CONFLICT = "conflict";
const KEPT = "kept";

export function runInstall(opts) {
  const report = buildReport(opts);
  if (!opts.check) writeReport(report);
  return { code: exitCode(opts, report), body: shape(opts, report) };
}

function buildReport(opts) {
  const skills = skillsOf(opts.root);
  const ctx = linkCtx(opts, skills.byName);
  const actions = [
    ...ctx.roots.flatMap((rel) => rootActions({ ...ctx, rel })),
    ...ruleActions(opts),
  ];
  return { actions, nameConflicts: skills.nameConflicts };
}

function linkCtx(opts, byName) {
  return {
    base: opts.home || opts.root,
    byName,
    pack: opts.root,
    keepForeign: Boolean(opts.home),
    roots: opts.home ? HOME_SKILL_ROOTS : LINK_ROOTS,
  };
}

function ruleActions(opts) {
  if (!opts.home) return [];
  return HOME_RULES.flatMap((row) => listed(ruleAction(opts, row)));
}

function ruleAction(opts, row) {
  const src = path.join(opts.root, row.src);
  if (!fs.existsSync(src)) return null;
  const dest = path.join(opts.home, row.dest);
  const target = linkTarget(path.dirname(dest), src);
  if (!lexists(dest)) return { dest, kind: CREATE, target };
  return actionFor({ dest, target, ctx: { keepForeign: false, pack: opts.root } });
}

function rootActions(job) {
  const dir = path.join(job.base, job.rel);
  if (blocksDir(dir)) return [{ dest: dir, kind: CONFLICT }];
  const wanted = linkMap(dir, job.byName);
  return [...presentActions({ dir, wanted, ctx: job }), ...missingActions(dir, wanted)];
}

function linkMap(dir, byName) {
  const wanted = new Map();
  for (const [name, skillDir] of byName) wanted.set(name, linkTarget(dir, skillDir));
  return wanted;
}

function presentActions(job) {
  if (!isDirectory(job.dir)) return [];
  return fs.readdirSync(job.dir).flatMap((name) => onePresent(job, name));
}

function onePresent(job, name) {
  const dest = path.join(job.dir, name);
  return listed(actionFor({ dest, target: job.wanted.get(name), ctx: job.ctx }));
}

function missingActions(dir, wanted) {
  const actions = [];
  for (const [name, target] of wanted) {
    const dest = path.join(dir, name);
    if (!lexists(dest)) actions.push({ dest, kind: CREATE, target });
  }
  return actions;
}

function actionFor(job) {
  if (!lexists(job.dest)) return null;
  if (job.target === undefined) return unwanted(job.dest, job.ctx);
  if (!isLink(job.dest)) return { dest: job.dest, kind: CONFLICT, target: job.target };
  const kind = fs.readlinkSync(job.dest) === job.target ? SAME : REPLACE;
  return { dest: job.dest, kind, target: job.target };
}

function unwanted(dest, ctx) {
  if (!isLink(dest)) return { dest, kind: ctx.keepForeign ? KEPT : CONFLICT };
  if (ctx.keepForeign && !ownedByPack(dest, ctx.pack)) return { dest, kind: KEPT };
  return { dest, kind: REMOVE };
}

function ownedByPack(dest, pack) {
  return pointsAtPack(dest, pack) || inFormerPack(dest, pack);
}

function pointsAtPack(dest, pack) {
  const abs = realParent(path.resolve(path.dirname(dest), fs.readlinkSync(dest)));
  const rel = path.relative(pack, abs);
  if (rel === "") return true;
  return !rel.startsWith("..") && !path.isAbsolute(rel);
}

function realParent(abs) {
  try {
    return path.join(fs.realpathSync(path.dirname(abs)), path.basename(abs));
  } catch {
    return abs;
  }
}

function linkTarget(linkDir, skillDir) {
  return path.relative(linkDir, skillDir).split(path.sep).join("/");
}

function writeReport(report) {
  for (const action of report.actions) apply(action);
}

function apply(action) {
  if (action.kind === REMOVE) {
    fs.unlinkSync(action.dest);
    return;
  }
  if (action.kind !== CREATE && action.kind !== REPLACE) return;
  fs.mkdirSync(path.dirname(action.dest), { recursive: true });
  if (action.kind === REPLACE) fs.unlinkSync(action.dest);
  fs.symlinkSync(action.target, action.dest);
}

function shape(opts, report) {
  return {
    check: opts.check,
    ...counts(report),
    nameConflicts: report.nameConflicts,
    conflicts: pathsOf(report, CONFLICT),
    keptPaths: pathsOf(report, KEPT),
  };
}

function exitCode(opts, report) {
  const tally = counts(report);
  if (tally.conflict > 0 || report.nameConflicts.length > 0) return 1;
  if (opts.check && (tally.create > 0 || tally.replace > 0 || tally.remove > 0)) return 1;
  return 0;
}

function counts(report) {
  const tally = { create: 0, replace: 0, remove: 0, same: 0, conflict: 0, kept: 0 };
  for (const action of report.actions) tally[action.kind] += 1;
  return tally;
}

function pathsOf(report, kind) {
  return report.actions.filter((action) => action.kind === kind).map((action) => action.dest);
}

function listed(action) {
  return action ? [action] : [];
}

function blocksDir(dir) {
  return lexists(dir) && !isDirectory(dir);
}

function isDirectory(dir) {
  try {
    return fs.statSync(dir).isDirectory();
  } catch (err) {
    return falseOnMissing(err);
  }
}

function isLink(file) {
  try {
    return fs.lstatSync(file).isSymbolicLink();
  } catch (err) {
    return falseOnMissing(err);
  }
}

function lexists(file) {
  try {
    fs.lstatSync(file);
    return true;
  } catch (err) {
    return falseOnMissing(err);
  }
}

function falseOnMissing(_err) {
  return false;
}

const LINK_ROOTS = [".agents/skills", ".claude/skills", ".cursor/skills"];
const HOME_SKILL_ROOTS = [".agents/skills", ".claude/skills", ".cursor/skills", ".grok/skills"];
const HOME_RULES = [
  { src: "repo/ai-setup/AGENTS.md", dest: ".claude/AGENTS.md" },
  { src: "repo/ai-setup/CLAUDE.md", dest: ".claude/CLAUDE.md" },
  { src: "repo/ai-setup/AGENTS.md", dest: ".gemini/AGENTS.md" },
  { src: "repo/ai-setup/GEMINI.md", dest: ".gemini/GEMINI.md" },
];
