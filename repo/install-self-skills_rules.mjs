import fs from "node:fs";
import path from "node:path";
import { CREATE, KEPT, REMOVE, REPLACE, SAME, isLink, lexists, linkTarget } from "./install-self-skills_fs.mjs";
import { ownedByPack } from "./install-self-skills_former.mjs";

const SOURCE = "repo/ai-setup/AGENTS.md";
const MARK = `<!-- public-ai:generated from ${SOURCE} -->`;
const RENDER = "render";
const LINK = "link";
const LEGACY = "legacy";
const SPACE = " ";
const RELATIVE_SHARED = "](../../shared/";
const ROWS = [
  { how: RENDER, src: SOURCE, dest: ".claude/rules/public-ai.md" },
  { how: RENDER, src: SOURCE, dest: ".gemini/AGENTS.md" },
  { how: LINK, src: "repo/ai-setup/GEMINI.md", dest: ".gemini/GEMINI.md" },
  { how: LEGACY, dest: ".claude/AGENTS.md" },
  { how: LEGACY, dest: ".claude/CLAUDE.md" },
];

export function ruleActions(opts) {
  if (!opts.home) return [];
  return ROWS.flatMap((row) => listed(rowAction(opts, row)));
}

export function applyRule(action) {
  fs.mkdirSync(path.dirname(action.dest), { recursive: true });
  if (action.kind === REPLACE) fs.unlinkSync(action.dest);
  if (action.text === undefined) fs.symlinkSync(action.target, action.dest);
  else fs.writeFileSync(action.dest, action.text);
}

function listed(action) {
  return action ? [action] : [];
}

function rowAction(opts, row) {
  const dest = path.join(opts.home, row.dest);
  if (row.how === LEGACY) return legacyAction(dest, opts.root);
  const src = path.join(opts.root, row.src);
  if (!fs.existsSync(src)) return null;
  if (row.how === RENDER) return renderAction({ dest, text: renderText(src, opts.root), pack: opts.root });
  return linkAction({ dest, src, pack: opts.root });
}

function renderText(src, pack) {
  const body = fs.readFileSync(src, "utf8").replaceAll(RELATIVE_SHARED, `](${pack.replaceAll(SPACE, "%20")}/shared/`);
  return `${MARK}\n${body}`;
}

function renderAction({ dest, text, pack }) {
  if (!lexists(dest)) return { dest, kind: CREATE, text };
  if (isLink(dest)) return ownedByPack(dest, pack) ? { dest, kind: REPLACE, text } : { dest, kind: KEPT };
  if (!isMarked(dest)) return { dest, kind: KEPT };
  const kind = fs.readFileSync(dest, "utf8") === text ? SAME : REPLACE;
  return { dest, kind, text };
}

function isMarked(dest) {
  return fs.statSync(dest).isFile() && fs.readFileSync(dest, "utf8").startsWith(MARK);
}

function linkAction({ dest, src, pack }) {
  const target = linkTarget(path.dirname(dest), src);
  if (!lexists(dest)) return { dest, kind: CREATE, target };
  if (!isLink(dest) || !ownedByPack(dest, pack)) return { dest, kind: KEPT };
  const kind = fs.readlinkSync(dest) === target ? SAME : REPLACE;
  return { dest, kind, target };
}

function legacyAction(dest, pack) {
  if (!isLink(dest) || !ownedByPack(dest, pack)) return null;
  return { dest, kind: REMOVE };
}
