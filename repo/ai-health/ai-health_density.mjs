import { absOf, readText } from "./ai-health_fs.mjs";
import { CODE_BLOCK_MAX, FILLER, NEST_MAX } from "./ai-health_const.mjs";
import { aiFiles } from "./ai-health_graph.mjs";

export function densityReport(root) {
  const rows = [];
  for (const rel of aiFiles(root)) {
    const text = readText(absOf(root, rel));
    if (!text) continue;
    const row = scoreDensity(rel, text);
    if (row.findings.length) rows.push(row);
  }
  return { advisory: true, files: rows };
}

export function scoreDensity(rel, text) {
  const findings = [];
  const bytes = Buffer.byteLength(text);
  const directives = directiveCount(text);
  const per = directives ? Math.round(bytes / directives) : bytes;
  if (per > BYTES_PER_DIRECTIVE) findings.push({ kind: "bytes-per-directive", value: per });
  for (const phrase of FILLER) {
    if (text.toLowerCase().includes(phrase)) findings.push({ kind: "filler", value: phrase });
  }
  if (maxNest(text) > NEST_MAX) findings.push({ kind: "nesting", value: maxNest(text) });
  if (longProse(text)) findings.push({ kind: "long-prose", value: true });
  const longBlocks = longCodeBlocks(text);
  if (longBlocks) findings.push({ kind: "code-block", value: longBlocks });
  return { path: rel, bytes, directives, perDirective: per, findings };
}

function directiveCount(text) {
  return text.split("\n").filter((line) => /^(\s*[-*]|\s*\d+\.|#+ )/.test(line) || /^(Run|Never|Always|Use|Do)\b/.test(line)).length;
}

function maxNest(text) {
  let max = 0;
  for (const line of text.split("\n")) {
    const match = line.match(/^(\s*)[-*]/);
    if (!match) continue;
    max = Math.max(max, Math.floor(match[1].length / 2) + 1);
  }
  return max;
}

function longProse(text) {
  const paras = text.split(/\n\s*\n/);
  return paras.some((para) => para.length > PROSE_MAX && !/`[^`]+`/.test(para) && !/\b(run|exit|gate)\b/i.test(para));
}

function longCodeBlocks(text) {
  let count = 0;
  const blocks = text.split("```");
  for (let i = 1; i < blocks.length; i += 2) {
    const lines = blocks[i].split("\n").length - 1;
    if (lines > CODE_BLOCK_MAX) count += 1;
  }
  return count;
}

const BYTES_PER_DIRECTIVE = 400;
const PROSE_MAX = 600;
