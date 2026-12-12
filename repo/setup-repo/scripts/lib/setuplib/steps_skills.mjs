import fs from "node:fs";
import path from "node:path";
import { CLAUDE_LINK, RULES_DIR, SKILLS_DIR, VENDOR_SKILL_DIRS, vendorSkillKey } from "./layout.mjs";
import { renamedSkillLinks } from "./legacy.mjs";
import { Step } from "./plan_model.mjs";
import { applyLinks, excludeNeeded, planLinks } from "./skills_link.mjs";
import { SOURCE_HINT, bundleOf, skillNames, sourceDir } from "./skills_sets.mjs";
import { lexists } from "./util.mjs";
const SKILLS = "skills";
const CREATE = "create";

const LINK_PATH = SKILLS_DIR + "/";
const MANUAL = "manual";

export function skillsSteps(ctx) {
  if (!ctx.on(SKILLS)) return [];
  return [...linkSteps(ctx), ...bundleRuleSteps(ctx)];
}

function linkSteps(ctx) {
  const source = sourceDir(ctx.options.skillsFrom);
  if (source === null) {
    return [new Step(SKILLS, MANUAL, LINK_PATH, "no Public-AI clone: " + SOURCE_HINT + ", then rerun bootstrap or link-skills.sh")];
  }
  const renamed = renamedSkillLinks(ctx.root);
  const moved = ctx.options.upgrade ? renamed : [];
  const names = [...new Set([...skillNames(ctx.skillDir, source, ctx.options.skills), ...moved.map((entry) => entry.now)])];
  const options = { force: ctx.options.force, upgrade: ctx.options.upgrade, claude: ctx.on(CLAUDE_LINK), agents: true, cursor: true, renamed: moved.map((entry) => entry.old) };
  const [links, warnings] = planLinks([ctx.root, source], names, options);
  const changes = links.filter(skillChanged);
  const steps = conflictSteps(links);
  const extra = warnings.length ? { warnings } : {};
  if (changes.length || excludeNeeded(ctx.root, links)) {
    const reason = "symlinks " + changes.length + " skills from the Public-AI clone into .ai/skills, .agents/skills, .cursor/skills (and .claude/skills when claude-link is on), one .git/info/exclude entry per link";
    steps.unshift(new Step(SKILLS, CREATE, LINK_PATH, reason, { run: () => applyLinks(ctx.root, links), extra }));
  } else steps.unshift(new Step(SKILLS, "skip", LINK_PATH, "skill links already in place", { extra }));
  return [...renameSteps(ctx, { renamed, names }), ...steps];
}

function renameSteps(ctx, rename) {
  return rename.renamed.filter((entry) => !rename.names.includes(entry.old)).map(({ old, now }) => {
    const id = "skills-rename:" + old;
    if (!ctx.options.upgrade) return new Step(id, MANUAL, LINK_PATH + old, "skill renamed to " + now + ": rerun with --upgrade");
    return new Step(id, "merge", LINK_PATH + old, "skill renamed to " + now + ": removes the old links", { run: () => removeOldLinks(ctx.root, old) });
  });
}

function skillChanged(link) {
  if ([CREATE, "replace"].includes(link.status)) return true;
  return VENDOR_SKILL_DIRS.some((dir) => [CREATE, "replace"].includes(link[vendorSkillKey(dir)]));
}

function removeOldLinks(root, name) {
  for (const dir of [SKILLS_DIR, ...VENDOR_SKILL_DIRS]) {
    const file = path.join(root, dir, name);
    if (lexists(file) && fs.lstatSync(file).isSymbolicLink()) fs.unlinkSync(file);
  }
}

function conflictSteps(links) {
  const own = links.filter((link) => link.status === "conflict").map((link) => new Step("skills:" + link.name, MANUAL,
    LINK_PATH + link.name, conflictReason(link.status)));
  return [...own, ...VENDOR_SKILL_DIRS.flatMap((dir) => vendorConflicts(links, dir))];
}

function vendorConflicts(links, dir) {
  const key = vendorSkillKey(dir);
  return links.filter((link) => ["conflict", "legacy"].includes(link[key])).map((link) => new Step("skills-" + key + ":" + link.name, MANUAL,
    dir + "/" + link.name, conflictReason(link[key])));
}

function conflictReason(status) {
  if (status === "legacy") return "link straight to the clone: rerun with --upgrade to point it at .ai/skills";
  return "exists and is not the expected link: leave it, or rerun with --force to replace a link";
}

function bundleRuleSteps(ctx) {
  const bundle = bundleOf(ctx.skillDir, ctx.options.skills);
  if (!bundle || !bundle.rules.length || ctx.on("rules")) return [];
  return [new Step("skills:" + ctx.options.skills + "-rules", MANUAL, RULES_DIR + "/",
    "bundle " + ctx.options.skills + " needs rules " + bundle.rules.join(", ") + ": drop --without rules")];
}
