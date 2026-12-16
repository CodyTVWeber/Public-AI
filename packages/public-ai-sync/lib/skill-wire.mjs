import { mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { makeLink } from "./link.mjs";
import { dropOwnedTree, hasLstat, isOurLink, isRealDir } from "./prune.mjs";
import { rootsOfSkill } from "./skill-products.mjs";
import { SKILL_LINK_ROOTS } from "./vendors.mjs";

const SKILL_FILE = "SKILL.md";
const SKILLS_DIR = "skills";

export function wireSkillLinks(cfg) {
  if (!cfg.vendors.length) return [];
  const names = skillNames(join(cfg.target, SKILLS_DIR));
  if (!names.length) return [];
  const roots = new Map(names.map((name) => [name, rootsOfSkill(join(cfg.target, SKILLS_DIR, name))]));
  return SKILL_LINK_ROOTS.flatMap((root) => wireSkillRoot({ cfg, root, names: names.filter((n) => roots.get(n).includes(root)) }));
}

function skillNames(dir) {
  if (!isRealDir(dir)) return [];
  return readdirSync(dir).filter((name) => skillDir(join(dir, name)));
}

function skillDir(dir) {
  return isRealDir(dir) && hasSkillFile(dir);
}

function hasSkillFile(dir) {
  try {
    return readdirSync(dir).includes(SKILL_FILE);
  } catch (err) {
    return missingDir(err);
  }
}

function wireSkillRoot(job) {
  const destDir = join(job.cfg.root, job.root);
  if (!prepareSkillDir(destDir, job.cfg.target)) return [];
  const kept = job.names.flatMap((name) => placeSkillLink({ ...job, name, destDir }));
  pruneUnkept({ destDir, targetRoot: job.cfg.target, kept: new Set(job.names) });
  return kept;
}

function prepareSkillDir(destDir, targetRoot) {
  if (isOurLink(destDir, targetRoot)) unlinkSync(destDir);
  if (!hasLstat(destDir)) {
    mkdirSync(destDir, { recursive: true });
    return true;
  }
  return isRealDir(destDir);
}

function placeSkillLink(job) {
  const dest = join(job.cfg.root, job.root, job.name);
  const src = join(job.cfg.target, SKILLS_DIR, job.name);
  const rel = `${job.root}/${job.name}`;
  if (hasLstat(dest)) return refreshSkillLink({ dest, src, rel, target: job.cfg.target });
  makeLink(dest, src);
  return [rel];
}

function refreshSkillLink(job) {
  if (!isOurLink(job.dest, job.target)) return [];
  unlinkSync(job.dest);
  makeLink(job.dest, job.src);
  return [job.rel];
}

function pruneUnkept(job) {
  if (!isRealDir(job.destDir)) return;
  for (const name of readdirSync(job.destDir)) {
    if (job.kept.has(name)) continue;
    dropOwnedTree(join(job.destDir, name), job.targetRoot);
  }
}

function missingDir(_err) {
  return false;
}
