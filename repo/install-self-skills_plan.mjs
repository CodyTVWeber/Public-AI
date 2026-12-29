import fs from "node:fs";
import path from "node:path";
import { CONFLICT, CREATE, KEPT, REMOVE, REPLACE, SAME, isDirectory, isLink, lexists, linkTarget } from "./install-self-skills_fs.mjs";
import { ownedByPack } from "./install-self-skills_former.mjs";
import { applyRule, ruleActions } from "./install-self-skills_rules.mjs";
import { userHome, userLevelCovers } from "./install-self-skills_cover.mjs";
import { skillsOf } from "./install-self-skills_names.mjs";

export function runInstall(opts) {
  const report = buildReport(opts);
  if (!opts.check) writeReport(report);
  return { code: exitCode(opts, report), body: shape(opts, report) };
}

function buildReport(opts) {
  const skills = skillsOf(opts.root);
  const ctx = linkCtx(opts, skills);
  const actions = [
    ...ctx.roots.flatMap((rel) => rootActions({ ...ctx, rel, byName: namesFor(ctx, rel) })),
    ...ruleActions(opts),
  ];
  return { actions, nameConflicts: skills.nameConflicts };
}

function linkCtx(opts, skills) {
  return {
    base: opts.home || opts.root,
    byName: skills.byName,
    rootsByName: skills.rootsByName,
    pack: opts.root,
    keepForeign: Boolean(opts.home),
    skipClaude: !opts.home && skipPackClaude(opts, skills),
    roots: opts.home ? HOME_SKILL_ROOTS : LINK_ROOTS,
  };
}

function skipPackClaude(opts, skills) {
  const claudeSkills = namesIn(skills, CLAUDE_ROOT);
  if (userLevelCovers(userHome(), claudeSkills)) return true;
  return opts.check && !isDirectory(path.join(opts.root, CLAUDE_ROOT));
}

function namesFor(ctx, rel) {
  if (ctx.skipClaude && rel === CLAUDE_ROOT) return new Map();
  return namesIn(ctx, rel);
}

function namesIn(skills, rel) {
  return new Map([...skills.byName].filter(([name]) => skills.rootsByName.get(name).includes(rel)));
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

function blocksDir(dir) {
  return lexists(dir) && !isDirectory(dir);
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
  applyRule(action);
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

const CLAUDE_ROOT = ".claude/skills";
const LINK_ROOTS = [".agents/skills", ".claude/skills", ".cursor/skills"];
const HOME_SKILL_ROOTS = [".agents/skills", ".claude/skills", ".cursor/skills", ".grok/skills"];
